/**
 * The scheduled jobs: once a day, the day just ended summed up; once a
 * week, the whole ledger reconciled. Incremental (the analytics spec:
 * "avoid expensive full-collection scans"): the day's ledger entries and
 * hand summaries are read by date, and the running supply is carried
 * forward in `metrics/supply`.
 *
 * The one full read each day is the accounts collection (circulation and
 * the bankroll bands). Cheap at launch; move it to a weekly job or keep
 * per-band counters when accounts reach the hundreds of thousands.
 */
import type { Firestore } from 'firebase-admin/firestore'
import { raise } from './alerts'
import { type Account, type Entry, netIssued, reconcile } from './ledger'
import {
  HOURS_100, type HandSummary, type PairFlow, addTransfer, dayBefore, dayStart, economyOf, flagged, holdingsOf,
  onlineOf, pairOf, transferOf,
} from './metrics'
import { STATS, SUMMARIES } from './tables'
import { DAILY } from './telemetry'
import { ACCOUNTS, LEDGER } from './wallet'

export const JOBS = 'jobs'
export const METRICS = 'metrics'
export const PAIRS = 'pair_flows'
export const FLAGS = 'fraud_flags'

type Supply = { minted: number; burned: number; through: string }

export type DailyReport = {
  day: string
  skipped?: boolean
  circulation?: number
  expected?: number
  hands?: number
  flags?: string[]
  milestones?: string[]
}

/** Sum up one finished UTC day (run shortly after midnight for the day before). */
export async function runDaily(db: Firestore, day: string, now = Date.now()): Promise<DailyReport> {
  const marker = db.collection(JOBS).doc(`daily-${day}`)
  if ((await marker.get()).exists) return { day, skipped: true }
  const start = dayStart(day), end = start + 864e5
  if (now < end) throw new Error(`${day} has not ended`)

  // One consistent snapshot: the supply carried forward, every entry since
  // the day began (to now), and every account, so circulation can be held
  // to minted minus burned even while hands go on.
  const snap = await db.runTransaction(async (tx) => {
    const supplyDoc = await tx.get(db.collection(METRICS).doc('supply'))
    const since = (await tx.get(db.collection(LEDGER).where('at', '>=', start))).docs.map((d) => d.data() as Entry)
    const accounts = (await tx.get(db.collection(ACCOUNTS))).docs.map((d) => d.data() as Account)
    let supply = supplyDoc.exists ? (supplyDoc.data() as Supply) : null
    if (!supply || supply.through !== dayBefore(day)) {
      // First run, or a day was missed: count everything before this day once.
      const before = (await tx.get(db.collection(LEDGER).where('at', '<', start))).docs.map((d) => d.data() as Entry)
      supply = { minted: 0, burned: 0, through: dayBefore(day) }
      for (const e of before) { if (e.from === 'mint') supply.minted += e.amount; if (e.to === 'burn') supply.burned += e.amount }
    }
    return { supply, since, accounts }
  }, { readOnly: true })

  const today = snap.since.filter((e) => e.at < end)
  const economy = economyOf(today)
  const holdings = holdingsOf(snap.accounts)
  const expected = snap.supply.minted - snap.supply.burned + netIssued(snap.since)
  const summaries = (await db.collection(SUMMARIES).where('at', '>=', start).where('at', '<', end).get()).docs.map((d) => d.data() as HandSummary)
  const online = onlineOf(summaries)

  // Two-party transfers, added to each pair's running total.
  const flows = new Map<string, PairFlow>()
  const existing = new Map<string, PairFlow>()
  const pairs = new Set<string>()
  for (const h of summaries) { const t = transferOf(h.net); if (t) pairs.add(pairOf(t.from, t.to)) }
  if (pairs.size) {
    const docs = await db.getAll(...[...pairs].map((p) => db.collection(PAIRS).doc(p)))
    for (const d of docs) if (d.exists) existing.set(d.id, d.data() as PairFlow)
  }
  for (const h of summaries) {
    const t = transferOf(h.net)
    if (!t) continue
    const id = pairOf(t.from, t.to)
    flows.set(id, addTransfer(flows.get(id) ?? existing.get(id), t, h.kind, h.at))
  }

  const batch = db.batch()
  const flags: string[] = []
  for (const [id, f] of flows) {
    batch.set(db.collection(PAIRS).doc(id), f)
    const hit = flagged(f)
    if (!hit) continue
    flags.push(id)
    batch.set(db.collection(FLAGS).doc(`transfer:${id}`), {
      id: `transfer:${id}`, kind: 'one-way-transfers', accounts: [f.a, f.b], ...hit, hands: f.hands,
      privateHands: f.privateHands, first: f.first, last: f.last, updatedAt: now,
      ...(existing.has(id) && flagged(existing.get(id)!) ? {} : { status: 'open', raisedAt: now }),
    }, { merge: true })
  }
  const supplyThrough: Supply = { minted: snap.supply.minted, burned: snap.supply.burned, through: day }
  for (const e of today) { if (e.from === 'mint') supplyThrough.minted += e.amount; if (e.to === 'burn') supplyThrough.burned += e.amount }
  batch.set(db.collection(DAILY).doc(day), {
    day, economy, online,
    holdings: { ...holdings, milestones: holdings.milestones.length },
    supply: { minted: supplyThrough.minted, burned: supplyThrough.burned, circulation: holdings.circulation, expected, balanced: expected === holdings.circulation },
    summarisedAt: now,
  }, { merge: true })
  batch.set(db.collection(METRICS).doc('supply'), supplyThrough)
  batch.create(marker, { day, at: now }) // a second run of the same day fails here and writes nothing
  await batch.commit()

  // Alerts, each raised once whatever day it is first seen on.
  if (expected !== holdings.circulation) {
    await raise(db, { id: `ledger-mismatch:${day}`, kind: 'ledger-mismatch', at: now, summary: `Circulation ${holdings.circulation} is not minted minus burned (${expected})`, data: { day, circulation: holdings.circulation, expected } })
  }
  for (const uid of holdings.milestones) {
    await raise(db, { id: `milestone-10m:${uid}`, kind: 'milestone-10m', at: now, account: uid, summary: 'An account holds 10,000,000 chips' })
  }
  for (const id of flags) {
    const f = flows.get(id)!, hit = flagged(f)!
    await raise(db, { id: `suspicious-transfer:${id}`, kind: 'suspicious-transfer', at: now, summary: `One-way transfers: ${hit.chips} chips over ${f.hands} hands`, data: { pair: id, ...hit } })
  }
  const longPlay = await db.collection(STATS).where('totalSeconds', '>=', HOURS_100).get()
  for (const d of longPlay.docs) await raise(db, { id: `hours-100:${d.id}`, kind: 'hours-100', at: now, account: d.id, summary: 'An account has played 100 hours' })

  return { day, circulation: holdings.circulation, expected, hands: online.hands, flags, milestones: holdings.milestones }
}

