/**
 * One online hand of hold'em, as pure functions over a stored record.
 *
 * The record is the hand's whole truth: who sat where with what, the button
 * and blinds, the DECK (shuffled once with crypto.randomInt, never from
 * src/rng.ts), and every move taken. Nothing else is kept: each request
 * rebuilds poker-ts from the record and replays the moves, exactly as the
 * campaign resumes a save from its seed and decision log. A server restart
 * therefore cannot lose, change or double a hand; the next request rebuilds
 * the same table.
 *
 * The record lives where no client can read it (hands_private/, see
 * firestore.rules). Clients get `view()` (public: board, bets, stacks,
 * whose turn, the result) and `holeCards()` for their own seat only.
 *
 * Moves arrive as INTENTS (`act`): the server checks the hand, the version
 * the client saw, the seat, the deadline, the action and its size against
 * poker-ts's own legal actions. A turn not taken in time is played for the
 * player by `timeout`: check when legal, otherwise fold.
 *
 * Rules carried over from CLAUDE.md:
 * - poker-ts keeps a folded player's hole cards: folds are tracked here,
 *   from the moves, and a folded hand is never shown.
 * - A pot nobody called is won without showing.
 * - poker-ts must be the patched copy: assertPatchedEngine() refuses to run
 *   otherwise (chips vanished and side pots were mispaid without it).
 */
import { randomInt } from 'node:crypto'
import pokerPkg from 'poker-ts'
import { assertPatchedEngine } from '../../src/engine-guard'

const { Table: Poker } = pokerPkg as any
assertPatchedEngine()

/** How long a player has to act, and the grace for their own late click. */
export const TURN_MS = 30_000
export const GRACE_MS = 2_000

export const RANKS = '23456789TJQKA'
export const SUITS = 'cdhs' // poker-ts's suit order: clubs, diamonds, hearts, spades

export type Action = 'fold' | 'check' | 'call' | 'bet' | 'raise'
export type Street = 'preflop' | 'flop' | 'turn' | 'river'

export type SeatAtStart = { uid: string; stack: number }

export type Setup = {
  handId: string
  tableId: string
  /** By chair. `stack` is the chips the player brought to this hand. */
  seats: (SeatAtStart | null)[]
  button: number
  smallBlind: number
  bigBlind: number
  startedAt: number
}

export type Move = {
  seat: number
  action: Action
  /** For a bet or raise: the bet's total size this street ("raise to"). */
  amount?: number
  requestId: string
  at: number
  /** Played by the server on a timeout. */
  auto?: boolean
}

/** The server-only record. `deck` is the order poker-ts deals from (the
 *  last card first). */
export type HandRecord = Setup & { deck: string[]; moves: Move[] }

export type Intent = {
  handId: string
  action: Action
  amount?: number
  /** The `version` of the view the client acted on. */
  expectedVersion: number
  requestId: string
}

export type PublicSeat = { uid: string; stack: number; bet: number; folded: boolean; allIn: boolean }

export type Result = {
  /** Chips won (+) or lost (-) this hand, by chair. Sums to zero. */
  net: number[]
  /** Hands turned over at a contested showdown. Folded hands never. */
  shown: { seat: number; cards: string[] }[]
  /** Chairs that took chips from a pot two or more live players contested
   *  at showdown (a split counts for each): the "showdowns won" counter. */
  showdownWins: number[]
  board: string[]
  endedAt: number
  /** What each chair put in this hand, by chair: public (everyone saw the
   *  bets), so a screen can push each winner's share of the pot to them. */
  put?: number[]
}

/** The latest move, as everyone at the table saw it: for the plates' last
 *  action ("Call 40") and the figures. `amount` is a bet or raise's total. */
export type LastMove = { seat: number; action: Action; amount?: number; auto?: boolean }

