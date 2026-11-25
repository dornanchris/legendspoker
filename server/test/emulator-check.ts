/**
 * `npm run check:emu` (in server/) — the ledger against REAL Firestore
 * transactions, in the local emulators (no Firebase account, no cost).
 * `firebase emulators:exec` starts auth, firestore and functions, runs this,
 * and stops them.
 *
 * 1. Races (the fraud spec's acceptance tests): concurrent buy-ins cannot
 *    overspend; one request id sent five times moves chips once; two devices
 *    claiming one reset window get one top-up; concurrent cash-outs pay once.
 * 2. End to end: an emulator sign-in calls the deployed-shape `wallet`
 *    function; no sign-in is refused.
 * 3. The book reconciles: every account in Firestore against the log.
 * 4. firestore.rules: clients read only their own and write nothing.
 */
import { readFileSync } from 'node:fs'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore'
import { type Account, type Entry, reconcile, windowOf } from '../src/ledger'
import { ACCOUNTS, LEDGER, perform } from '../src/wallet'

const PROJECT = 'demo-legendspoker'
let failures = 0
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${what}`)
  if (!ok) failures++
}

initializeApp({ projectId: PROJECT })
const db = getFirestore()
const H = 3600e3
const T0 = Date.UTC(2026, 10, 25, 9, 30)

/** Fire requests at once; a transaction Firestore gave up on counts as
 *  'aborted' (the client would retry). Nothing may be overspent either way. */
async function race(fns: (() => Promise<{ error?: string; replayed?: boolean }>)[]) {
  const settled = await Promise.allSettled(fns.map((f) => f()))
  return settled.map((s) => (s.status === 'rejected' ? 'aborted' : s.value.replayed ? 'replayed' : s.value.error ?? 'ok'))
}
const tally = (xs: string[]) => xs.reduce<Record<string, number>>((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {})
const account = async (uid: string) => (await db.collection(ACCOUNTS).doc(uid).get()).data() as Account
const entries = async (uid: string) =>
  (await db.collection(LEDGER).where('account', '==', uid).get()).docs.map((d) => d.data() as Entry)

// ---- 1. Races ---------------------------------------------------------------

console.log('races')
{
  await perform(db, 'ada', { kind: 'wallet' }, T0) // opens with 2,000
  const out = await race(Array.from({ length: 10 }, (_, i) => () =>
    perform(db, 'ada', { kind: 'buyin', table: `t${i}`, amount: 2000, requestId: `ada-b${i}` }, T0)))
  const a = await account('ada')
  check(out.filter((x) => x === 'ok').length === 1, `ten buy-ins of 2,000 with 2,000: one seated (${JSON.stringify(tally(out))})`)
  check(a.wallet === 0 && Object.values(a.escrow).reduce((n, v) => n + v, 0) === 2000, 'wallet 0, 2,000 at one table')

  const outs = await race(Array.from({ length: 5 }, (_, i) => () =>
    perform(db, 'ada', { kind: 'cashout', table: Object.keys(a.escrow)[0], requestId: `ada-c${i}` }, T0)))
  const b = await account('ada')
  check(outs.filter((x) => x === 'ok').length === 1 && b.wallet === 2000 && Object.keys(b.escrow).length === 0,
    `five cash-outs of one seat: paid once (${JSON.stringify(tally(outs))})`)
}
{
  await perform(db, 'bo', { kind: 'wallet' }, T0)
  const out = await race(Array.from({ length: 5 }, () => () =>
    perform(db, 'bo', { kind: 'buyin', table: 'tx', amount: 2000, requestId: 'same-id' }, T0)))
  const buys = (await entries('bo')).filter((e) => e.kind === 'buyin')
  check(buys.length === 1 && (await account('bo')).wallet === 0, `one request id sent five times: one buy-in (${JSON.stringify(tally(out))})`)
}
{
  await perform(db, 'cy', { kind: 'wallet' }, T0)
  await perform(db, 'cy', { kind: 'correction', amount: 2000, ref: 'test-empty' }, T0) // burn to 0
  const T1 = T0 + 3 * H // the 12Z window
  const out = await race(Array.from({ length: 10 }, () => () => perform(db, 'cy', { kind: 'wallet' }, T1)))
  if (!out.includes('ok')) await perform(db, 'cy', { kind: 'wallet' }, T1) // every racer aborted: retry once
  const tops = (await entries('cy')).filter((e) => e.kind === 'topup' && windowOf(e.at) === windowOf(T1))
  check(tops.length === 1 && (await account('cy')).wallet === 2000, `ten devices claim one window: one top-up (${JSON.stringify(tally(out))})`)
}

// ---- 2. End to end through the functions emulator ---------------------------

console.log('functions')
{
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099'
  const signUp = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }),
  }).then((r) => r.json() as Promise<{ idToken: string; localId: string }>)
  const call = (token?: string) => fetch(`http://127.0.0.1:5001/${PROJECT}/us-central1/wallet`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ data: {} }),
  })
  const first = (await (await call(signUp.idToken)).json()) as { result?: { wallet: number; toppedUp: number; nextTopUp: number } }
  check(first.result?.wallet === 2000 && first.result.toppedUp === 2000, `first call opens the account: ${JSON.stringify(first.result)}`)
  const again = (await (await call(signUp.idToken)).json()) as { result?: { wallet: number; toppedUp: number } }
  check(again.result?.wallet === 2000 && again.result.toppedUp === 0, 'second call: same 2,000, nothing new')
  check((await account(signUp.localId))?.wallet === 2000, 'the account is in Firestore under the signed-in uid')
  const anon = await call()
  check(anon.status === 401, `no sign-in is refused (HTTP ${anon.status})`)
}

