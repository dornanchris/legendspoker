/**
 * `npm run check:online [hands]` — the online hand engine (server/src/hand.ts)
 * with no Firebase. Default 10,000 hands, the Phase C exit number.
 *
 * Every hand: 2-5 players in up to five chairs, uneven stacks (some under a
 * blind) so side pots and all-ins from the blinds happen. Between EVERY step
 * the record goes through JSON, as Firestore stores it, so each request is
 * a "restart" that rebuilds the hand from the record alone. At each step:
 * - most intents are legal moves from the player to act;
 * - the rest are cheats and accidents, every one of which must be refused
 *   and change nothing: the wrong player, a stale version, a size outside
 *   the legal range or not a whole number, an action not on offer, the wrong
 *   hand, too late; retries of earlier requests must change nothing either;
 * - sometimes the clock runs out and `timeout` plays check or fold;
 * - the public view must hold no hole card, ever, except hands turned over
 *   at a contested showdown (never a folded one, never an uncalled winner);
 * - two rebuilds of the same record must agree exactly.
 * At the end: chips conserved (net sums to zero, whole numbers, no stack
 * below zero) AND paid to the right players, by an independent textbook
 * settlement with pokersolver, as check:pots does for the campaign.
 */
import solverPkg from 'pokersolver'
import {
  type HandRecord, type Intent, ALL_CARDS, GRACE_MS, TURN_MS,
  act, freshDeck, holeCards, inspect, startHand, timeout, validDeck, view,
} from '../src/hand'

const { Hand } = solverPkg as any
const HANDS = Number(process.argv[2] ?? 10000)

let failures = 0
const fail = (msg: string) => { failures++; if (failures <= 15) console.error('FAIL', msg) }

let s = 0x5eed1234
const rand = () => ((s ^= s << 13), (s ^= s >>> 17), (s ^= s << 5), (s >>> 0) / 4294967296)
const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1))
const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]

/** A test deck from the test's own seeded stream, so a failure reproduces.
 *  (Real hands use freshDeck(), checked separately below.) */
function testDeck() {
  const d = [...ALL_CARDS]
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [d[i], d[j]] = [d[j], d[i]] }
  return d
}

/** The textbook settlement (check:pots): one pot per distinct amount the
 *  live players put in, contested by every live player who reached it. */
function textbook(put: number[], live: number[], hole: Map<number, string[]>, board: string[]): number[] {
  const won = put.map(() => 0)
  if (live.length === 1) { won[live[0]] = put.reduce((a, b) => a + b, 0); return won }
  const hand = new Map(live.map((i) => [i, Hand.solve([...hole.get(i)!, ...board])]))
  const levels = [...new Set(live.map((i) => put[i]))].filter((l) => l > 0).sort((a, b) => a - b)
  let prev = 0
  levels.forEach((level, k) => {
    let pot = put.reduce((a, p) => a + Math.min(p, level) - Math.min(p, prev), 0)
    if (k === levels.length - 1) pot += put.reduce((a, p) => a + Math.max(0, p - level), 0)
    const eligible = live.filter((i) => put[i] >= level)
    const best = Hand.winners(eligible.map((i) => hand.get(i)))
    const winners = eligible.filter((i) => best.includes(hand.get(i)))
    for (const w of winners) won[w] += pot / winners.length
    prev = level
  })
  return won
}

const roundTrip = (r: HandRecord): HandRecord => JSON.parse(JSON.stringify(r))
const stats = { hands: 0, moves: 0, refused: 0, replays: 0, timeouts: 0, showdowns: 0, sidePots: 0, foldOuts: 0, misPaid: 0 }
const started = Date.now()