export type PublicHand = {
  handId: string
  tableId: string
  version: number
  button: number
  smallBlind: number
  bigBlind: number
  street: Street | 'done'
  board: string[]
  seats: (PublicSeat | null)[]
  /** Chips in the middle, not counting bets still in front of players. */
  pot: number
  toAct: number | null
  legal: { actions: Action[]; min?: number; max?: number } | null
  deadline: number | null
  result: Result | null
  last?: LastMove | null
}

// ---- The deck ---------------------------------------------------------------

export const ALL_CARDS: readonly string[] = [...SUITS].flatMap((s) => [...RANKS].map((r) => r + s))

/** A deck shuffled with the operating system's secure random source. */
export function freshDeck(): string[] {
  const d = [...ALL_CARDS]
  for (let i = d.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[d[i], d[j]] = [d[j], d[i]]
  }
  return d
}

export function validDeck(deck: unknown): deck is string[] {
  return Array.isArray(deck) && deck.length === 52 && new Set(deck).size === 52 && deck.every((c) => ALL_CARDS.includes(c))
}

const codeOf = (c: { rank: number; suit: number }) => RANKS[c.rank] + SUITS[c.suit]
const faceCode = (c: { rank: string; suit: string }) => c.rank + c.suit[0]

/** A "shuffle" that puts poker-ts's deck in the stored order. poker-ts's
 *  Deck is an Array subclass: plain index loops only (slice or map would
 *  run its constructor again). */
function stored(deck: string[]) {
  return (cards: any) => {
    const byCode = new Map<string, unknown>()
    for (let i = 0; i < 52; i++) byCode.set(codeOf(cards[i]), cards[i])
    for (let i = 0; i < 52; i++) cards[i] = byCode.get(deck[i])
  }
}

// ---- Rebuilding a hand ------------------------------------------------------

type Live = {
  t: any
  rec: HandRecord
  folded: Set<number>
  start: number[]
  /** What each chair put in, read just before the showdown pays out. */
  put: number[] | null
  /** Every chair's cards, read at the deal: poker-ts refuses once the hand is over. */
  hole: (string[] | null)[]
  result: Result | null
}

/** Run the betting forward past rounds nobody can act in, to the showdown
 *  when the last round is done. Mirrors check:pots and game.ts. */
function advance(l: Live, at: number) {
  const { t } = l
  while (t.isHandInProgress() && !t.isBettingRoundInProgress()) {
    t.endBettingRound()
    if (t.areBettingRoundsCompleted()) {
      const live = l.rec.seats.map((s, i) => i).filter((i) => l.rec.seats[i] && !l.folded.has(i))
      const contested = live.length >= 2
      const board = (t.communityCards() as any[]).map(faceCode)
      const pots: { eligible: number[] }[] = t.pots().map((p: any) => ({ eligible: p.eligiblePlayers as number[] }))
      const before = t.seats()
      l.put = l.start.map((s, i) => (l.rec.seats[i] ? s - (before[i]?.totalChips ?? 0) : 0))
      t.showdown()
      const perPot: any[] = t.winners() ?? []
      const wins = new Set<number>()
      pots.forEach((p, k) => {
        const inIt = p.eligible.filter((s) => live.includes(s))
        if (contested && inIt.length >= 2) for (const w of perPot[k] ?? []) wins.add(w[0] as number)
      })
      const seatsNow = t.seats()
      const net = l.rec.seats.map((s, i) => (s ? (seatsNow[i]?.totalChips ?? 0) - l.start[i] : 0))
      l.result = {
        net,
        shown: contested ? live.map((seat) => ({ seat, cards: l.hole[seat] ?? [] })) : [],
        showdownWins: [...wins].sort((a, b) => a - b),
        board,
        endedAt: at,
        put: l.put.slice(),
      }
    }
  }
}

