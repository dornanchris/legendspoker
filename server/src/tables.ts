/**
 * Online tables. Quick play at a chosen stake (stakes.ts: 2,000 to 250,000
 * buy-ins, blinds fixed for the table's whole life): up to five players a
 * table, a hand dealt as soon as two are seated, newcomers dealt in from
 * the next hand. A player who busts keeps the seat for REBUY_MS to buy back
 * in from their wallet (or buy chips first), then is cashed out.
 *
 * Every request is ONE Firestore transaction with the same shape: load the
 * table, its current hand record and the seated players' accounts; apply
 * pure rules (hand.ts for the cards, ledger.ts for the chips); write it all
 * back together. A request that fails or loses a race writes nothing and is
 * retried against fresh reads, so a table cannot fork and chips cannot be
 * paid twice.
 *
 * Documents:
 *   tables/{id}                 public to signed-in players: seats, stacks,
 *                               the hand as view() shows it, never a card
 *                               that is not public
 *   tables/{id}/private/{uid}   that player's own two cards
 *   hands_private/{handId}      the hand record with its deck: server only
 *   lobbies/{lobby}             written by every seating, so racing seatings
 *                               serialize (quickSeat)
 *   player_stats/{uid}          hands played, showdowns won, active seconds
 *                               (counted from launch: the Victory and Time
 *                               rewards credit them later)
 *
 * Time moves on only when someone asks: `tick` plays an expired turn (check
 * or fold), starts the next hand after a short pause and cashes out players
 * who left or busted. Clients call it when their clock says something is
 * due; `dueAt` on the table lets a scheduled sweep do it for tables nobody
 * is watching. All times are the server's.
 *
 * Who is still there: every screen at a table says so every 20 seconds
 * (`hereAt`, through `tick`), and acting says so too. A player not heard from
 * for ABSENT_MS (the app closed, the phone locked, the connection gone) is
 * taken off: their turns are played for them at once, and their chips go
 * back to their wallet when the hand ends. `dueAt` includes that deadline,
 * so the sweep clears a table nobody has open, even one waiting alone.
 *
 * Chips: a seat's stack IS the player's escrow for this table (ledger.ts).
 * Buy-in moves wallet -> escrow, each hand settles escrow between players
 * through the hand's pot, and leaving moves escrow -> wallet, but only once
 * the hand they are in has settled.
 */
import { randomInt } from 'node:crypto'
import { FieldValue, type Firestore, type Transaction } from 'firebase-admin/firestore'
import { type Account, type Entry, type Request, settle, step, validId } from './ledger'
import { figureFor, platformOf } from './catalog'
import { type Stake, DEFAULT_STAKE } from './stakes'
import { TESTING } from './testing'
import { betaOpen, grantBeta } from './beta'
import type { HandSummary } from './metrics'
import {
  type HandRecord, type Intent, type PublicHand, GRACE_MS,
  act, activeSeconds, holeCards, nextOccupied, startHand, timeout, view,
} from './hand'
import { ACCOUNTS, LEDGER } from './wallet'

export const TABLES = 'tables'
export const HANDS = 'hands_private'
export const LOBBIES = 'lobbies'
/** Private tables' join codes: codes/{code} -> table. Server only. */
export const CODES = 'codes'
/** presence/{uid}: { tableId, at }, when this player's screen last said it
 *  was open (hereAt) or they last acted. Server only. */
export const PRESENCE = 'presence'
export const STATS = 'player_stats'
/** One per settled hand, for analytics and the fraud review (metrics.ts). */
export const SUMMARIES = 'match_summaries'

/** Chairs at a quick-play table. A hand needs two; the rest join between hands. */
export const SEATS = 5
/** The 2,000 stake's blinds (stakes.ts has every stake's): 100 big blinds. */
export const SMALL_BLIND = DEFAULT_STAKE.smallBlind
export const BIG_BLIND = DEFAULT_STAKE.bigBlind
/** A player who busts keeps the seat this long to buy back in (`rebuyAt`),
 *  long enough to buy a chip pack first; then they are cashed out. Hands go
 *  on without them meanwhile. */