for (let h = 0; h < HANDS; h++) {
  const chairs = int(2, 5)
  const players = int(2, chairs)
  const seats: HandRecord['seats'] = Array.from({ length: chairs }, () => null)
  const free = [...seats.keys()]
  for (let p = 0; p < players; p++) {
    const chair = free.splice(int(0, free.length - 1), 1)[0]
    const stack = pick([2000, 2000, int(100, 6000), int(5, 60), int(1000, 50000)])
    seats[chair] = { uid: `u${h}-${p}`, stack }
  }
  const occupied = seats.map((x, i) => (x ? i : -1)).filter((i) => i >= 0)
  const [smallBlind, bigBlind] = pick([[10, 20], [10, 20], [25, 50]])
  const t0 = Date.UTC(2026, 10, 25, 12) + h * 1000
  let rec = startHand({ handId: `h${h}`, tableId: 'tbl', seats, button: pick(occupied), smallBlind, bigBlind, startedAt: t0 }, testDeck())
  let now = t0
  const done: { uid: string; intent: Intent }[] = []
  let guard = 0

  for (;;) {
    rec = roundTrip(rec)
    const v = view(rec)
    if (JSON.stringify(v) !== JSON.stringify(view(roundTrip(rec)))) fail(`h${h}: two rebuilds disagree`)
    // No hole card in public, except what a contested showdown turned over.
    const dealt = inspect(rec).hole
    const shown = new Set((v.result?.shown ?? []).map((x) => x.seat))
    const pub = JSON.stringify(v)
    dealt.forEach((cards, seat) => {
      if (!cards || shown.has(seat)) return
      for (const c of cards) if (pub.includes(`"${c}"`)) fail(`h${h}: seat ${seat}'s ${c} is in the public view`)
    })
    if (v.result) break
    if (++guard > 400) { fail(`h${h}: hand did not end`); break }

    const seat = v.toAct!
    const uid = rec.seats[seat]!.uid
    const legal = v.legal!
    const roll = rand()
    const keep = legal.actions.filter((a) => a !== 'fold')
    const base: Intent = { handId: rec.handId, action: rand() < 0.12 || !keep.length ? pick(legal.actions) : pick(keep), expectedVersion: v.version, requestId: `r${h}-${guard}` }
    if (base.action === 'bet' || base.action === 'raise') base.amount = rand() < 0.3 ? legal.max! : int(legal.min!, legal.max!)

    if (roll < 0.06) {
      // The clock runs out.
      const early = timeout(rec, now + 1000)
      if (early && v.deadline! > now + 1000 + GRACE_MS) fail(`h${h}: timed out before the deadline`)
      now = v.deadline! + GRACE_MS
      const r = timeout(rec, now)
      if (!r || !r.ok) { fail(`h${h}: no timeout after the deadline`); break }
      const m = r.rec.moves[r.rec.moves.length - 1]
      const want = legal.actions.includes('check') ? 'check' : 'fold'
      if (m.action !== want || m.seat !== seat || !m.auto) fail(`h${h}: timeout played ${m.action} for seat ${m.seat}, want ${want} for ${seat}`)
      rec = r.rec
      stats.timeouts++
      continue
    }
    if (roll < 0.22) {
      // A cheat or an accident: must be refused, record untouched.
      const other = rec.seats.find((x, i) => x && i !== seat)!.uid
      const bad: [string, string, Intent, number][] = [
        ['another player', other, base, now],
        ['a stale version', uid, { ...base, expectedVersion: v.version - 1 }, now],
        ['a version from the future', uid, { ...base, expectedVersion: v.version + 1 }, now],
        ['the wrong hand', uid, { ...base, handId: 'h-other' }, now],
        ['too late', uid, base, v.deadline! + GRACE_MS + 1],
        ['an action not on offer', uid, { ...base, action: (['check', 'call', 'bet', 'raise'] as const).find((a) => !legal.actions.includes(a)) ?? ('shove' as any) }, now],
      ]
      if (legal.max !== undefined) {
        const a = legal.actions.includes('raise') ? 'raise' : 'bet'
        bad.push(['a size over the stack', uid, { ...base, action: a, amount: legal.max + 1 }, now])
        bad.push(['a size under the minimum', uid, { ...base, action: a, amount: legal.min! - 1 }, now])
        bad.push(['a fractional size', uid, { ...base, action: a, amount: legal.min! + 0.5 }, now])
        bad.push(['no size', uid, { ...base, action: a, amount: undefined }, now])
      }
      const [what, who, intent, when] = pick(bad)
      const before = JSON.stringify(rec)
      const r = act(rec, who, { ...intent, requestId: `bad-${h}-${guard}` }, when)
      if (r.ok) fail(`h${h}: accepted ${what}`)
      if (JSON.stringify(rec) !== before) fail(`h${h}: refusing ${what} changed the record`)
      stats.refused++
      continue
    }
    if (roll < 0.27 && done.length) {
      // A retry of something already done: nothing changes.
      const { uid: u, intent } = pick(done)
      const r = act(rec, u, intent, now)
      if (!r.ok || !r.replayed || r.rec !== rec) fail(`h${h}: a retried request was not a no-op`)
      stats.replays++
      continue
    }
    now += int(200, TURN_MS - 1000)
    const r = act(rec, uid, base, now)
    if (!r.ok) { fail(`h${h}: refused a legal ${base.action} ${base.amount ?? ''}: ${r.error}`); break }
    done.push({ uid, intent: base })
    rec = r.rec
    stats.moves++
  }

  // ---- The hand is over: who got what --------------------------------------
  const ins = inspect(rec)
  const res = ins.result
  if (!res) continue
  stats.hands++
  const net = res.net
  if (net.reduce((a, b) => a + b, 0) !== 0) fail(`h${h}: chips not conserved: net ${net}`)
  if (net.some((n) => !Number.isSafeInteger(n))) fail(`h${h}: a fractional chip: ${net}`)
  rec.seats.forEach((x, i) => { if (x && x.stack + net[i] < 0) fail(`h${h}: seat ${i} below zero`) })
  const folded = new Set(ins.folded)
  for (const x of res.shown) if (folded.has(x.seat)) fail(`h${h}: a folded hand was shown`)
  const live = occupied.filter((i) => !folded.has(i))
  if (live.length === 1) {
    stats.foldOuts++
    if (res.shown.length) fail(`h${h}: an uncalled winner was shown`)
  } else stats.showdowns++
  const put = ins.put!
  if (new Set(live.map((i) => put[i]).filter((p) => p > 0)).size > 1) stats.sidePots++
  const hole = new Map(res.shown.map((x) => [x.seat, x.cards]))
  if (live.length > 1 && live.some((i) => !hole.has(i))) fail(`h${h}: a live hand at showdown was not shown`)
  const won = textbook(put, live, hole, res.board)
  const pots = new Set(live.map((i) => put[i])).size
  const got = net.map((n, i) => n + put[i])
  if (got.some((g, i) => Math.abs(g - won[i]) > pots)) {
    stats.misPaid++
    fail(`h${h}: paid ${got.join('/')}, textbook ${won.map((w) => w.toFixed(1)).join('/')}`)
  }
  // A player's private cards are theirs; another seat's are not in it.
  for (const i of occupied) if (JSON.stringify(holeCards(rec, i)) !== JSON.stringify(ins.hole[i])) fail(`h${h}: private cards wrong for seat ${i}`)
}

// The real deck: the secure shuffle gives whole, different decks.
{
  const a = freshDeck(), b = freshDeck()
  if (!validDeck(a) || !validDeck(b)) fail('freshDeck() is not a deck')
  if (a.join() === b.join()) fail('two fresh decks came out the same')
}

const secs = ((Date.now() - started) / 1000).toFixed(1)
console.log(`hands ${stats.hands} (${stats.showdowns} showdowns, ${stats.sidePots} with side pots, ${stats.foldOuts} won uncalled), ` +
  `moves ${stats.moves}, cheats refused ${stats.refused}, retries ${stats.replays}, timeouts ${stats.timeouts}, ${secs}s`)
if (failures) {
  console.error(`check:online FAILED (${failures})`)
  process.exit(1)
}
console.log('check:online passed: every hand rebuilt from its record, cheats refused, no card leaked, chips conserved and paid to the right players')