function rebuild(rec: HandRecord): Live {
  if (!validDeck(rec.deck)) throw new Error(`hand ${rec.handId}: the stored deck is not a deck`)
  const t = new Poker({ smallBlind: rec.smallBlind, bigBlind: rec.bigBlind }, rec.seats.length, stored(rec.deck))
  rec.seats.forEach((s, i) => s && t.sitDown(i, s.stack))
  t.startHand(rec.button)
  const l: Live = { t, rec, folded: new Set(), start: rec.seats.map((s) => s?.stack ?? 0), put: null, hole: [], result: null }
  l.hole = (t.holeCards() as (any[] | null)[]).map((h, i) => (rec.seats[i] && h ? h.map(faceCode) : null))
  advance(l, rec.startedAt)
  for (const m of rec.moves) {
    if (!t.isHandInProgress() || !t.isBettingRoundInProgress() || t.playerToAct() !== m.seat) {
      throw new Error(`hand ${rec.handId}: stored move ${m.requestId} does not fit the hand`)
    }
    if (m.action === 'fold') l.folded.add(m.seat)
    t.actionTaken(m.action, m.amount)
    advance(l, m.at)
  }
  return l
}

/** The time the current turn runs out (null when the hand is over). */
export function deadlineOf(rec: HandRecord, l = rebuild(rec)): number | null {
  if (l.result) return null
  const last = rec.moves.length ? rec.moves[rec.moves.length - 1].at : rec.startedAt
  return last + TURN_MS
}

// ---- What clients see -------------------------------------------------------

export function view(rec: HandRecord): PublicHand {
  const l = rebuild(rec)
  const { t } = l
  const playing = !l.result && t.isHandInProgress() && t.isBettingRoundInProgress()
  const seatsNow = t.seats()
  const seats = rec.seats.map((s, i): PublicSeat | null => {
    if (!s) return null
    const now = seatsNow[i]
    const stack = l.result ? s.stack + l.result.net[i] : now?.stack ?? 0
    const bet = l.result ? 0 : now?.betSize ?? 0
    return { uid: s.uid, stack, bet, folded: l.folded.has(i), allIn: !l.result && !l.folded.has(i) && (now?.stack ?? 0) === 0 }
  })
  let legal: PublicHand['legal'] = null
  if (playing) {
    const { actions, chipRange } = t.legalActions()
    legal = { actions: actions as Action[] }
    if (chipRange && (actions.includes('bet') || actions.includes('raise'))) Object.assign(legal, { min: chipRange.min, max: chipRange.max })
  }
  return {
    handId: rec.handId,
    tableId: rec.tableId,
    version: rec.moves.length,
    button: rec.button,
    smallBlind: rec.smallBlind,
    bigBlind: rec.bigBlind,
    street: l.result ? 'done' : (t.roundOfBetting() as Street),
    board: l.result ? l.result.board : (t.communityCards() as any[]).map(faceCode),
    seats,
    pot: l.result ? 0 : (t.pots() as any[]).reduce((n, p) => n + p.size, 0),
    toAct: playing ? t.playerToAct() : null,
    legal,
    deadline: deadlineOf(rec, l),
    result: l.result,
    last: lastMove(rec),
  }
}

function lastMove(rec: HandRecord): LastMove | null {
  const m = rec.moves[rec.moves.length - 1]
  if (!m) return null
  const out: LastMove = { seat: m.seat, action: m.action }
  if (m.amount !== undefined) out.amount = m.amount
  if (m.auto) out.auto = true
  return out
}

/** One player's own cards: only ever written to that player's private doc. */
export function holeCards(rec: HandRecord, seat: number): string[] | null {
  return rebuild(rec).hole[seat] ?? null
}

export function result(rec: HandRecord): Result | null {
  return rebuild(rec).result
}

// ---- Moves ------------------------------------------------------------------

export type Applied =
  | { ok: true; rec: HandRecord; replayed?: boolean }
  | { ok: false; error: string }

const ACTIONS: readonly Action[] = ['fold', 'check', 'call', 'bet', 'raise']

