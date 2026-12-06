/**
 * Part of `npm run check:emu` (server/): online tables against real
 * Firestore transactions in the emulators. The service functions take the
 * clock as an argument, so turns run out without waiting 30 seconds; the
 * last section calls the deployed-shape functions over HTTP with real time
 * and emulator sign-ins.
 *
 * Phase C and D's exit tests, as far as a machine can run them: a modified
 * client cannot see cards, change balances or act out of turn; players
 * gather at the fullest table, join between hands, time out, leave and
 * reconnect at tables of two to five; racing requests and a disconnect
 * during an all-in neither make nor destroy chips; a hand settles once and
 * pays the right players (check:online does that 10,000 times); a player
 * whose screen stops checking in is taken off, even alone at a private table.
 * Stakes: one pool per stake, blinds that never move, and a player who busts
 * keeps the seat to buy back in, then is cashed out when the time runs out.
 */
import { readFileSync } from 'node:fs'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { type Account, type Entry, reconcile } from '../src/ledger'
import type { Action, HandRecord, Intent, PublicHand } from '../src/hand'
import {
  type PrivateCards, type TableDoc, ABSENT_MS, BETWEEN_HANDS_MS, HANDS, PRESENCE, REBUY_MS, STATS, TABLES,
  actAt, createPrivate, dueTables, hereAt, joinPrivate, leaveAt, quickSeat, rebuyAt, tickAt, validCode,
} from '../src/tables'
import { stakeOf } from '../src/stakes'
import { ACCOUNTS, LEDGER, perform } from '../src/wallet'