export const REBUY_MS = 60_000
/** The pause after a hand that went to a showdown, so everyone sees the cards
 *  turned over and who won. */
export const BETWEEN_HANDS_MS = 5_000
/** The pause after a hand everyone else folded: nothing to read but who took
 *  the pot (the owner: online play felt slow). */
export const QUIET_HAND_MS = 3_000
/** Turns timed out in a row before a player is taken off the table. */
export const MAX_TIMEOUTS = 2
/** Not heard from for this long (the owner: no seat kept for someone whose
 *  app is closed), a player is taken off the table. Long enough to switch to
 *  Messages and send the table's code; screens say they are there every 20 s. */
export const ABSENT_MS = 90_000
/** Something due this long ago and still not done: no screen is ticking the
 *  table (quick play passes it by; the sweep clears it). */
const STALE_MS = 15_000
/** Quick play's lobby document for each stake: racing seatings at one stake
 *  serialize on it. The 2,000 stake keeps the name it always had. */
export const lobbyOf = (stake: Stake) => (stake.id === DEFAULT_STAKE.id ? 'quick-heads-up-2000' : `quick-${stake.id}`)

/** `colour`: the Stranger's accent every screen draws this player in; `figure`:
 *  the catalogue figure they sit as, owned and wearable here (catalog.ts). Cosmetic.
 *  `name`: the first name they signed the invitation with (seatName), shown
 *  to everyone at the table; absent, the screens give them a guest name. */
export type TableSeat = {
  uid: string; stack: number; leaving: boolean; timeouts: number; colour: Colour; figure?: string; name?: string
  /** When this seat lost its last chip: the seat is held for a rebuy until
   *  bustedAt + REBUY_MS. Gone once they buy back in. */
  bustedAt?: number
}

/** web/puppet/accent.ts ACCENTS: the colours a player may choose. Anything else is teal. */
export const COLOURS = ['teal', 'crimson', 'gold', 'violet', 'ivory'] as const
export type Colour = (typeof COLOURS)[number]
export const colourOf = (c: unknown): Colour => (COLOURS.includes(c as Colour) ? (c as Colour) : 'teal')

/**
 * The name a player is shown by at the table (the owner: the name signed on
 * the invitation, first name only): the first word, letters in any alphabet
 * with an apostrophe or hyphen inside, at most 14, a capital first. Anything
 * else and the seat has no name (the screens give a guest name instead).
 */