/** A player's intent, checked against the hand; a new record if it stands. */
export function act(rec: HandRecord, uid: string, intent: Intent, now: number): Applied {
  if (rec.moves.some((m) => m.requestId === intent.requestId)) return { ok: true, rec, replayed: true }
  if (intent.handId !== rec.handId) return { ok: false, error: 'wrong-hand' }
  const l = rebuild(rec)
  const { t } = l
  if (l.result || !t.isHandInProgress()) return { ok: false, error: 'hand-over' }
  if (intent.expectedVersion !== rec.moves.length) return { ok: false, error: 'stale' }
  const seat: number = t.playerToAct()
  if (rec.seats[seat]?.uid !== uid) return { ok: false, error: 'not-your-turn' }
  if (now > deadlineOf(rec, l)! + GRACE_MS) return { ok: false, error: 'too-late' }
  if (!ACTIONS.includes(intent.action)) return { ok: false, error: 'illegal' }
  const { actions, chipRange } = t.legalActions()
  if (!actions.includes(intent.action)) return { ok: false, error: 'illegal' }
  let amount: number | undefined
  if (intent.action === 'bet' || intent.action === 'raise') {
    amount = intent.amount
    if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || !chipRange || amount < chipRange.min || amount > chipRange.max) {
      return { ok: false, error: 'bad-amount' }
    }
  }
  const move: Move = { seat, action: intent.action, requestId: intent.requestId, at: now }
  if (amount !== undefined) move.amount = amount
  return { ok: true, rec: { ...rec, moves: [...rec.moves, move] } }
}

/** The move the server plays for a player whose time ran out, or null if
 *  the turn has not expired (or the hand is over). Idempotent: its request
 *  id is the version it expired at. */
export function timeout(rec: HandRecord, now: number, force = false): Applied | null {
  const l = rebuild(rec)
  if (l.result || !l.t.isBettingRoundInProgress()) return null
  // `force`: the player has left the table, so their turn is up at once.
  if (!force && now < deadlineOf(rec, l)! + GRACE_MS) return null
  const seat: number = l.t.playerToAct()
  const action: Action = l.t.legalActions().actions.includes('check') ? 'check' : 'fold'
  const move: Move = { seat, action, requestId: `timeout-${rec.moves.length}`, at: now, auto: true }
  return { ok: true, rec: { ...rec, moves: [...rec.moves, move] } }
}

// ---- Starting a hand ----------------------------------------------------------

export function startHand(setup: Setup, deck: string[] = freshDeck()): HandRecord {
  const occupied = setup.seats.filter(Boolean)
  if (occupied.length < 2) throw new Error('a hand needs two players')
  if (!setup.seats[setup.button]) throw new Error('the button must be on an occupied chair')
  for (const s of occupied) if (!Number.isSafeInteger(s!.stack) || s!.stack <= 0) throw new Error(`bad stack for ${s!.uid}`)
  const rec: HandRecord = { ...setup, deck, moves: [] }
  rebuild(rec) // refuse a setup poker-ts would not deal
  return rec
}

/** The chair after `from` with a player in it: the next button. */
export function nextOccupied(seats: (unknown | null)[], from: number): number {
  for (let k = 1; k <= seats.length; k++) {
    const i = (from + k) % seats.length
    if (seats[i]) return i
  }
  return from
}

/** Seconds of real play each chair put into the hand, for the Father Time
 *  counter: from the deal to their fold or the end, capped at ten minutes,
 *  and nothing for a hand in which their turn timed out (idle, not play). */
export function activeSeconds(rec: HandRecord, res: Result): number[] {
  return rec.seats.map((s, i) => {
    if (!s || rec.moves.some((m) => m.seat === i && m.auto)) return 0
    const fold = rec.moves.find((m) => m.seat === i && m.action === 'fold')
    return Math.max(0, Math.min(600, Math.floor(((fold?.at ?? res.endedAt) - rec.startedAt) / 1000)))
  })
}

/** For tests: what an independent settlement needs. Never sent anywhere. */
export function inspect(rec: HandRecord) {
  const l = rebuild(rec)
  return {
    start: l.start,
    put: l.put,
    folded: [...l.folded],
    hole: l.hole,
    result: l.result,
  }
}