const PROJECT = 'demo-legendspoker'
let failures = 0
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${what}`)
  if (!ok) failures++
}

initializeApp({ projectId: PROJECT })
const db = getFirestore()
db.settings({ ignoreUndefinedProperties: true })

let n = 0
const rid = () => `req${n++}`
let clock = Date.UTC(2026, 10, 25, 13)
const table = async (id: string) => (await db.collection(TABLES).doc(id).get()).data() as TableDoc
const cardsOf = async (t: string, uid: string) =>
  (await db.collection(TABLES).doc(t).collection('private').doc(uid).get()).data() as PrivateCards | undefined
const record = async (h: string) => (await db.collection(HANDS).doc(h).get()).data() as HandRecord
const account = async (uid: string) => (await db.collection(ACCOUNTS).doc(uid).get()).data() as Account
const entriesOf = async (uid: string) =>
  (await db.collection(LEDGER).where('account', '==', uid).get()).docs.map((d) => d.data() as Entry)
const intent = (h: PublicHand, action: Action, amount?: number): Intent =>
  ({ handId: h.handId, action, expectedVersion: h.version, requestId: rid(), ...(amount !== undefined ? { amount } : {}) })
const passive = (h: PublicHand): Action => (h.legal!.actions.includes('check') ? 'check' : 'call')
const toActUid = (t: TableDoc) => t.seats[t.hand!.toAct!]!.uid
const atTable = (t: TableDoc) => t.seats.reduce((a, s) => a + (s?.stack ?? 0), 0)
const inHand = (t: TableDoc) => (t.hand?.seats ?? []).filter(Boolean).length

/** Every screen at the table checks in now (tables.ts hereAt), except the
 *  players `away`: the server takes off anyone quiet for ABSENT_MS. */
async function here(tid: string, away: string[] = []) {
  const t = await table(tid)
  await Promise.all(t.seats.flatMap((s) => (s && !away.includes(s.uid) ? [hereAt(db, s.uid, tid, clock)] : [])))
}
/** Play the current hand out: `decide` picks each turn's action, or null to
 *  let the turn time out (a tick at the deadline). */
async function playOut(tid: string, decide: (t: TableDoc) => Action | null, away: string[] = []) {
  for (let guard = 0; guard < 120; guard++) {
    const t = await table(tid)
    if (!t.hand || t.hand.result || t.closed) return t
    clock += 1000
    const a = decide(t)
    if (a === null) {
      clock = Math.max(clock, t.dueAt!)
      await here(tid, away)
      await tickAt(db, tid, clock)
    } else {
      await here(tid, away)
      const r = await actAt(db, toActUid(t), tid, intent(t.hand, a), clock)
      if (r.error) { check(false, `a legal ${a} was refused: ${r.error}`); return t }
    }
  }
  return table(tid)
}
/** Past the pause: the next hand is dealt (or the table closes). */
async function nextHand(tid: string, away: string[] = []) {
  clock += BETWEEN_HANDS_MS + 1
  await here(tid, away)
  await tickAt(db, tid, clock)
  return table(tid)
}

// ---- 1. Gathering at one table ------------------------------------------------

console.log('tables: seating')
const [A, B, C, D, E, F, G] = ['ana', 'ben', 'cal', 'dee', 'eli', 'fay', 'gus']
const [ra, rb] = await Promise.all([quickSeat(db, A, rid(), clock), quickSeat(db, B, rid(), clock)])
const T = ra.tableId!
check(!!T && rb.tableId === T, 'two players asking at the same moment are seated at one table')
{
  const t = await table(T)
  check(!!t.hand && inHand(t) === 2 && t.open && t.seated === 2, 'two seated: a hand is dealt, and the table still has room')
  const ca = await cardsOf(T, A), cb = await cardsOf(T, B)
  check(ca?.cards.length === 2 && cb?.cards.length === 2, 'each player has two private cards')
  const pub = JSON.stringify(t)
  check(![...ca!.cards, ...cb!.cards].some((c) => pub.includes(`"${c}"`)), 'no hole card in the public table')
  check(pub.indexOf('deck') < 0, 'no deck in the public table')
  const again = await quickSeat(db, A, rid(), clock)
  check(again.tableId === T && !!again.reconnected, 'asking again sends a player back to their table')
  check((await entriesOf(A)).filter((e) => e.kind === 'buyin').length === 1, 'reconnecting buys in nothing more')
}
{
  const rc = await quickSeat(db, C, rid(), clock)
  const t = await table(T)
  const chair = t.seats.findIndex((s) => s?.uid === C)
  check(rc.tableId === T && chair >= 0 && !t.hand!.seats[chair], 'a third player sits down mid-hand and waits for the next')
  check(!(await cardsOf(T, C)), 'a player waiting for the next hand has no cards')
  check((await account(C)).escrow[T] === 2000, 'their 2,000 is at the table already')
  const [rd, re] = await Promise.all([quickSeat(db, D, rid(), clock), quickSeat(db, E, rid(), clock)])
  const full = await table(T)
  check(rd.tableId === T && re.tableId === T && full.seated === 5 && !full.open, 'two more at once: the table is full and taken off the list')
  const rf = await quickSeat(db, F, rid(), clock)
  check(!!rf.tableId && rf.tableId !== T, 'a sixth player opens a new table')
}

// ---- 2. A modified client ------------------------------------------------------

console.log('tables: cheats')
{
  const t = await table(T)
  const h = t.hand!
  const mover = toActUid(t), other = mover === A ? B : A
  const tries: [string, Promise<{ error?: string }>, string][] = [
    ['acting out of turn', actAt(db, other, T, intent(h, 'call'), clock), 'not-your-turn'],
    ['acting while waiting for the next hand', actAt(db, C, T, intent(h, 'call'), clock), 'not-your-turn'],
    ['a version not yet seen', actAt(db, mover, T, { ...intent(h, 'call'), expectedVersion: h.version + 1 }, clock), 'stale'],
    ['another hand', actAt(db, mover, T, { ...intent(h, 'call'), handId: 'nope' }, clock), 'wrong-hand'],
    ['a raise past the stack', actAt(db, mover, T, intent(h, 'raise', h.legal!.max! + 1), clock), 'bad-amount'],
    ['a player from another table', actAt(db, F, T, intent(h, 'call'), clock), 'not-your-turn'],
  ]
  for (const [what, p, want] of tries) {
    const r = await p
    check(r.error === want, `refused: ${what} (${r.error})`)
  }
  check((await table(T)).hand!.version === h.version, 'nothing refused changed the hand')
  const dup = intent(h, 'call')
  clock += 1000
  await Promise.allSettled([1, 2, 3].map(() => actAt(db, mover, T, dup, clock)))
  check((await record(h.handId)).moves.length === 1, 'one move sent three times at once: played once')
}

// ---- 3. A hand to the end; the next one deals everyone in ---------------------------

console.log('tables: hands')
{
  const t = await playOut(T, (t) => passive(t.hand!))
  const h = t.hand!
  check(!!h.result, `hand 1 ended (${h.result?.shown.length ? 'showdown' : 'uncalled'})`)
  check(atTable(t) === 10000, `10,000 at the table: the two in the hand settled, three waited (${t.seats.map((s) => s?.stack).join(' + ')})`)
  const settles = (await db.collection(LEDGER).where('ref', '==', h.handId).get()).docs.map((d) => d.data() as Entry)
  check(settles.length === h.result!.net.filter((x) => x !== 0).length && settles.every((e) => e.kind === 'settle'), `settled once: ${settles.length} entries`)
  for (const s of t.seats) if (s) check((await account(s.uid)).escrow[T] === s.stack, `${s.uid}'s escrow is their stack (${s.stack})`)
  const st = (await db.collection(STATS).doc(A).get()).data()
  check(st?.handsPlayed === 1 && typeof st.activeSeconds === 'number', `counters kept: ${JSON.stringify(st)}`)
  check(!(await db.collection(STATS).doc(C).get()).exists, 'a player who waited played no hand')
}
{
  await tickAt(db, T, clock + 1000)
  check((await table(T)).handNo === 1, 'no deal during the pause')
  const t = await nextHand(T)
  check(t.handNo === 2 && inHand(t) === 5, 'hand 2: all five dealt in')
  const cards = await Promise.all([A, B, C, D, E].map((u) => cardsOf(T, u)))
  check(cards.every((c) => c?.handId === t.handId && c.cards.length === 2), 'five players, five private pairs')
  const all = cards.flatMap((c) => c!.cards)
  check(new Set(all).size === 10, 'ten different hole cards')
  const pub = JSON.stringify(t)
  check(!all.some((c) => pub.includes(`"${c}"`)), 'none of them public')
}