export function seatName(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined
  const first = v.normalize('NFC').trim().split(/\s+/)[0] ?? ''
  const clean = first.replace(/[^\p{L}\p{M}'’-]/gu, '').replace(/^['’-]+|['’-]+$/g, '').slice(0, 14)
  return clean ? clean[0].toUpperCase() + clean.slice(1) : undefined
}

export type TableDoc = {
  id: string
  /** 'quick': the shared pool. 'private': friends join with `code`, never
   *  matched with strangers; real wallet chips all the same (the owner). */
  kind: 'quick' | 'private'
  code: string | null
  /** The stake it was opened at (stakes.ts); its blinds and buy-in never
   *  change. Tables from before stakes have none: they are the 2,000 stake. */
  stake?: string
  size: number
  smallBlind: number
  bigBlind: number
  buyIn: number
  /** By chair; the same chairs as the hand record's. */
  seats: (TableSeat | null)[]
  /** How many chairs are taken: quick play fills the fullest table first. */
  seated: number
  button: number
  handNo: number
  handId: string | null
  settledHandId: string | null
  hand: PublicHand | null
  /** In the quick-play pool: a quick table with a free chair. */
  open: boolean
  /** Played out: everyone has been cashed out (a private table's code is
   *  retired); clients look for a new table. */
  closed: boolean
  /** When something next needs a tick (a turn's end, the next deal). */
  dueAt: number | null
  nextHandAt: number | null
  version: number
  createdAt: number
}

export type PrivateCards = { handId: string; cards: string[] }

type Ctx = {
  now: number
  table: TableDoc
  rec: HandRecord | null
  recChanged: boolean
  accounts: Map<string, Account>
  touched: Set<string>
  entries: Entry[]
  privates: Map<string, PrivateCards | null>
  stats: Map<string, { hands: number; wins: number; seconds: number }>
  /** The hand settled in this request, summed up for analytics (match_summaries). */
  summary: HandSummary | null
  /** The table closed in this request (a private table's code goes with it). */
  closedNow: boolean
  /** When each seated player was last heard from (presence/), 0 if never. */
  seen: Map<string, number>
  /** Players heard from in this request: their presence is written with it. */
  present: Set<string>
}

export function newTable(id: string, now: number, kind: TableDoc['kind'] = 'quick', code: string | null = null, stake: Stake = DEFAULT_STAKE): TableDoc {
  return {
    id, kind, code, stake: stake.id, size: SEATS, smallBlind: stake.smallBlind, bigBlind: stake.bigBlind, buyIn: stake.buyIn,
    seats: Array.from({ length: SEATS }, () => null), seated: 0, button: 0, handNo: 0,
    handId: null, settledHandId: null, hand: null, open: kind === 'quick', closed: false,
    dueAt: null, nextHandAt: null, version: 0, createdAt: now,
  }
}

// ---- Load and save ------------------------------------------------------------

async function load(tx: Transaction, db: Firestore, table: TableDoc, extra: string[], now: number): Promise<Ctx> {
  // The hand record and the accounts in one round trip, not two: every move
  // waits on this.
  const uids = [...new Set([...table.seats.flatMap((s) => (s ? [s.uid] : [])), ...extra])]
  const [recSnap, snaps] = await Promise.all([
    table.handId ? tx.get(db.collection(HANDS).doc(table.handId)) : Promise.resolve(null),
    uids.length
      ? tx.getAll(...uids.map((u) => db.collection(ACCOUNTS).doc(u)), ...uids.map((u) => db.collection(PRESENCE).doc(u)))
      : Promise.resolve([]),
  ])
  const accounts = new Map<string, Account>()
  const seen = new Map<string, number>()
  snaps.forEach((s, i) => {
    if (!s.exists) return
    if (i < uids.length) accounts.set(s.id, s.data() as Account)
    // only a check-in from THIS table counts (an old screen elsewhere says nothing)
    else if (s.data()!.tableId === table.id) seen.set(s.id, Number(s.data()!.at) || 0)
  })
  return {
    now, table: structuredClone(table), rec: recSnap?.exists ? (recSnap.data() as HandRecord) : null, recChanged: false,
    accounts, touched: new Set(), entries: [], privates: new Map(), stats: new Map(), summary: null, closedNow: false,
    seen, present: new Set(),
  }
}

function save(tx: Transaction, db: Firestore, ctx: Ctx) {
  const t = ctx.table
  const seated = t.seats.filter(Boolean).length
  t.seated = seated
  t.open = t.kind !== 'private' && !t.closed && seated < t.size
  t.dueAt = dueAt(ctx)
  t.version++
  tx.set(db.collection(TABLES).doc(t.id), t)
  if (ctx.closedNow && t.code) tx.delete(db.collection(CODES).doc(t.code))
  if (ctx.recChanged && ctx.rec) tx.set(db.collection(HANDS).doc(ctx.rec.handId), ctx.rec)
  for (const uid of ctx.touched) tx.set(db.collection(ACCOUNTS).doc(uid), ctx.accounts.get(uid)!)
  for (const uid of ctx.present) tx.set(db.collection(PRESENCE).doc(uid), { tableId: t.id, at: ctx.now })
  for (const e of ctx.entries) tx.create(db.collection(LEDGER).doc(e.id), e)
  for (const [uid, p] of ctx.privates) {
    const ref = db.collection(TABLES).doc(t.id).collection('private').doc(uid)
    if (p) tx.set(ref, p)
    else tx.delete(ref)
  }
  for (const [uid, s] of ctx.stats) {
    tx.set(db.collection(STATS).doc(uid), {
      handsPlayed: FieldValue.increment(s.hands),
      showdownsWon: FieldValue.increment(s.wins),
      activeSeconds: FieldValue.increment(s.seconds),
      totalSeconds: FieldValue.increment(s.seconds),
      updatedAt: ctx.now,
    }, { merge: true })
  }
  // One document per hand, never shared: the daily job adds them up, so no
  // two tables ever wait on the same counter.
  if (ctx.summary) tx.create(db.collection(SUMMARIES).doc(ctx.summary.hand), ctx.summary)
}

// ---- The rules ------------------------------------------------------------------

const live = (ctx: Ctx) => !!ctx.rec && !!ctx.table.hand && !ctx.table.hand.result
const chairOf = (t: TableDoc, uid: string) => t.seats.findIndex((s) => s?.uid === uid)

/** A ledger request inside this transaction: opens or tops up the account
 *  as wallet.ts would, and queues what it writes. */
function ledger(ctx: Ctx, uid: string, r: Request): string | undefined {
  const out = step(ctx.accounts.get(uid) ?? null, uid, r, ctx.now)
  ctx.accounts.set(uid, out.account)
  ctx.touched.add(uid)
  ctx.entries.push(...out.entries)
  return out.error
}

/** A seat to cash out between hands: leaving, or busted with its rebuy time
 *  run out (a busted seat from before rebuys has no time at all). */
const gone = (ctx: Ctx, s: TableSeat) => s.leaving || (s.stack === 0 && !(s.bustedAt && ctx.now < s.bustedAt + REBUY_MS))

function dueAt(ctx: Ctx): number | null {
  const t = ctx.table
  if (t.closed) return null
  if (t.seats.some((s) => s && !live(ctx) && gone(ctx, s))) return ctx.now
  // the first moment someone still seated has been gone too long
  const away = Math.min(...t.seats.flatMap((s) => (s && !s.leaving ? [(ctx.seen.get(s.uid) ?? 0) + ABSENT_MS] : [])))
  const ready = t.seats.filter((s) => s && s.stack > 0 && !s.leaving).length
  const next = live(ctx) ? t.hand!.deadline! + GRACE_MS : ready >= 2 ? t.nextHandAt ?? ctx.now : null
  // a busted seat's rebuy time runs out between hands (cleanup waits for a hand to end)
  const rebuys = live(ctx) ? [] : t.seats.flatMap((s) => (s && !s.leaving && s.stack === 0 && s.bustedAt ? [s.bustedAt + REBUY_MS] : []))
  const due = Math.min(next ?? Infinity, away, ...rebuys)
  return Number.isFinite(due) ? due : null
}

/** Whoever has not been heard from for ABSENT_MS is leaving: their turns are
 *  played for them at once and they are cashed out when the hand settles. */
function markAbsent(ctx: Ctx): boolean {
  let any = false
  for (const s of ctx.table.seats) {
    if (!s || s.leaving || (ctx.seen.get(s.uid) ?? 0) + ABSENT_MS > ctx.now) continue
    s.leaving = true
    any = true
  }
  return any
}

/** This player is here: they sat down or acted. */
function heard(ctx: Ctx, uid: string) {
  ctx.seen.set(uid, ctx.now)
  ctx.present.add(uid)
}

function sit(ctx: Ctx, uid: string, requestId: string, colour: unknown = 'teal', platform?: unknown, name?: unknown): string | undefined {
  const t = ctx.table
  if (chairOf(t, uid) >= 0) return
  const chair = t.seats.findIndex((s) => !s)
  if (chair < 0 || t.closed) return 'table-full'
  const err = ledger(ctx, uid, { kind: 'buyin', table: t.id, amount: t.buyIn, requestId })
  if (err) return err
  const a = ctx.accounts.get(uid)!
  const shown = seatName(name)
  t.seats[chair] = {
    // the buy-in, or a short wallet's all at the smallest stake (stakes.ts)
    uid, stack: a.escrow[t.id], leaving: false, timeouts: 0, colour: colourOf(colour),
    figure: figureFor(a.owned, a.figure, platformOf(platform), TESTING),
    ...(shown ? { name: shown } : {}),
  }
  heard(ctx, uid)
}

function startIfReady(ctx: Ctx) {
  const t = ctx.table
  if (live(ctx) || t.closed || (t.nextHandAt && ctx.now < t.nextHandAt)) return
  const seats = t.seats.map((s) => (s && s.stack > 0 && !s.leaving ? { uid: s.uid, stack: s.stack } : null))
  const ready = seats.flatMap((s, i) => (s ? [i] : []))
  if (ready.length < 2) return
  t.handNo++
  const button = t.handNo === 1 ? ready[0] : nextOccupied(seats, t.button)
  const handId = `${t.id}-${t.handNo}`
  ctx.rec = startHand({ handId, tableId: t.id, seats, button, smallBlind: t.smallBlind, bigBlind: t.bigBlind, startedAt: ctx.now })
  ctx.recChanged = true
  t.button = button
  t.handId = handId
  t.nextHandAt = null
  for (const i of ready) ctx.privates.set(seats[i]!.uid, { handId, cards: holeCards(ctx.rec, i)! })
  afterMove(ctx)
}

/** After any move: publish the view; play a departed player's turn at once;
 *  settle a finished hand. */
function afterMove(ctx: Ctx) {
  for (let guard = 0; guard < 100; guard++) {
    const v = view(ctx.rec!)
    ctx.table.hand = v
    if (v.result) return settleHand(ctx, v)
    if (!ctx.table.seats[v.toAct!]?.leaving) return
    const r = timeout(ctx.rec!, ctx.now, true)
    if (!r || !r.ok) return
    ctx.rec = r.rec
    ctx.recChanged = true
  }
}

function settleHand(ctx: Ctx, v: PublicHand) {
  const t = ctx.table
  const rec = ctx.rec!
  const res = v.result!
  if (t.settledHandId === rec.handId) return
  const net = new Map<string, number>()
  rec.seats.forEach((s, i) => { if (s) net.set(s.uid, res.net[i]) })
  const out = settle(ctx.accounts, t.id, rec.handId, net, ctx.now)
  // A refusal here means the table and the ledger disagree: stop, write
  // nothing, and let it surface (Phase F turns this into an urgent alert).
  if ('error' in out) throw new Error(`settling ${rec.handId}: ${out.error}`)
  for (const uid of net.keys()) { ctx.accounts.set(uid, out.accounts.get(uid)!); ctx.touched.add(uid) }
  ctx.entries.push(...out.entries)
  // the beta testers' figure: everyone dealt in, while testing or before the cutoff (beta.ts)
  if (betaOpen(ctx.now, TESTING)) {
    for (const uid of net.keys()) {
      const g = grantBeta(ctx.accounts.get(uid)!, `hand:${rec.handId}`, ctx.now)
      if (g) ctx.accounts.set(uid, g)
    }
  }
  const secs = activeSeconds(rec, res)
  rec.seats.forEach((s, i) => {
    if (!s) return
    const seat = t.seats[i]!
    seat.stack = s.stack + res.net[i]
    if (ctx.accounts.get(s.uid)!.escrow[t.id] !== seat.stack) throw new Error(`settling ${rec.handId}: ${s.uid}'s seat and escrow disagree`)
    // out of chips: the seat is held while they decide whether to buy back in
    if (seat.stack === 0) seat.bustedAt = ctx.now
    // Only acting clears the count (move()): a hand someone never had to act
    // in leaves it as it was, or two players who are both gone would take
    // turns timing out once each, for ever.
    const timedOut = rec.moves.some((m) => m.seat === i && m.auto)
    if (timedOut && !seat.leaving) seat.timeouts++
    if (seat.timeouts >= MAX_TIMEOUTS) seat.leaving = true
    ctx.stats.set(s.uid, { hands: 1, wins: res.showdownWins.includes(i) ? 1 : 0, seconds: secs[i] })
  })
  ctx.summary = {
    hand: rec.handId, table: t.id, kind: t.kind, at: ctx.now,
    players: [...net.keys()], net: Object.fromEntries(net),
    showdown: res.shown.length > 1, timeouts: rec.moves.filter((m) => m.auto).length,
    moved: [...net.values()].reduce((n, x) => n + Math.max(0, x), 0),
  }
  t.settledHandId = rec.handId
  t.nextHandAt = ctx.now + (res.shown.length > 1 ? BETWEEN_HANDS_MS : QUIET_HAND_MS)
  cleanup(ctx)
}

/** Between hands: cash out whoever left, timed out, or busted and let their
 *  rebuy time run out. A quick-play table that has played and is down to one
 *  player closes, and they are cashed out too (their client looks for a new
 *  table); a busted seat still deciding counts as a player. A private table
 *  waits for friends with its code, and closes only when it is empty. */
function cleanup(ctx: Ctx) {
  const t = ctx.table
  if (live(ctx)) return
  const out = (i: number, why: string) => {
    const s = t.seats[i]!
    // Unique per table and per write (the version moves on with every one):
    // the hand number and chair alone repeat at the player's next table.
    const err = ledger(ctx, s.uid, { kind: 'cashout', table: t.id, requestId: `${why}-${t.id}-v${t.version}-${i}` })
    if (err) throw new Error(`cashing out ${s.uid} at ${t.id}: ${err}`)
    t.seats[i] = null
    ctx.privates.set(s.uid, null)
  }
  t.seats.forEach((s, i) => { if (s && gone(ctx, s)) out(i, 'auto') })
  const left = t.seats.filter(Boolean).length
  const done = t.kind === 'private' ? left === 0 : t.handNo > 0 && left < 2
  if (done && !t.closed) {
    t.seats.forEach((s, i) => { if (s) out(i, 'closed') })
    t.closed = true
    t.nextHandAt = null
    ctx.closedNow = true
  }
}

// ---- What players can ask ---------------------------------------------------------

function move(ctx: Ctx, uid: string, intent: Intent): string | undefined {
  if (!live(ctx)) return 'no-hand'
  const r = act(ctx.rec!, uid, intent, ctx.now)
  if (!r.ok) return r.error
  if (r.replayed) return
  ctx.rec = r.rec
  ctx.recChanged = true
  ctx.table.seats[chairOf(ctx.table, uid)]!.timeouts = 0
  heard(ctx, uid)
  afterMove(ctx)
}

function tickTable(ctx: Ctx) {
  // the gone first: their turn now is played at once, not at its deadline
  if (markAbsent(ctx) && live(ctx)) afterMove(ctx)
  if (live(ctx)) {
    const r = timeout(ctx.rec!, ctx.now)
    if (r?.ok) { ctx.rec = r.rec; ctx.recChanged = true; afterMove(ctx) }
  }
  if (!live(ctx)) { cleanup(ctx); startIfReady(ctx) }
}

/** Busted, the seat still held: the table's buy-in from the wallet (at the
 *  smallest stake, all of a wallet short of it), and dealt in from the next
 *  hand. Never onto a stack that still has chips. */
function rebuyTable(ctx: Ctx, uid: string, requestId: string): string | undefined {
  const t = ctx.table
  const i = chairOf(t, uid)
  if (i < 0 || t.closed) return 'not-seated'
  const seat = t.seats[i]!
  if (seat.leaving) return 'leaving'
  if (seat.stack !== 0) return 'not-busted'
  const err = ledger(ctx, uid, { kind: 'rebuy', table: t.id, amount: t.buyIn, requestId })
  if (err) return err
  seat.stack = ctx.accounts.get(uid)!.escrow[t.id]
  seat.timeouts = 0
  delete seat.bustedAt
  heard(ctx, uid)
  if (!live(ctx)) startIfReady(ctx)
}

function leaveTable(ctx: Ctx, uid: string, requestId: string): string | undefined {
  const t = ctx.table
  const i = chairOf(t, uid)
  if (i < 0) return 'not-seated'
  if (live(ctx) && ctx.rec!.seats[i]) {
    // In the hand: their turns are played for them, and they are cashed out
    // when it settles.
    t.seats[i]!.leaving = true
    afterMove(ctx)
    return
  }
  const err = ledger(ctx, uid, { kind: 'cashout', table: t.id, requestId })
  if (err) return err
  t.seats[i] = null
  ctx.privates.set(uid, null)
  cleanup(ctx)
}

// ---- Transactions -----------------------------------------------------------------

/** `at`: the server's clock when it answered, so a screen can tell how far
 *  its own clock is off and call `tick` when something is really due. */
export type Reply = {
  tableId?: string; error?: string; reconnected?: boolean; code?: string; at?: number
  /** With 'insufficient': the buy-in that was asked (a private table's, say). */
  buyIn?: number
}

async function onTable(db: Firestore, tableId: string, now: number, extra: string[], fn: (ctx: Ctx) => string | undefined | void): Promise<Reply> {
  if (!validId(tableId)) return { error: 'bad-request' }
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(db.collection(TABLES).doc(tableId))
    if (!snap.exists) return { error: 'no-table' }
    const ctx = await load(tx, db, snap.data() as TableDoc, extra, now)
    const error = fn(ctx)
    if (error) return { tableId, error, at: now }
    save(tx, db, ctx)
    return { tableId, at: now }
  })
}

