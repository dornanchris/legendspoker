/**
 * Online tables. Phase C: heads-up quick play at the 2,000-chip stake.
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
 *   lobbies/{lobby}             the one table waiting for an opponent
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
 * Chips: a seat's stack IS the player's escrow for this table (ledger.ts).
 * Buy-in moves wallet -> escrow, each hand settles escrow between players
 * through the hand's pot, and leaving moves escrow -> wallet, but only once
 * the hand they are in has settled.
 */
import { FieldValue, type Firestore, type Transaction } from 'firebase-admin/firestore'
import { type Account, type Entry, type Request, MIN_BUY_IN, settle, step, validId } from './ledger'
import {
  type HandRecord, type Intent, type PublicHand, GRACE_MS,
  act, activeSeconds, holeCards, nextOccupied, startHand, timeout, view,
} from './hand'
import { ACCOUNTS, LEDGER } from './wallet'

export const TABLES = 'tables'
export const HANDS = 'hands_private'
export const LOBBIES = 'lobbies'
export const STATS = 'player_stats'

/** Heads up first (Phase D: up to five). */
export const SEATS = 2
/** 2,000 buys 100 big blinds. Blinds are an open decision (ONLINE-PLAN.md). */
export const SMALL_BLIND = 10
export const BIG_BLIND = 20
/** The pause after a hand, so both players see how it ended. */
export const BETWEEN_HANDS_MS = 5_000
/** Turns timed out in a row before a player is taken off the table. */
export const MAX_TIMEOUTS = 2
export const LOBBY = 'quick-heads-up-2000'

export type TableSeat = { uid: string; stack: number; leaving: boolean; timeouts: number }

export type TableDoc = {
  id: string
  size: number
  smallBlind: number
  bigBlind: number
  buyIn: number
  /** By chair; the same chairs as the hand record's. */
  seats: (TableSeat | null)[]
  button: number
  handNo: number
  handId: string | null
  settledHandId: string | null
  hand: PublicHand | null
  open: boolean
  /** Played out: everyone has been cashed out; clients look for a new table. */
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
}

export function newTable(id: string, now: number): TableDoc {
  return {
    id, size: SEATS, smallBlind: SMALL_BLIND, bigBlind: BIG_BLIND, buyIn: MIN_BUY_IN,
    seats: Array.from({ length: SEATS }, () => null), button: 0, handNo: 0,
    handId: null, settledHandId: null, hand: null, open: true, closed: false,
    dueAt: null, nextHandAt: null, version: 0, createdAt: now,
  }
}

// ---- Load and save ------------------------------------------------------------

async function load(tx: Transaction, db: Firestore, table: TableDoc, extra: string[], now: number): Promise<Ctx> {
  const recSnap = table.handId ? await tx.get(db.collection(HANDS).doc(table.handId)) : null
  const uids = [...new Set([...table.seats.flatMap((s) => (s ? [s.uid] : [])), ...extra])]
  const snaps = uids.length ? await tx.getAll(...uids.map((u) => db.collection(ACCOUNTS).doc(u))) : []
  const accounts = new Map<string, Account>()
  for (const s of snaps) if (s.exists) accounts.set(s.id, s.data() as Account)
  return {
    now, table: structuredClone(table), rec: recSnap?.exists ? (recSnap.data() as HandRecord) : null, recChanged: false,
    accounts, touched: new Set(), entries: [], privates: new Map(), stats: new Map(),
  }
}

function save(tx: Transaction, db: Firestore, ctx: Ctx) {
  const t = ctx.table
  const seated = t.seats.filter(Boolean).length
  t.open = !t.closed && seated < t.size && t.handNo === 0
  t.dueAt = dueAt(ctx)
  t.version++
  tx.set(db.collection(TABLES).doc(t.id), t)
  if (ctx.recChanged && ctx.rec) tx.set(db.collection(HANDS).doc(ctx.rec.handId), ctx.rec)
  for (const uid of ctx.touched) tx.set(db.collection(ACCOUNTS).doc(uid), ctx.accounts.get(uid)!)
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
      updatedAt: ctx.now,
    }, { merge: true })
  }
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

function dueAt(ctx: Ctx): number | null {
  const t = ctx.table
  if (t.closed) return null
  if (live(ctx)) return t.hand!.deadline! + GRACE_MS
  if (t.seats.some((s) => s && (s.leaving || s.stack === 0))) return ctx.now
  const ready = t.seats.filter((s) => s && s.stack > 0 && !s.leaving).length
  return ready >= 2 ? t.nextHandAt ?? ctx.now : null
}