// ---- 4. Security rules, at a full live table ------------------------------------------

console.log('tables: rules')
{
  const env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  })
  const t = await table(T)
  const cal = env.authenticatedContext(C).firestore()
  const rule = async (p: Promise<unknown>, what: string) => { try { await p; check(true, what) } catch { check(false, what) } }
  await rule(assertSucceeds(getDoc(doc(cal, `tables/${T}`))), 'a player reads the table')
  await rule(assertSucceeds(getDoc(doc(cal, `tables/${T}/private/${C}`))), 'and their own cards')
  for (const other of [A, D]) await rule(assertFails(getDoc(doc(cal, `tables/${T}/private/${other}`))), `not ${other}'s cards`)
  await rule(assertFails(getDoc(doc(cal, `hands_private/${t.handId}`))), 'not the hand record and its deck')
  await rule(assertFails(getDoc(doc(cal, 'codes/ABCDEF'))), 'not the private tables\' codes')
  await rule(assertFails(setDoc(doc(cal, `tables/${T}`), { seats: [] })), 'cannot write the table')
  await rule(assertFails(setDoc(doc(cal, `tables/${T}/private/${C}`), { cards: ['As', 'Ah'] })), 'cannot write their own cards')
  await rule(assertSucceeds(getDoc(doc(cal, `player_stats/${C}`))), 'reads their own counters')
  await rule(assertFails(getDoc(doc(cal, `player_stats/${A}`))), "not another player's")
  await rule(assertFails(getDoc(doc(cal, `presence/${C}`))), 'not even their own check-in (the server reads it)')
  await rule(assertFails(setDoc(doc(cal, `presence/${C}`), { tableId: T, at: Date.now() })), 'cannot write a check-in')
  await rule(assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), `tables/${T}`))), 'signed out: no table')
  await env.cleanup()
}

// ---- 5. A disconnect during an all-in, five-handed ------------------------------------

console.log('tables: disconnects')
let gone = ''
{
  let t = await table(T)
  const shover = toActUid(t)
  clock += 1000
  const r = await actAt(db, shover, T, intent(t.hand!, 'raise', t.hand!.legal!.max!), clock)
  check(!r.error, `${shover} goes all in`)
  t = await table(T)
  gone = toActUid(t)
  check((await dueTables(db, t.dueAt!)).includes(T), "the turn is on the sweep's list once due")
  const early = await tickAt(db, T, t.dueAt! - 5000)
  check(!early.error && (await table(T)).hand!.version === t.hand!.version, `${gone} faces it and disconnects; a tick before the deadline does nothing`)
  clock = t.dueAt!
  await Promise.allSettled([1, 2, 3].map(() => tickAt(db, T, clock)))
  const autos = (await record(t.handId!)).moves.filter((m) => m.auto)
  check(autos.length === 1 && autos[0].action === 'fold', `three ticks at once: one timeout, a fold (${autos.map((m) => m.action)})`)
  t = await playOut(T, () => 'fold')
  check(!!t.hand!.result && atTable(t) === 10000, 'everyone else folds; the shove takes the blinds; 10,000 at the table')
  check(t.seats.find((s) => s?.uid === gone)!.timeouts === 1, `${gone} has timed out once`)
}
{
  // Times out again in the next hand: taken off the table, which plays on.
  await nextHand(T)
  const t = await playOut(T, (t) => (toActUid(t) === gone ? null : passive(t.hand!)))
  const g = await account(gone)
  check(!t.closed && t.seated === 4 && !t.seats.some((s) => s?.uid === gone), 'timed out twice: taken off; the table plays on with four')
  check(Object.keys(g.escrow).length === 0 && atTable(t) + g.wallet === 10000, `${gone}'s ${g.wallet} went back to the wallet; nothing lost`)
  // short of 2,000 with this window's top-up used: they sit with all of it
  const short = await quickSeat(db, gone, rid(), clock)
  const sat = short.tableId && !short.error ? (await table(short.tableId)).seats.find((s) => s?.uid === gone)?.stack : undefined
  check(g.wallet ? sat === Math.min(g.wallet, 2000) : short.error === 'insufficient',
    `back with ${g.wallet}: ${g.wallet ? `sits with ${Math.min(g.wallet, 2000)}` : 'no seat'} (${short.error ?? `seated with ${sat}`})`)
  if (!short.error) await leaveAt(db, gone, short.tableId!, rid(), clock)
}
{
  // Exactly: 1,400 in the wallet, this window's top-up used. Quick play at
  // the 2,000 stake seats them with 1,400; the 10,000 stake still refuses.
  const P = 'pip'
  await perform(db, P, { kind: 'wallet' }, clock)
  await perform(db, P, { kind: 'correction', amount: 600, ref: 'test-pip' }, clock)
  const big = await quickSeat(db, P, rid(), clock, undefined, undefined, undefined, stakeOf('s10k')!)
  check(big.error === 'insufficient' && big.buyIn === 10_000, `1,400 at the 10,000 stake: refused (${big.error})`)
  const r = await quickSeat(db, P, rid(), clock)
  const seat = (await table(r.tableId!)).seats.find((s) => s?.uid === P)
  const pa = await account(P)
  check(!r.error && seat?.stack === 1400 && pa.wallet === 0 && pa.escrow[r.tableId!] === 1400,
    `1,400 at the 2,000 stake: seated with 1,400, wallet 0 (${r.error ?? 'ok'}, stack ${seat?.stack})`)
  await leaveAt(db, P, r.tableId!, rid(), clock)
}