/**
 * Quick play: the FULLEST table with a free chair, so players gather rather
 * than spread out one to a table; a new table only when none has room. A
 * player already seated somewhere is sent back there (reconnecting). Every
 * seating reads and writes the lobby document: two players racing to open
 * the first table collide there, and the one retried finds the other's.
 */
export async function quickSeat(db: Firestore, uid: string, requestId: string, now = Date.now(), colour?: unknown, platform?: unknown, name?: unknown, stake: Stake = DEFAULT_STAKE): Promise<Reply> {
  if (!validId(requestId)) return { error: 'bad-request' }
  const lobbyRef = db.collection(LOBBIES).doc(lobbyOf(stake))
  return db.runTransaction(async (tx) => {
    const [, acct] = await tx.getAll(lobbyRef, db.collection(ACCOUNTS).doc(uid))
    const seatedAt = acct.exists ? Object.keys((acct.data() as Account).escrow)[0] : undefined
    if (seatedAt) return { tableId: seatedAt, reconnected: true }
    // one pool per stake (firestore.indexes.json: open, stake, seated)
    const open = await tx.get(db.collection(TABLES).where('open', '==', true).where('stake', '==', stake.id).orderBy('seated', 'desc').limit(5))
    // Not a table nobody is keeping: something long due there means no screen
    // is ticking it, so its players are gone and the sweep will clear it.
    const kept = (t: TableDoc) => t.dueAt === null || t.dueAt > now - STALE_MS
    const found = open.docs.map((d) => d.data() as TableDoc).find((t) => !t.closed && t.seats.some((s) => !s) && kept(t))
    const ctx = await load(tx, db, found ?? newTable(db.collection(TABLES).doc().id, now, 'quick', null, stake), [uid], now)
    const error = sit(ctx, uid, requestId, colour, platform, name)
    if (error) return { error, buyIn: ctx.table.buyIn }
    startIfReady(ctx)
    save(tx, db, ctx)
    tx.set(lobbyRef, { lastTable: ctx.table.id, updatedAt: now })
    return { tableId: ctx.table.id }
  })
}

