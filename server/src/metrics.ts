/**
 * Analytics and fraud signals, as pure functions (no Firebase): what the
 * daily job (daily.ts) and the telemetry call (telemetry.ts) work out.
 * test/metrics-check.ts runs them on made-up data.
 *
 * Nothing here decides anything about chips or rewards: the ledger does
 * that. Client events are for understanding play, never for paying out
 * (the analytics spec: "do not rely on client events for financial or
 * reward decisions").
 */
import type { Account, Entry, Kind } from './ledger'
import { escrowTotal } from './ledger'

/** The UTC day a moment falls in: "2026-11-27". */
export const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10)
/** When a UTC day starts, ms. */
export const dayStart = (day: string) => Date.parse(`${day}T00:00:00Z`)
/** Whole days from one day to another. */
export const daysBetween = (from: string, to: string) => Math.round((dayStart(to) - dayStart(from)) / 864e5)
/** The day before. */
export const dayBefore = (day: string) => dayOf(dayStart(day) - 1)

// ---- The chip economy, from one day's ledger entries --------------------------

export type Economy = {
  /** Chips created, by how: opening grants, top-ups, admin grants (purchases in Release 2). */
  issued: Partial<Record<Kind, number>>
  /** Chips removed, by how: cosmetics, admin corrections. */
  removed: Partial<Record<Kind, number>>
  net: number
  /** Movements that neither make nor remove chips, by kind, counted. */
  moves: Partial<Record<Kind, number>>
  /** Top-ups: how many, and to how many different accounts. */
  topUps: number
  topUpAccounts: number
  /** Figures bought, by catalogue id. */
  bought: Record<string, number>
}

export function economyOf(entries: Iterable<Entry>): Economy {
  const e: Economy = { issued: {}, removed: {}, net: 0, moves: {}, topUps: 0, topUpAccounts: 0, bought: {} }
  const toppedUp = new Set<string>()
  for (const x of entries) {
    if (x.from === 'mint') { e.issued[x.kind] = (e.issued[x.kind] ?? 0) + x.amount; e.net += x.amount }
    else if (x.to === 'burn') { e.removed[x.kind] = (e.removed[x.kind] ?? 0) + x.amount; e.net -= x.amount }
    else e.moves[x.kind] = (e.moves[x.kind] ?? 0) + 1
    if (x.kind === 'topup') { e.topUps++; toppedUp.add(x.account) }
    if (x.kind === 'purchase' && x.ref) e.bought[x.ref] = (e.bought[x.ref] ?? 0) + 1
  }
  e.topUpAccounts = toppedUp.size
  return e
}

// ---- Who holds the chips, from the accounts ---------------------------------------

/** The spec's bankroll bands (wallet plus chips at tables). */
export const BANDS = [
  ['under-2k', 0], ['2k-10k', 2_000], ['10k-50k', 10_000], ['50k-250k', 50_000],
  ['250k-1m', 250_000], ['1m-5m', 1_000_000], ['5m-plus', 5_000_000],
] as const
export const bandOf = (chips: number) => [...BANDS].reverse().find(([, from]) => chips >= from)![0]

/** A balance that is a milestone (the admin alerts spec: 10M, once). */
export const MILESTONE_CHIPS = 10_000_000

export type Holdings = {
  accounts: number
  circulation: number
  /** Refund debt: NOT playable supply (Release 2). */
  debt: number
  bands: Record<string, number>
  median: number
  /** Share of all chips held by the richest account, and by the richest ten. */
  topShare: number
  top10Share: number
  /** Accounts at or over MILESTONE_CHIPS. */
  milestones: string[]
}

export function holdingsOf(accounts: Iterable<Account>): Holdings {
  const owned: [string, number][] = []
  let debt = 0
  for (const a of accounts) { owned.push([a.uid, a.wallet + escrowTotal(a)]); debt += a.debt }
  owned.sort((x, y) => y[1] - x[1])
  const total = owned.reduce((n, [, c]) => n + c, 0)
  const bands: Record<string, number> = Object.fromEntries(BANDS.map(([b]) => [b, 0]))
  for (const [, c] of owned) bands[bandOf(c)]++
  const n = owned.length
  const median = !n ? 0 : n % 2 ? owned[(n - 1) / 2][1] : Math.round((owned[n / 2 - 1][1] + owned[n / 2][1]) / 2)
  const share = (k: number) => (total ? owned.slice(0, k).reduce((s, [, c]) => s + c, 0) / total : 0)
  return {
    accounts: n, circulation: total, debt, bands, median,
    topShare: share(1), top10Share: share(10),
    milestones: owned.filter(([, c]) => c >= MILESTONE_CHIPS).map(([uid]) => uid),
  }
}

// ---- One hand, summed up for the record (match_summaries) ----------------------

export type HandSummary = {
  hand: string
  table: string
  kind: 'quick' | 'private'
  at: number
  /** Everyone dealt in, and what each won or lost. */
  players: string[]
  net: Record<string, number>
  showdown: boolean
  /** Moves the server made for someone whose time ran out. */
  timeouts: number
  /** Chips that changed hands. */
  moved: number
}

/**
 * A two-party transfer: a hand where exactly one player lost chips and
 * exactly one won them. Chip dumping looks like this, over and over, one
 * way. Pots split three ways or more say little about any one pair.
 */