// ---- 6. The pool fills the fullest table ---------------------------------------------

console.log('tables: the pool')
{
  const rg = await quickSeat(db, G, rid(), clock)
  const t = await table(T)
  check(rg.tableId === T && t.seated === 5, `a newcomer joins the four, not ${F} waiting alone`)
}

// ---- 7. Leaving, one by one, until the table breaks up -------------------------------

console.log('tables: leaving')
{
  let t = await table(T)
  if (!t.hand || t.hand.result) t = await nextHand(T)
  const order = t.seats.flatMap((s) => (s ? [s.uid] : []))
  for (const [k, uid] of order.entries()) {
    if (k === order.length - 1) break
    clock += 1000
    const l = await leaveAt(db, uid, T, rid(), clock)
    if (l.error) check(false, `${uid} could not leave: ${l.error}`)
    t = await playOut(T, (t) => passive(t.hand!))
    if (!t.closed && (!t.hand || t.hand.result) && t.seated >= 2) t = await nextHand(T)
  }
  t = await table(T)
  check(t.closed && t.seated === 0, 'down to one player, the table closes and they are cashed out too')
  const players = [...new Set([A, B, C, D, E, G, gone])]
  const accts = await Promise.all(players.map(account))
  check(accts.every((a) => !(T in a.escrow)), 'nobody has chips left at the table')
  const held = accts.reduce((s, a) => s + a.wallet + Object.values(a.escrow).reduce((x, y) => x + y, 0), 0)
  check(held === players.length * 2000, `the ${players.length} players who sat there hold the ${players.length * 2000} they brought, between them (${held})`)
}

// ---- 8. The one waiting alone leaves ---------------------------------------------------

{
  const tf = (await account(F)) && (await db.collection(TABLES).where('seated', '==', 1).get()).docs.map((d) => d.data() as TableDoc).find((x) => x.seats.some((s) => s?.uid === F))
  const l = tf ? await leaveAt(db, F, tf.id, rid(), clock) : { error: 'no-table' }
  check(!l.error && (await account(F)).wallet === 2000, `${F}, who never played, leaves with the 2,000 untouched`)
}

// ---- 9. Private tables -------------------------------------------------------------------