/** No 0/O, 1/I/L: a code read aloud or off a phone comes out right. */
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const newCode = () => Array.from({ length: 6 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('')
export const validCode = (c: unknown): c is string => typeof c === 'string' && new RegExp(`^[${CODE_LETTERS}]{6}$`).test(c)

/**
 * A private table at a stake the player chooses: they sit down (real chips:
 * the stake's buy-in from their wallet, as at quick play) and get a
 * six-character code for their friends, who pay the same buy-in. Never in the
 * quick-play pool. A player already seated somewhere is sent back there
 * instead.
 */
export async function createPrivate(db: Firestore, uid: string, requestId: string, now = Date.now(), colour?: unknown, platform?: unknown, name?: unknown, stake: Stake = DEFAULT_STAKE): Promise<Reply> {
  if (!validId(requestId)) return { error: 'bad-request' }
  return db.runTransaction(async (tx) => {
    const acct = await tx.get(db.collection(ACCOUNTS).doc(uid))
    const seatedAt = acct.exists ? Object.keys((acct.data() as Account).escrow)[0] : undefined
    if (seatedAt) return { tableId: seatedAt, reconnected: true }
    let code = ''
    for (let tries = 0; tries < 8 && !code; tries++) {
      const c = newCode()
      if (!(await tx.get(db.collection(CODES).doc(c))).exists) code = c
    }
    if (!code) return { error: 'try-again' }
    const ctx = await load(tx, db, newTable(db.collection(TABLES).doc().id, now, 'private', code, stake), [uid], now)
    const error = sit(ctx, uid, requestId, colour, platform, name)
    if (error) return { error, buyIn: ctx.table.buyIn }
    save(tx, db, ctx)
    tx.create(db.collection(CODES).doc(code), { tableId: ctx.table.id, createdAt: now })
    return { tableId: ctx.table.id, code }
  })
}

/** Join a private table by its code (any case): its own stake's buy-in, and
 *  dealt in from the next hand. */
export async function joinPrivate(db: Firestore, uid: string, code: string, requestId: string, now = Date.now(), colour?: unknown, platform?: unknown, name?: unknown): Promise<Reply> {
  const c = typeof code === 'string' ? code.trim().toUpperCase() : ''
  if (!validId(requestId) || !validCode(c)) return { error: validId(requestId) ? 'no-table' : 'bad-request' }
  return db.runTransaction(async (tx) => {
    const [codeDoc, acct] = await tx.getAll(db.collection(CODES).doc(c), db.collection(ACCOUNTS).doc(uid))
    const seatedAt = acct.exists ? Object.keys((acct.data() as Account).escrow)[0] : undefined
    if (seatedAt) return { tableId: seatedAt, reconnected: true }
    if (!codeDoc.exists) return { error: 'no-table' }
    const snap = await tx.get(db.collection(TABLES).doc(codeDoc.data()!.tableId as string))
    const t = snap.exists ? (snap.data() as TableDoc) : null
    if (!t || t.closed) return { error: 'no-table' }
    const ctx = await load(tx, db, t, [uid], now)
    const error = sit(ctx, uid, requestId, colour, platform, name)
    if (error) return { tableId: t.id, error, buyIn: t.buyIn }
    startIfReady(ctx)
    save(tx, db, ctx)
    return { tableId: t.id, code: c }
  })
}

export const actAt = (db: Firestore, uid: string, tableId: string, intent: Intent, now = Date.now()) =>
  onTable(db, tableId, now, [], (ctx) => move(ctx, uid, intent))

/**
 * Let time move on. Every screen at the table asks when its clock says
 * something is due, so most asks come a moment after another screen's has
 * already done the work: those are answered from a plain read, without a
 * transaction to queue behind the one that did it.
 */
export async function tickAt(db: Firestore, tableId: string, now = Date.now()): Promise<Reply> {
  if (!validId(tableId)) return { error: 'bad-request' }
  const snap = await db.collection(TABLES).doc(tableId).get()
  if (!snap.exists) return { error: 'no-table' }
  const due = (snap.data() as TableDoc).dueAt
  if (due === null || due > now) return { tableId, at: now }
  return onTable(db, tableId, now, [], (ctx) => tickTable(ctx))
}

/** A screen at the table says its player is still there (every 20 s while it
 *  is open). Not a transaction: the player's own document, read by the next
 *  one at their table. Saying so about a table they are not at changes nothing. */
export async function hereAt(db: Firestore, uid: string, tableId: string, now = Date.now()): Promise<void> {
  if (!validId(tableId)) return
  await db.collection(PRESENCE).doc(uid).set({ tableId, at: now })
}

/** Buy back in after busting, while the seat is held (REBUY_MS). */
export const rebuyAt = (db: Firestore, uid: string, tableId: string, requestId: string, now = Date.now()) =>
  validId(requestId) ? onTable(db, tableId, now, [], (ctx) => rebuyTable(ctx, uid, requestId)) : Promise.resolve({ error: 'bad-request' })

export const leaveAt = (db: Firestore, uid: string, tableId: string, requestId: string, now = Date.now()) =>
  validId(requestId) ? onTable(db, tableId, now, [], (ctx) => leaveTable(ctx, uid, requestId)) : Promise.resolve({ error: 'bad-request' })

/** For the scheduled sweep: tables something is due at. */
export async function dueTables(db: Firestore, now = Date.now(), limit = 100): Promise<string[]> {
  const q = await db.collection(TABLES).where('dueAt', '<=', now).limit(limit).get()
  return q.docs.map((d) => d.id)
}