export function transferOf(net: Record<string, number>): { from: string; to: string; amount: number } | null {
  const moved = Object.entries(net).filter(([, n]) => n !== 0)
  if (moved.length !== 2) return null
  const [[a, na], [b]] = moved
  return na < 0 ? { from: a, to: b, amount: -na } : { from: b, to: a, amount: na }
}

/** A pair's id, the same whichever way round: "a__b" with a < b. */
export const pairOf = (x: string, y: string) => (x < y ? `${x}__${y}` : `${y}__${x}`)

/** What a pair has passed between them, from the lower id's side. */
export type PairFlow = { a: string; b: string; aToB: number; bToA: number; hands: number; privateHands: number; first: number; last: number }

export function addTransfer(f: PairFlow | undefined, t: { from: string; to: string; amount: number }, kind: HandSummary['kind'], at: number): PairFlow {
  const [a, b] = t.from < t.to ? [t.from, t.to] : [t.to, t.from]
  const out: PairFlow = f ? { ...f } : { a, b, aToB: 0, bToA: 0, hands: 0, privateHands: 0, first: at, last: at }
  if (t.from === a) out.aToB += t.amount
  else out.bToA += t.amount
  out.hands++
  if (kind === 'private') out.privateHands++
  out.first = Math.min(out.first, at)
  out.last = Math.max(out.last, at)
  return out
}

/**
 * The review rule (the fraud spec: "repeated one-sided transfers"): many
 * hands between the same two accounts, most of the chips going one way.
 * The owner's thresholds (5 December 2026, kept as proposed); a flag is
 * evidence for a person to look at, never an automatic verdict.
 */
export const FLAG_RULE = { minHands: 10, minChips: 20_000, oneWay: 0.9 }

export function flagged(f: PairFlow): { from: string; to: string; chips: number; share: number } | null {
  const total = f.aToB + f.bToA
  if (f.hands < FLAG_RULE.minHands || total < FLAG_RULE.minChips) return null
  const [from, to, chips] = f.aToB >= f.bToA ? [f.a, f.b, f.aToB] : [f.b, f.a, f.bToA]
  const share = chips / total
  return share >= FLAG_RULE.oneWay ? { from, to, chips: chips - (total - chips), share } : null
}

export type OnlineDay = {
  hands: number
  privateHands: number
  seatsDealt: number
  showdowns: number
  timeouts: number
  chipsMoved: number
  players: number
  tables: number
}

export function onlineOf(hands: Iterable<HandSummary>): OnlineDay {
  const d: OnlineDay = { hands: 0, privateHands: 0, seatsDealt: 0, showdowns: 0, timeouts: 0, chipsMoved: 0, players: 0, tables: 0 }
  const players = new Set<string>(), tables = new Set<string>()
  for (const h of hands) {
    d.hands++
    if (h.kind === 'private') d.privateHands++
    d.seatsDealt += h.players.length
    if (h.showdown) d.showdowns++
    d.timeouts += h.timeouts
    d.chipsMoved += h.moved
    for (const p of h.players) players.add(p)
    tables.add(h.table)
  }
  d.players = players.size
  d.tables = tables.size
  return d
}

// ---- Client events (telemetry.ts) ------------------------------------------------

/** What a client may report, and how each event's fields are checked.
 *  Anything else is dropped. No free text, no personal data. */
export const EVENTS = {
  session_start: {},
  campaign_table_start: { table: 'id' },
  campaign_table_end: { table: 'id', result: ['won', 'lost', 'quit'], place: 'int', hands: 'int' },
  campaign_complete: {},
  play_seconds: { mode: ['campaign', 'online'], seconds: 'int' },
  online_queue: { outcome: ['seated', 'abandoned'], waitMs: 'int' },
} as const satisfies Record<string, Record<string, 'id' | 'int' | readonly string[]>>

export type EventName = keyof typeof EVENTS
export type ClientEvent = { name: EventName; props: Record<string, string | number> }

/** One event from a client, checked; null when it does not fit. */
export function cleanEvent(raw: unknown): ClientEvent | null {
  if (!raw || typeof raw !== 'object') return null
  const { name, props } = raw as { name?: unknown; props?: unknown }
  if (typeof name !== 'string' || !(name in EVENTS)) return null
  const shape = EVENTS[name as EventName] as Record<string, 'id' | 'int' | readonly string[]>
  const p = (props && typeof props === 'object' ? props : {}) as Record<string, unknown>
  const out: Record<string, string | number> = {}
  for (const [k, kind] of Object.entries(shape)) {
    const v = p[k]
    if (kind === 'id') { if (typeof v !== 'string' || !/^[a-z0-9_]{1,40}$/.test(v)) return null; out[k] = v }
    else if (kind === 'int') { if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0 || v > 86_400_000) return null; out[k] = v }
    else { if (typeof v !== 'string' || !kind.includes(v)) return null; out[k] = v }
  }
  return { name: name as EventName, props: out }
}

/** The longest stretch of play one event may report: a client cannot claim a day at once. */
export const MAX_PLAY_SECONDS = 3600
/** Retention is counted on these days after a player's first. */
export const RETENTION_DAYS = [1, 7, 30] as const
/** The play-time milestone (Father Time, later): 100 hours. */
export const HOURS_100 = 100 * 3600