console.log('tables: private')
{
  const [H, I, J] = ['hal', 'ivy', 'jo']
  const made = await createPrivate(db, H, rid(), clock, 'crimson')
  const P = made.tableId!
  check(!!P && validCode(made.code), `a private table and its code (${made.code})`)
  let t = await table(P)
  check(t.kind === 'private' && !t.open && t.seated === 1 && !t.hand, 'not in the quick-play pool; waiting for friends')
  check((await account(H)).escrow[P] === 2000, 'real chips: the 2,000 buy-in came out of the wallet')
  const again = await createPrivate(db, H, rid(), clock)
  check(again.tableId === P && !!again.reconnected, 'starting another while seated sends them back to this one')
  const q = await quickSeat(db, J, rid(), clock)
  check(!!q.tableId && q.tableId !== P, 'quick play never seats a stranger at a private table')
  await leaveAt(db, J, q.tableId!, rid(), clock)
  check((await joinPrivate(db, I, 'ZZZZZZ', rid(), clock)).error === 'no-table', 'a code nobody made finds nothing')
  check((await joinPrivate(db, I, 'O0I1L!', rid(), clock)).error === 'no-table', 'a code that cannot exist finds nothing')
  const j = await joinPrivate(db, I, ` ${made.code!.toLowerCase()} `, rid(), clock, 'chartreuse')
  t = await table(P)
  check(t.seats.find((s) => s?.uid === H)?.colour === 'crimson' && t.seats.find((s) => s?.uid === I)?.colour === 'teal',
    'each seat keeps the colour its player chose; a colour that is not offered is teal')
  check(j.tableId === P && !!t.hand && inHand(t) === 2, 'the code, in any case, seats a friend; a hand is dealt')
  t = await playOut(P, (t) => passive(t.hand!))
  check(!!t.hand!.result && atTable(t) === 4000, 'a hand between friends settles like any other')
  clock += 1000
  await leaveAt(db, I, P, rid(), clock)
  t = await table(P)
  check(!t.closed && t.seated === 1 && !t.seats.some((s) => s?.uid === I), 'a friend leaves: the table waits with its code for others')
  await leaveAt(db, H, P, rid(), clock)
  t = await table(P)
  check(t.closed && t.seated === 0, 'the last one leaves: the table closes')
  check((await joinPrivate(db, I, made.code!, rid(), clock)).error === 'no-table', 'and its code no longer opens anything')
  // The figure a seat is drawn as: owned, chosen, and wearable from where they play.
  const [K, L] = ['kit', 'lou']
  for (const uid of [K, L]) {
    await perform(db, uid, { kind: 'wallet' }, clock)
    await db.collection(ACCOUNTS).doc(uid).update({ owned: { card_shark: { source: 'steam', at: clock, catalog: 1, ref: 'steam:test' } }, figure: 'card_shark' })
  }
  const k = await createPrivate(db, K, rid(), clock, 'gold', 'steam')
  await joinPrivate(db, L, k.code!, rid(), clock, 'gold', 'ios')
  t = await table(k.tableId!)
  check(t.seats.find((s) => s?.uid === K)?.figure === 'card_shark' && t.seats.find((s) => s?.uid === L)?.figure === 'stranger',
    'a Steam figure is worn from Steam; off Steam the same player sits as the Stranger')
  for (const uid of [L, K]) await leaveAt(db, uid, k.tableId!, rid(), clock)
  const h = await account(H), i = await account(I)
  check(h.wallet + i.wallet === 4000 && !(P in h.escrow) && !(P in i.escrow), `both cashed out, 4,000 between them (${h.wallet} + ${i.wallet})`)
}

// ---- 10. Gone quiet: taken off, at any table ------------------------------------------

console.log('tables: away')
{
  const [M, N, O] = ['max', 'ned', 'ola']
  const W = (await quickSeat(db, M, rid(), clock)).tableId!
  await quickSeat(db, N, rid(), clock)
  await quickSeat(db, O, rid(), clock)
  let t = await table(W)
  check(t.seated === 3 && inHand(t) === 2, 'three at a fresh table, two in the hand')
  t = await playOut(W, (t) => passive(t.hand!))
  // Between hands, ned's screen goes quiet (a check-in about another table
  // says nothing); the others keep checking in.
  clock += ABSENT_MS + 1
  await hereAt(db, N, 'elsewhere', clock)
  await here(W, [N])
  check((await dueTables(db, clock)).includes(W), 'the table is due once he has been gone 90 seconds')
  await tickAt(db, W, clock)
  t = await table(W)
  const n = await account(N)
  check(!t.closed && !t.seats.some((s) => s?.uid === N) && !(W in n.escrow), `${N}, gone 90 seconds, is taken off and cashed out (${n.wallet})`)
  check(!!t.hand && !t.hand.result && inHand(t) === 2, 'the other two play on: a hand is dealt to them')
  // Then ola goes quiet in the middle of a hand: her turns are played for her,
  // and max, left alone, is cashed out as the table closes.
  clock += ABSENT_MS + 1
  await here(W, [O])
  await tickAt(db, W, clock)
  t = await playOut(W, (t) => (toActUid(t) === O ? null : passive(t.hand!)), [O])
  const all = await Promise.all([M, N, O].map(account))
  check(t.closed && t.seated === 0, `${O} gone mid-hand: the hand ends, and ${M}, alone, is cashed out as the table closes`)
  check(all.every((a) => !(W in a.escrow)) && all.reduce((x, a) => x + a.wallet, 0) === 6000, `the three hold their 6,000 between them (${all.map((a) => a.wallet).join(' + ')})`)
}
{
  // Alone at a private table, waiting for friends who never come.
  const [Q, R, S] = ['quin', 'rae', 'sam']
  const q = await createPrivate(db, Q, rid(), clock)
  check((await table(q.tableId!)).dueAt === clock + ABSENT_MS, 'one player waiting at a private table: due when they would count as gone')
  const r = await createPrivate(db, R, rid(), clock)
  clock += 60_000
  const pinged = clock
  await hereAt(db, R, r.tableId!, clock)
  clock += ABSENT_MS - 60_000
  const due = await dueTables(db, clock)
  check(due.includes(q.tableId!) && due.includes(r.tableId!), "both on the sweep's list 90 seconds on")
  await Promise.all([tickAt(db, q.tableId!, clock), tickAt(db, r.tableId!, clock)])
  const tq = await table(q.tableId!), tr = await table(r.tableId!)
  check(tq.closed && tq.seated === 0 && (await account(Q)).wallet === 2000, `${Q}, gone, is cashed out and the empty table closes`)
  check((await joinPrivate(db, S, q.code!, rid(), clock)).error === 'no-table', 'and its code opens nothing')
  check(!tr.closed && tr.seated === 1 && tr.dueAt === pinged + ABSENT_MS, `${R}, whose screen checked in, keeps the table; due 90 seconds after the check-in`)
  await leaveAt(db, R, r.tableId!, rid(), clock)
}
{
  // Two players with the app open who never act, heads up: each times out on
  // alternate hands, which used to reset the other's count, forever.
  const [U, V] = ['uma', 'vic']
  const X = (await quickSeat(db, U, rid(), clock)).tableId!
  await quickSeat(db, V, rid(), clock)
  let t = await table(X)
  let hands = 0
  for (; hands < 6 && !t.closed; hands++) {
    t = await playOut(X, () => null)
    if (!t.closed) t = await nextHand(X)
  }
  const both = await Promise.all([U, V].map(account))
  check(t.closed && hands <= 3, `heads up, neither ever acting: the table closes after ${hands} hands`)
  check(both.every((a) => !(X in a.escrow)) && both[0].wallet + both[1].wallet === 4000, `both cashed out, 4,000 between them (${both.map((a) => a.wallet).join(' + ')})`)
}