/** The whole book, once a week: every account rebuilt from the log (ledger.ts reconcile). */
export async function runReconcile(db: Firestore, now = Date.now()): Promise<string[]> {
  const { accounts, entries } = await db.runTransaction(async (tx) => ({
    accounts: (await tx.get(db.collection(ACCOUNTS))).docs.map((d) => d.data() as Account),
    entries: (await tx.get(db.collection(LEDGER))).docs.map((d) => d.data() as Entry),
  }), { readOnly: true })
  const problems = reconcile(accounts, entries)
  const day = new Date(now).toISOString().slice(0, 10)
  await db.collection(METRICS).doc('reconcile').set({ at: now, accounts: accounts.length, entries: entries.length, problems: problems.slice(0, 50) })
  if (problems.length) {
    await raise(db, { id: `ledger-mismatch:reconcile-${day}`, kind: 'ledger-mismatch', at: now, summary: `The weekly reconcile found ${problems.length} problem(s)`, data: { problems: problems.slice(0, 20) } })
  }
  return problems
}

/** The weekly summary email's text, from the last seven days' metrics. */
export async function weeklySummary(db: Firestore, now = Date.now()): Promise<{ subject: string; text: string }> {
  const days: string[] = []
  for (let i = 7; i >= 1; i--) days.push(new Date(now - i * 864e5).toISOString().slice(0, 10))
  const docs = await db.getAll(...days.map((d) => db.collection(DAILY).doc(d)))
  const rows = docs.map((d) => (d.data() ?? {}) as Record<string, any>)
  const sum = (k: (r: Record<string, any>) => number) => rows.reduce((n, r) => n + (k(r) || 0), 0)
  const last = rows.reverse().find((r) => r.holdings)
  const text = [
    `The week ${days[0]} to ${days[6]}`,
    '',
    `Active player-days: ${sum((r) => r.active)}; new players: ${sum((r) => r.new_players)}`,
    `Campaign completions: ${sum((r) => r.campaign_completions)}`,
    `Online hands: ${sum((r) => r.online?.hands)}; showdowns ${sum((r) => r.online?.showdowns)}; timeouts ${sum((r) => r.online?.timeouts)}`,
    `Chips issued: ${sum((r) => Object.values(r.economy?.issued ?? {}).reduce((a: number, b: any) => a + b, 0))}; removed: ${sum((r) => Object.values(r.economy?.removed ?? {}).reduce((a: number, b: any) => a + b, 0))}`,
    last ? `Circulation: ${last.holdings.circulation} across ${last.holdings.accounts} accounts; median ${last.holdings.median}` : 'No economy summary yet.',
    `Days the supply did not balance: ${rows.filter((r) => r.supply && !r.supply.balanced).length}`,
  ].join('\n')
  return { subject: `Legends Poker: the week to ${days[6]}`, text }
}