function sit(ctx: Ctx, uid: string, requestId: string): string | undefined {
  const t = ctx.table
  if (chairOf(t, uid) >= 0) return
  const chair = t.seats.findIndex((s) => !s)
  if (chair < 0 || t.closed) return 'table-full'
  const err = ledger(ctx, uid, { kind: 'buyin', table: t.id, amount: t.buyIn, requestId })
  if (err) return err
  t.seats[chair] = { uid, stack: t.buyIn, leaving: false, timeouts: 0 }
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
  const secs = activeSeconds(rec, res)
  rec.seats.forEach((s, i) => {
    if (!s) return
    const seat = t.seats[i]!
    seat.stack = s.stack + res.net[i]
    if (ctx.accounts.get(s.uid)!.escrow[t.id] !== seat.stack) throw new Error(`settling ${rec.handId}: ${s.uid}'s seat and escrow disagree`)
    const timedOut = rec.moves.some((m) => m.seat === i && m.auto)
    seat.timeouts = timedOut && !seat.leaving ? seat.timeouts + 1 : 0
    if (seat.timeouts >= MAX_TIMEOUTS) seat.leaving = true
    ctx.stats.set(s.uid, { hands: 1, wins: res.showdownWins.includes(i) ? 1 : 0, seconds: secs[i] })
  })
  t.settledHandId = rec.handId
  t.nextHandAt = ctx.now + BETWEEN_HANDS_MS
  cleanup(ctx)
}

/** Between hands: cash out whoever left, timed out or busted. A table that
 *  has played and is down to one player closes, and they are cashed out
 *  too (their client looks for a new table). */
function cleanup(ctx: Ctx) {
  const t = ctx.table
  if (live(ctx)) return
  const out = (i: number, why: string) => {
    const s = t.seats[i]!
    const err = ledger(ctx, s.uid, { kind: 'cashout', table: t.id, requestId: `${why}-${t.handNo}-${i}` })
    if (err) throw new Error(`cashing out ${s.uid} at ${t.id}: ${err}`)
    t.seats[i] = null
    ctx.privates.set(s.uid, null)
  }
  t.seats.forEach((s, i) => { if (s && (s.leaving || s.stack === 0)) out(i, 'auto') })
  if (t.handNo > 0 && t.seats.filter(Boolean).length < 2) {
    t.seats.forEach((s, i) => { if (s) out(i, 'closed') })
    t.closed = true
    t.nextHandAt = null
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
  afterMove(ctx)
}

function tickTable(ctx: Ctx) {
  if (live(ctx)) {
    const r = timeout(ctx.rec!, ctx.now)
    if (r?.ok) { ctx.rec = r.rec; ctx.recChanged = true; afterMove(ctx) }
  }
  if (!live(ctx)) { cleanup(ctx); startIfReady(ctx) }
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

export type Reply = { tableId?: string; error?: string; reconnected?: boolean }

async function onTable(db: Firestore, tableId: string, now: number, extra: string[], fn: (ctx: Ctx) => string | undefined | void): Promise<Reply> {
  if (!validId(tableId)) return { error: 'bad-request' }
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(db.collection(TABLES).doc(tableId))
    if (!snap.exists) return { error: 'no-table' }
    const ctx = await load(tx, db, snap.data() as TableDoc, extra, now)
    const error = fn(ctx)
    if (error) return { tableId, error }
    save(tx, db, ctx)
    return { tableId }
  })
}

/** Quick play: the table waiting for an opponent, or a new one. A player
 *  already seated somewhere is sent back there (reconnecting). */
export async function quickSeat(db: Firestore, uid: string, requestId: string, now = Date.now()): Promise<Reply> {
  if (!validId(requestId)) return { error: 'bad-request' }
  const lobbyRef = db.collection(LOBBIES).doc(LOBBY)
  return db.runTransaction(async (tx) => {
    const [lobby, acct] = await tx.getAll(lobbyRef, db.collection(ACCOUNTS).doc(uid))
    const seatedAt = acct.exists ? Object.keys((acct.data() as Account).escrow)[0] : undefined
    if (seatedAt) return { tableId: seatedAt, reconnected: true }
    const waitingId = lobby.exists ? (lobby.data()!.tableId as string | null) : null
    let table: TableDoc | null = null
    if (waitingId) {
      const w = await tx.get(db.collection(TABLES).doc(waitingId))
      const t = w.exists ? (w.data() as TableDoc) : null
      if (t && t.open && t.seats.some((s) => !s)) table = t
    }
    const ctx = await load(tx, db, table ?? newTable(db.collection(TABLES).doc().id, now), [uid], now)
    const error = sit(ctx, uid, requestId)
    if (error) return { error }
    startIfReady(ctx)
    save(tx, db, ctx)
    tx.set(lobbyRef, { tableId: ctx.table.open ? ctx.table.id : null, updatedAt: now })
    return { tableId: ctx.table.id }
  })
}

export const actAt = (db: Firestore, uid: string, tableId: string, intent: Intent, now = Date.now()) =>
  onTable(db, tableId, now, [], (ctx) => move(ctx, uid, intent))

export const tickAt = (db: Firestore, tableId: string, now = Date.now()) =>
  onTable(db, tableId, now, [], (ctx) => tickTable(ctx))

export const leaveAt = (db: Firestore, uid: string, tableId: string, requestId: string, now = Date.now()) =>
  validId(requestId) ? onTable(db, tableId, now, [], (ctx) => leaveTable(ctx, uid, requestId)) : Promise.resolve({ error: 'bad-request' })

/** For the scheduled sweep: tables something is due at. */
export async function dueTables(db: Firestore, now = Date.now(), limit = 100): Promise<string[]> {
  const q = await db.collection(TABLES).where('dueAt', '<=', now).limit(limit).get()
  return q.docs.map((d) => d.id)
}