{
  // The same player taken off at the same hand and chair at two tables in
  // turn: each cash-out is its own ledger entry. (They once shared an id, and
  // the second table could never move again: every request failed.)
  const [Y, Z] = ['yan', 'zed']
  for (const uid of [Y, Z]) await perform(db, uid, { kind: 'grant', amount: 10_000, ref: `test-${uid}` }, clock)
  for (const k of [1, 2]) {
    const p = await createPrivate(db, Y, rid(), clock)
    await joinPrivate(db, Z, p.code!, rid(), clock)
    await playOut(p.tableId!, (t) => passive(t.hand!))
    clock += ABSENT_MS + 1
    await here(p.tableId!, [Z])
    const r = await tickAt(db, p.tableId!, clock).catch((e) => ({ error: String(e).slice(0, 80) }))
    const t = await table(p.tableId!)
    check(!r.error && !t.seats.some((s) => s?.uid === Z) && !(p.tableId! in (await account(Z)).escrow),
      `table ${k}: ${Z}, gone, is cashed out after hand ${t.handNo} from the second chair (${r.error ?? 'ok'})`)
    await leaveAt(db, Y, p.tableId!, rid(), clock)
  }
}

// ---- 10b. Stakes, fixed blinds, busting and buying back in ------------------------------

console.log('tables: stakes and rebuys')
{
  /** One hand played as a shove and a call: the first to act goes all in, everyone calls. */
  async function shoveHand(tid: string) {
    for (let guard = 0; guard < 40; guard++) {
      const t = await table(tid)
      if (!t.hand || t.hand.result || t.closed) return t
      clock += 1000
      await here(tid)
      const h = t.hand
      const shoved = h.seats.some((x) => x && !x.folded && x.stack === 0)
      const legal = h.legal!.actions
      const a: Action = !shoved && legal.includes('raise') ? 'raise' : !shoved && legal.includes('bet') ? 'bet' : legal.includes('call') ? 'call' : 'check'
      const r = await actAt(db, toActUid(t), tid, intent(h, a, a === 'raise' || a === 'bet' ? h.legal!.max! : undefined), clock)
      if (r.error) { check(false, `a ${a} was refused: ${r.error}`); return t }
    }
    return table(tid)
  }
  /** Shove and call until someone is out of chips (a split or a double-up deals again). */
  async function untilBust(tid: string) {
    let t = await table(tid)
    for (let k = 0; k < 30; k++) {
      if (!t.hand || t.hand.result) t = await nextHand(tid)
      t = await shoveHand(tid)
      if (t.seats.some((x) => x && x.stack === 0)) return t
    }
    return t
  }
  const s10k = stakeOf('s10k')!, s50k = stakeOf('s50k')!
  const [M, N, O] = ['umi', 'vik', 'wyn']
  for (const uid of [M, N]) await perform(db, uid, { kind: 'grant', amount: 28_000, ref: `test-${uid}` }, clock)
  const [rm, rn] = await Promise.all([
    quickSeat(db, M, rid(), clock, 'gold', 'web', 'Max', s10k),
    quickSeat(db, N, rid(), clock, 'violet', 'web', 'Ned', s10k),
  ])
  const S = rm.tableId!
  let t = await table(S)
  check(!!S && rn.tableId === S && t.stake === 's10k' && t.buyIn === 10_000 && t.smallBlind === 50 && t.bigBlind === 100,
    `two at the 10,000 stake sit together: buy-in ${t.buyIn}, blinds ${t.smallBlind}/${t.bigBlind}`)
  check((await account(M)).escrow[S] === 10_000 && (await account(M)).wallet === 20_000, 'the stake\'s buy-in came out of the wallet')
  const ro = await quickSeat(db, O, rid(), clock)
  check(!!ro.tableId && ro.tableId !== S && (await table(ro.tableId!)).stake === 's2k', 'quick play at the 2,000 stake never seats anyone at a 10,000 table')
  await leaveAt(db, O, ro.tableId!, rid(), clock)
  const poor = await quickSeat(db, O, rid(), clock, 'teal', 'web', 'Oli', s50k)
  check(poor.error === 'insufficient' && poor.buyIn === 50_000, `short of the 50,000 stake: refused, and told its buy-in (${poor.error}, ${poor.buyIn})`)

  // The blinds never move: ten hands at one table, every one 50/100.
  const blinds = new Set<string>()
  for (let k = 0; k < 10; k++) {
    if (k) t = await nextHand(S)
    t = await playOut(S, (x) => passive(x.hand!))
    const rec = await record(t.handId!)
    blinds.add(`${t.smallBlind}/${t.bigBlind} ${rec.smallBlind}/${rec.bigBlind} ${t.hand!.smallBlind}/${t.hand!.bigBlind}`)
  }
  check(t.handNo === 10 && blinds.size === 1 && [...blinds][0] === '50/100 50/100 50/100',
    `ten hands, the blinds never climb (${[...blinds].join('; ')})`)

  // The beta testers' figure (beta.ts): never with testing off and no cutoff;
  // before a cutoff, every settled hand grants it to everyone dealt in.
  check(!(await account(M)).owned?.beta_tester && !(await account(N)).owned?.beta_tester, 'testing off, no cutoff: ten hands grant nobody the Diver')
  process.env.BETA_UNTIL = new Date(clock + 86_400_000).toISOString()
  t = await nextHand(S)
  t = await playOut(S, (x) => passive(x.hand!))
  delete process.env.BETA_UNTIL
  const [bm, bn] = await Promise.all([account(M), account(N)])
  check(bm.owned?.beta_tester?.ref === `hand:${t.handId}` && bn.owned?.beta_tester?.source === 'beta' && bm.escrow[S] + bn.escrow[S] === 20_000,
    'before the cutoff, the hand that settles grants the Diver to both players dealt in, and no chips move for it')

  // Busted: the seat is held, no hand is dealt, and they buy back in.
  t = await untilBust(S)
  let loser = t.seats.find((x) => x && x.stack === 0)
  check(!!loser && loser.bustedAt === clock && !t.closed && t.seated === 2, `${loser?.uid} busts: the seat is held, the table stays open`)
  const L1 = loser!.uid, W1 = t.seats.find((x) => x && x !== loser)!.uid
  check((await account(L1)).escrow[S] === 0, 'their escrow there is 0, still seated')
  check(t.dueAt === loser!.bustedAt! + REBUY_MS, `the table is next due when the rebuy time runs out (${t.dueAt! - clock} ms)`)
  const bustHand = t.handNo
  t = await nextHand(S)
  check(!t.closed && t.handNo === bustHand && t.seats.some((x) => x?.uid === L1) && !!t.hand!.result, 'after the pause, heads up with one busted: no new hand, the seat still held')
  check((await rebuyAt(db, W1, S, rid(), clock)).error === 'not-busted', 'the winner cannot rebuy onto a stack in play')
  check((await rebuyAt(db, 'nobody', S, rid(), clock)).error === 'not-seated', 'someone not at the table cannot rebuy')
  const before = (await account(L1)).wallet
  const rb = await rebuyAt(db, L1, S, rid(), clock)
  t = await table(S)
  loser = t.seats.find((x) => x?.uid === L1)!
  const la = await account(L1)
  check(!rb.error && loser.stack === 10_000 && loser.bustedAt === undefined && la.escrow[S] === 10_000 && la.wallet === before - 10_000,
    `${L1} buys back in for 10,000 from the wallet (${rb.error ?? 'ok'}; wallet ${before} -> ${la.wallet})`)
  check(!!t.hand && !t.hand.result && inHand(t) === 2, 'and a hand is dealt to both at once')
  check((await entriesOf(L1)).filter((e) => e.kind === 'rebuy').length === 1, 'one rebuy entry in the ledger')

  // Busted again and nobody buys back in: cashed out when the time runs out; heads up, the table closes.
  t = await untilBust(S)
  loser = t.seats.find((x) => x && x.stack === 0)!
  const bust = loser.bustedAt!
  clock = bust + REBUY_MS - 1000
  await here(S)
  await tickAt(db, S, clock)
  t = await table(S)
  check(!t.closed && t.seats.some((x) => x?.uid === loser!.uid), 'a second before the time runs out, the seat is still held')
  clock = bust + REBUY_MS + 1
  await here(S)
  await tickAt(db, S, clock)
  t = await table(S)
  const [am, an] = await Promise.all([account(M), account(N)])
  check(t.closed && t.seated === 0 && !(S in am.escrow) && !(S in an.escrow), 'the time runs out: the busted seat is cashed out, and heads up the table closes')
  check(am.wallet + an.wallet === 2 * 30_000, `the two hold the 60,000 they brought between them (${am.wallet} + ${an.wallet})`)

  // A private table at a stake: friends pay its buy-in, whatever the default.
  await perform(db, O, { kind: 'grant', amount: 60_000, ref: `test-${O}` }, clock)
  const p = await createPrivate(db, O, rid(), clock, 'ivory', 'web', 'Oli', s50k)
  t = await table(p.tableId!)
  check(!p.error && t.kind === 'private' && t.stake === 's50k' && t.buyIn === 50_000 && t.bigBlind === 500, `a private table at the 50,000 stake (${p.error ?? t.code})`)
  const friend = await joinPrivate(db, M, p.code!, rid(), clock)
  check(friend.error === (am.wallet >= 50_000 ? undefined : 'insufficient') && friend.buyIn === (friend.error ? 50_000 : undefined),
    `a friend short of 50,000 is refused and told the table's buy-in (${friend.error ?? 'seated'}, ${friend.buyIn})`)
  if (!friend.error) await leaveAt(db, M, p.tableId!, rid(), clock)
  await leaveAt(db, O, p.tableId!, rid(), clock)
}