// ---- 3. The book reconciles -------------------------------------------------

console.log('reconcile')
{
  const accounts = (await db.collection(ACCOUNTS).get()).docs.map((d) => d.data() as Account)
  const log = (await db.collection(LEDGER).get()).docs.map((d) => d.data() as Entry)
  const problems = reconcile(accounts, log)
  check(problems.length === 0, `${accounts.length} accounts, ${log.length} entries: ${problems.length ? problems.join('; ') : 'clean'}`)
}

// ---- 4. Security rules ------------------------------------------------------

console.log('rules')
{
  const env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  })
  await env.withSecurityRulesDisabled(async (ctx) => {
    const f = ctx.firestore()
    for (const uid of ['alice', 'bob']) {
      await setDoc(doc(f, `accounts/${uid}`), { uid, wallet: 2000, escrow: {}, debt: 0, topUpWindow: null, version: 1 })
      await setDoc(doc(f, `chip_transactions/opening:${uid}`), { id: `opening:${uid}`, account: uid, kind: 'opening', amount: 2000 })
    }
    await setDoc(doc(f, 'hands_private/h1'), { deck: ['Ah', 'Kd'] })
  })
  const alice = env.authenticatedContext('alice').firestore()
  const nobody = env.unauthenticatedContext().firestore()
  const rule = async (p: Promise<unknown>, what: string) => {
    try { await p; check(true, what) } catch { check(false, what) }
  }
  await rule(assertSucceeds(getDoc(doc(alice, 'accounts/alice'))), 'reads own account')
  await rule(assertFails(getDoc(doc(alice, 'accounts/bob'))), "cannot read another player's account")
  await rule(assertFails(setDoc(doc(alice, 'accounts/alice'), { wallet: 1e9 })), 'cannot write own account')
  await rule(assertFails(updateDoc(doc(alice, 'accounts/alice'), { wallet: 1e9 })), 'cannot update own wallet')
  await rule(assertSucceeds(getDocs(query(collection(alice, 'chip_transactions'), where('account', '==', 'alice')))), 'reads own ledger entries')
  await rule(assertFails(getDocs(collection(alice, 'chip_transactions'))), 'cannot list the whole ledger')
  await rule(assertFails(getDoc(doc(alice, 'chip_transactions/opening:bob'))), "cannot read another player's entry")
  await rule(assertFails(setDoc(doc(alice, 'chip_transactions/x'), { account: 'alice', amount: 1e9 })), 'cannot write a ledger entry')
  await rule(assertFails(getDoc(doc(alice, 'hands_private/h1'))), 'cannot read a deck')
  await rule(assertFails(getDoc(doc(nobody, 'accounts/alice'))), 'signed out: reads nothing')
  await env.cleanup()
  // The seeds are not real ledger entries: take them out, so the table
  // checks that run next reconcile a clean book.
  for (const path of ['accounts/alice', 'accounts/bob', 'chip_transactions/opening:alice', 'chip_transactions/opening:bob', 'hands_private/h1']) {
    await db.doc(path).delete()
  }
}

if (failures) {
  console.error(`check:emu FAILED (${failures})`)
  process.exit(1)
}
console.log('check:emu passed')
process.exit(0)
