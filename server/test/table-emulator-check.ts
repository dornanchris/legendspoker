/**
 * Part of `npm run check:emu` (server/): online tables against real
 * Firestore transactions in the emulators. The service functions take the
 * clock as an argument, so turns can run out without waiting 30 seconds;
 * the last section calls the deployed-shape functions over HTTP with real
 * time and emulator sign-ins.
 *
 * Phase C's exit test, as far as a machine can run it: a modified client
 * cannot see cards, change balances or act out of turn; a disconnect during
 * an all-in, or racing requests, neither make nor destroy chips; a hand
 * settles once and pays the right player (check:online does that 10,000
 * times without Firebase).
 */
import { readFileSync } from 'node:fs'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { type Account, type Entry, reconcile } from '../src/ledger'
import type { Action, HandRecord, Intent, PublicHand } from '../src/hand'
import {
  type PrivateCards, type TableDoc, BETWEEN_HANDS_MS, HANDS, STATS, TABLES,
  actAt, dueTables, leaveAt, quickSeat, tickAt,
} from '../src/tables'
import { ACCOUNTS, LEDGER } from '../src/wallet'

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
const stacks = (t: TableDoc) => t.seats.reduce((a, s) => a + (s?.stack ?? 0), 0)

/** Play the current hand out: `who` decides each turn, or null to let the
 *  turn time out (a tick at the deadline). */
async function playOut(tid: string, decide: (t: TableDoc) => Action | null) {
  for (let guard = 0; guard < 60; guard++) {
    const t = await table(tid)
    if (!t.hand || t.hand.result || t.closed) return t
    clock += 1000
    const a = decide(t)
    if (a === null) {
      clock = t.dueAt!
      await tickAt(db, tid, clock)
    } else {
      const r = await actAt(db, toActUid(t), tid, intent(t.hand, a), clock)
      if (r.error) { check(false, `a legal ${a} was refused: ${r.error}`); return t }
    }
  }
  return table(tid)
}

// ---- 1. Matchmaking, private cards, reconnecting -----------------------------

console.log('tables: seating')
const A = 'ana', B = 'ben'
const ra = await quickSeat(db, A, rid(), clock)
const T = ra.tableId!
{
  const t = await table(T)
  check(t.seats.filter(Boolean).length === 1 && !t.hand && t.open, 'the first player waits alone at an open table')
}
const rb = await quickSeat(db, B, rid(), clock)
check(rb.tableId === T, 'the second player is seated at the waiting table')
{
  const t = await table(T)
  check(!!t.hand && t.hand.toAct !== null && !t.open, 'the hand is dealt; the table takes nobody else')
  const ca = await cardsOf(T, A), cb = await cardsOf(T, B)
  check(ca?.cards.length === 2 && cb?.cards.length === 2, 'each player has two private cards')
  const pub = JSON.stringify(t)
  check(![...ca!.cards, ...cb!.cards].some((c) => pub.includes(`"${c}"`)), 'no hole card in the public table')
  check(JSON.stringify(t.hand).indexOf('deck') < 0, 'no deck in the public table')
  const again = await quickSeat(db, A, rid(), clock)
  check(again.tableId === T && !!again.reconnected, 'asking again sends the player back to the same table')
  check((await entriesOf(A)).filter((e) => e.kind === 'buyin').length === 1, 'reconnecting buys in nothing more')
  const acc = await account(A)
  check(acc.wallet === 0 && acc.escrow[T] === 2000, 'the buy-in moved 2,000 from the wallet to the table')
}
const [rc, rd] = await Promise.all([quickSeat(db, 'cal', rid(), clock), quickSeat(db, 'dee', rid(), clock)])
check(!!rc.tableId && rc.tableId === rd.tableId, 'two players asking at the same moment share one table')
const TC = rc.tableId!

// ---- 2. A modified client ------------------------------------------------------