// ---- 11. End to end through the functions emulator ------------------------------------

console.log('tables: functions')
{
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099'
  const signUp = () => fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }),
  }).then((r) => r.json() as Promise<{ idToken: string; localId: string }>)
  const call = async (fn: string, token: string, data: unknown) => {
    const r = await fetch(`http://127.0.0.1:5001/${PROJECT}/us-central1/${fn}`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ data }),
    })
    return { status: r.status, body: (await r.json()) as { result?: any; error?: { status: string } } }
  }
  const u1 = await signUp(), u2 = await signUp()
  const s1 = await call('quickSeat', u1.idToken, { requestId: 'e2e-1' })
  const s2 = await call('quickSeat', u2.idToken, { requestId: 'e2e-2' })
  const tid = s1.body.result?.tableId
  check(!!tid && s2.body.result?.tableId === tid, 'two signed-in players: quickSeat seats them together')
  const t = await table(tid)
  const h = t.hand!
  const mover = toActUid(t) === u1.localId ? u1 : u2, other = mover === u1 ? u2 : u1
  const wrong = await call('act', other.idToken, { tableId: tid, ...intent(h, 'call') })
  check(wrong.body.result?.error === 'not-your-turn', 'act out of turn: refused')
  const junk = await call('act', mover.idToken, { tableId: tid, ...intent(h, 'call'), action: 'shove' })
  check(junk.status === 400, `an action that does not exist: HTTP ${junk.status}`)
  const ok = await call('act', mover.idToken, { tableId: tid, ...intent(h, 'call') })
  check(!ok.body.result?.error && (await table(tid)).hand!.version === h.version + 1, 'act in turn: played')
  const hi = await call('tick', other.idToken, { tableId: tid, here: true })
  const seen = (await db.collection(PRESENCE).doc(other.localId).get()).data()
  check(!hi.body.result?.error && seen?.tableId === tid, 'tick with here: the check-in is written')
  const left = await call('leave', mover.idToken, { tableId: tid, requestId: 'e2e-leave' })
  check(!left.body.result?.error, 'leave: accepted')
  const notBusted = await call('rebuy', other.idToken, { tableId: tid, requestId: 'e2e-rebuy' })
  check(['not-busted', 'not-seated'].includes(notBusted.body.result?.error), `rebuy with chips in front of you: refused (${notBusted.body.result?.error})`)
  const bogus = await call('quickSeat', u1.idToken, { requestId: 'e2e-3', stake: 's1m' })
  check(bogus.status === 400, `a stake that does not exist: HTTP ${bogus.status}`)
  const closed = await call('buyChips', u1.idToken, { pack: 'pack_10k', requestId: 'e2e-pack' })
  check(closed.body.result?.error === 'store-closed', `buying chips with testing off: the store is closed (${closed.body.result?.error})`)
  const noPack = await call('buyChips', u1.idToken, { pack: 'pack_free', requestId: 'e2e-pack2' })
  check(noPack.status === 400, `a pack that is not sold: HTTP ${noPack.status}`)
  const w = await call('wallet', u1.idToken, {})
  check(w.body.result?.chipStore === 'closed', `the wallet says the chip store is closed (${w.body.result?.chipStore})`)
}

// ---- 12. The book reconciles ---------------------------------------------------------

console.log('tables: reconcile')
{
  const accounts = (await db.collection(ACCOUNTS).get()).docs.map((d) => d.data() as Account)
  const log = (await db.collection(LEDGER).get()).docs.map((d) => d.data() as Entry)
  const problems = reconcile(accounts, log)
  check(problems.length === 0, `${accounts.length} accounts, ${log.length} entries: ${problems.length ? problems.join('; ') : 'clean'}`)
}

if (failures) {
  console.error(`table checks FAILED (${failures})`)
  process.exit(1)
}
console.log('table checks passed')
process.exit(0)