console.log('tables: cheats')
{
  const t = await table(T)
  const h = t.hand!
  const mover = toActUid(t), other = mover === A ? B : A
  const tries: [string, Promise<{ error?: string }>, string][] = [
    ['acting out of turn', actAt(db, other, T, intent(h, 'call'), clock), 'not-your-turn'],
    ['a version not yet seen', actAt(db, mover, T, { ...intent(h, 'call'), expectedVersion: h.version + 1 }, clock), 'stale'],
    ['another hand', actAt(db, mover, T, { ...intent(h, 'call'), handId: 'nope' }, clock), 'wrong-hand'],
    ['a raise past the stack', actAt(db, mover, T, intent(h, 'raise', h.legal!.max! + 1), clock), 'bad-amount'],
    ['a player not at the table', actAt(db, 'cal', T, intent(h, 'call'), clock), 'not-your-turn'],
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

// ---- 3. A hand to the end ----------------------------------------------------------

console.log('tables: a whole hand')
{
  const t = await playOut(T, (t) => passive(t.hand!))
  const h = t.hand!
  check(!!h.result, `the hand ended (${h.result?.shown.length ? 'showdown' : 'uncalled'})`)
  check(stacks(t) === 4000, `chips at the table still 4,000 (${t.seats.map((s) => s?.stack).join(' + ')})`)
  const settles = (await db.collection(LEDGER).where('ref', '==', h.handId).get()).docs.map((d) => d.data() as Entry)
  check(settles.every((e) => e.kind === 'settle') && settles.length === h.result!.net.filter((x) => x !== 0).length, `settled once: ${settles.length} ledger entries`)
  for (const s of t.seats) if (s) check((await account(s.uid)).escrow[T] === s.stack, `${s.uid}'s escrow is their stack (${s.stack})`)
  const shown = new Set(h.result!.shown.flatMap((x) => x.cards))
  const pub = JSON.stringify(t)
  for (const uid of [A, B]) for (const c of (await cardsOf(T, uid))!.cards) {
    if (!shown.has(c) && pub.includes(`"${c}"`)) check(false, `${uid}'s unshown ${c} is public`)
  }
  const st = (await db.collection(STATS).doc(A).get()).data()
  check(st?.handsPlayed === 1 && typeof st.activeSeconds === 'number', `counters kept: ${JSON.stringify(st)}`)
}

// ---- 4. The pause between hands --------------------------------------------------------

console.log('tables: the next hand')
{
  const before = await table(T)
  await tickAt(db, T, clock + 1000)
  check((await table(T)).handNo === 1, 'no new deal during the pause')
  clock += BETWEEN_HANDS_MS + 1
  await tickAt(db, T, clock)
  const t = await table(T)
  check(t.handNo === 2 && t.button !== before.button && !t.hand!.result, 'after the pause: hand 2, the button moved')
  const c = await cardsOf(T, A)
  check(c?.handId === t.handId, 'new private cards for the new hand')
}

// ---- 5. A disconnect during an all-in -------------------------------------------------

console.log('tables: disconnects')
let gone = ''
{
  let t = await table(T)
  const shover = toActUid(t)
  gone = shover === A ? B : A
  clock += 1000
  const r = await actAt(db, shover, T, intent(t.hand!, 'raise', t.hand!.legal!.max!), clock)
  check(!r.error, `${shover} goes all in`)
  t = await table(T)
  check(toActUid(t) === gone, `${gone} faces it, and disconnects`)
  const early = await tickAt(db, T, t.dueAt! - 5000)
  check(!early.error && (await table(T)).hand!.version === t.hand!.version, 'a tick before the deadline does nothing')
  clock = t.dueAt!
  await Promise.allSettled([1, 2, 3].map(() => tickAt(db, T, clock)))
  const rec = await record(t.handId!)
  const autos = rec.moves.filter((m) => m.auto)
  check(autos.length === 1 && autos[0].action === 'fold', `three ticks at once: one timeout, a fold (${autos.map((m) => m.action)})`)
  t = await table(T)
  check(!!t.hand!.result && stacks(t) === 4000, 'the shove wins the pot; still 4,000 at the table')
  check(t.seats.find((s) => s?.uid === gone)!.timeouts === 1, `${gone} has timed out once`)
}
{
  // Times out again in the next hand: taken off the table, which closes.
  clock += BETWEEN_HANDS_MS + 1
  await tickAt(db, T, clock)
  const t = await playOut(T, (t) => (toActUid(t) === gone ? null : passive(t.hand!)))
  check(t.closed && t.seats.every((s) => !s), 'timed out twice: removed, the table closes, everyone is cashed out')
  const a = await account(A), b = await account(B)
  check(Object.keys(a.escrow).length === 0 && Object.keys(b.escrow).length === 0, 'nobody has chips left at the table')
  check(a.wallet + b.wallet === 4000, `the 4,000 went back to the wallets (${a.wallet} + ${b.wallet})`)
  // Short of a 2,000 buy-in, with this window's top-up already used (the
  // opening grant): no seat until the next window (ONLINE-PLAN.md flags it).
  const loser = a.wallet < b.wallet ? A : B
  const short = await quickSeat(db, loser, rid(), clock)
  check(short.error === 'insufficient', `${loser} with ${Math.min(a.wallet, b.wallet)} cannot buy in again this window (${short.error})`)
  const nextWindow = Date.UTC(2026, 10, 26, 0, 0, 1)
  const back = await quickSeat(db, loser, rid(), nextWindow)
  check(!!back.tableId && back.tableId !== T && (await account(loser)).escrow[back.tableId!] === 2000,
    'in the next window: topped up to 2,000 and seated at a new table')
  await leaveAt(db, loser, back.tableId!, rid(), nextWindow)
}

// ---- 6. Leaving in the middle of a hand ------------------------------------------------

console.log('tables: leaving')
{
  const re = await quickSeat(db, 'eve', rid(), clock)
  const rf = await quickSeat(db, 'fay', rid(), clock)
  const TE = re.tableId!
  check(rf.tableId === TE, 'a new pair is seated')
  clock += 1000
  const l = await leaveAt(db, 'eve', TE, rid(), clock)
  let t = await table(TE)
  check(!l.error && (t.closed || t.seats.find((s) => s?.uid === 'eve')?.leaving === true), 'eve leaves mid-hand: marked, not yet paid out')
  t = await playOut(TE, (t) => passive(t.hand!))
  const e = await account('eve'), f = await account('fay')
  check(t.closed && !('TE' in e.escrow) && Object.keys(e.escrow).length === 0 && Object.keys(f.escrow).length === 0,
    'once the hand settles, eve is cashed out and the table closes')
  check(e.wallet + f.wallet === 4000, `chips conserved (${e.wallet} + ${f.wallet})`)
}

// ---- 7. The sweep finds tables nobody is watching -------------------------------------

console.log('tables: sweep')
{
  const t = await table(TC)
  const due = await dueTables(db, t.dueAt!)
  check(due.includes(TC), "a live table whose turn is due is on the sweep's list")
  check(!(await dueTables(db, clock)).includes(T), 'a closed table is not')
}

// ---- 8. Security rules ------------------------------------------------------------------

console.log('tables: rules')
{
  const env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  })
  const t = await table(TC)
  const cal = env.authenticatedContext('cal').firestore()
  const rule = async (p: Promise<unknown>, what: string) => { try { await p; check(true, what) } catch { check(false, what) } }
  await rule(assertSucceeds(getDoc(doc(cal, `tables/${TC}`))), 'a player reads the table')
  await rule(assertSucceeds(getDoc(doc(cal, `tables/${TC}/private/cal`))), 'and their own cards')
  await rule(assertFails(getDoc(doc(cal, `tables/${TC}/private/dee`))), "not the opponent's cards")
  await rule(assertFails(getDoc(doc(cal, `hands_private/${t.handId}`))), 'not the hand record and its deck')
  await rule(assertFails(setDoc(doc(cal, `tables/${TC}`), { seats: [] })), 'cannot write the table')
  await rule(assertFails(setDoc(doc(cal, `tables/${TC}/private/cal`), { cards: ['As', 'Ah'] })), 'cannot write their own cards')
  await rule(assertSucceeds(getDoc(doc(cal, 'player_stats/cal'))), 'reads their own counters')
  await rule(assertFails(getDoc(doc(cal, `player_stats/${A}`))), "not another player's")
  await rule(assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), `tables/${TC}`))), 'signed out: no table')
  await env.cleanup()
}

// ---- 9. End to end through the functions emulator ------------------------------------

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
  const left = await call('leave', mover.idToken, { tableId: tid, requestId: 'e2e-leave' })
  check(!left.body.result?.error, 'leave: accepted')
}

// ---- 10. The book reconciles --------------------------------------------------------------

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
