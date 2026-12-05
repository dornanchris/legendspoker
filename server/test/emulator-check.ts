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
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore'
import { type Account, type Entry, reconcile, windowOf } from '../src/ledger'
import { ACCOUNTS, ALERTS, LEDGER, perform } from '../src/wallet'
import { type SteamOwnership, GRANTS, claimSteam } from '../src/store'
import { CATALOG_VERSION } from '../src/catalog'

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

// ---- 1b. The store ---------------------------------------------------------

console.log('store')
{
  // Ten buys of one figure at once, from an account that can afford it twice: charged once.
  await perform(db, 'shopper', { kind: 'wallet' }, T0)
  await perform(db, 'shopper', { kind: 'grant', amount: 500_000, ref: 'test-shopper' }, T0)
  const out = await race(Array.from({ length: 10 }, () => () => perform(db, 'shopper', { kind: 'purchase', item: 'money_bags' }, T0)))
  const a = await account('shopper')
  const bought = (await entries('shopper')).filter((e) => e.kind === 'purchase')
  check(a.wallet === 252_000 && bought.length === 1 && !!a.owned?.money_bags, `ten racing buys, one charge: ${JSON.stringify(tally(out))}, wallet ${a.wallet}`)
  check((await perform(db, 'shopper', { kind: 'purchase', item: 'money_bags' }, T0)).replayed === true, 'buying it again later is a replay, not a charge')
  // All five: one alert in the alerts collection, however the last buys race.
  await perform(db, 'shopper', { kind: 'grant', amount: 9_000_000, ref: 'test-shopper-2' }, T0)
  await race(['mr_money', 'dr_diamonds', 'gold_gentleman', 'the_miser', 'the_miser', 'gold_gentleman'].map((item) => () =>
    perform(db, 'shopper', { kind: 'purchase', item }, T0)))
  for (const item of ['mr_money', 'dr_diamonds', 'gold_gentleman', 'the_miser']) await perform(db, 'shopper', { kind: 'purchase', item }, T0)
  const done = await account('shopper')
  const alerts = (await db.collection(ALERTS).where('account', '==', 'shopper').get()).docs.map((d) => d.id)
  check(done.wallet === 252_000 + 9_000_000 - 9_000_000 && JSON.stringify(alerts) === '["fortune-complete:shopper"]',
    `all five, one alert: wallet ${done.wallet}, alerts ${JSON.stringify(alerts)}`)
  // A figure choice is written although no chips move.
  check(!(await perform(db, 'shopper', { kind: 'figure', figure: 'the_miser', platform: 'ios' }, T0)).error && (await account('shopper')).figure === 'the_miser',
    'choosing a figure is saved')

  // Steam: verified ownership grants the two Steam figures, once, to one account.
  const steam = (o: Partial<SteamOwnership> = {}) => async () => ({ steamId: '76561190000000001', ownerSteamId: '76561190000000001', owns: true, purchasedAt: T0, ...o })
  const ticket = 'ab'.repeat(16)
  check((await claimSteam(db, 'shopper', ticket, null, T0)).error === 'steam-not-configured', 'no Steam config: refused')
  check((await claimSteam(db, 'shopper', 'not hex', steam(), T0)).error === 'bad-request', 'a ticket that is not hex: refused')
  check((await claimSteam(db, 'shopper', ticket, async () => null, T0)).error === 'steam-invalid', 'a ticket Steam rejects: refused')
  check((await claimSteam(db, 'shopper', ticket, steam({ owns: false }), T0)).error === 'steam-not-owned', 'no copy of the game: nothing')
  check((await claimSteam(db, 'shopper', ticket, steam({ ownerSteamId: '76561190000000002' }), T0)).error === 'steam-borrowed', 'a family-shared copy: nothing')
  const got = await claimSteam(db, 'shopper', ticket, steam(), T0)
  check(JSON.stringify(got.granted) === '["card_shark","leprechaun"]', `the Card Shark and the Leprechaun, no Phantom until the window is set: ${JSON.stringify(got)}`)
  check(JSON.stringify((await claimSteam(db, 'shopper', ticket, steam(), T0)).granted) === '[]', 'claimed again: nothing new')
  const audit = (await db.collection(GRANTS).where('uid', '==', 'shopper').get()).docs.map((d) => d.id).sort()
  check(JSON.stringify(audit) === '["shopper:card_shark","shopper:leprechaun"]', 'each grant has its audit record')
  await perform(db, 'second', { kind: 'wallet' }, T0)
  check((await claimSteam(db, 'second', ticket, steam(), T0)).error === 'steam-claimed-elsewhere', 'the same Steam account on a second game account: refused')
  // On that second computer the player may switch to the linked account: a custom token for it.
  const mint = (u: string) => getAuth().createCustomToken(u)
  check((await claimSteam(db, 'shopper', ticket, steam(), T0, 'webapi', { switchTo: true, mint })).error === 'nothing-to-switch', 'already the linked account: nothing to switch to')
  const sw = await claimSteam(db, 'second', ticket, steam(), T0, 'webapi', { switchTo: true, mint })
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099'
  const signedIn = sw.token ? await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo-key`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: sw.token, returnSecureToken: true }),
  }).then((r) => r.json() as Promise<{ idToken?: string; error?: unknown }>) : {}
  // The reply carries no account id of its own: it is the signed-in token's subject.
  const who = signedIn.idToken ? JSON.parse(Buffer.from(signedIn.idToken.split('.')[1], 'base64url').toString()).sub : null
  check(who === 'shopper', `switching signs the second computer in as the linked account (${who ?? JSON.stringify(signedIn).slice(0, 200)})`)
  check((await account('second')).wallet === 2000, 'the account left behind is untouched')
  check((await perform(db, 'shopper', { kind: 'figure', figure: 'card_shark', platform: 'android' }, T0)).error === 'steam-only', 'a Steam figure is not chosen off Steam')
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
  const fn = async (name: string, data: unknown) => ((await (await fetch(`http://127.0.0.1:5001/${PROJECT}/us-central1/${name}`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${signUp.idToken}` }, body: JSON.stringify({ data }),
  })).json()) as { result?: any }).result
  const buy = await fn('buy', { item: 'money_bags' })
  check(buy?.error === 'insufficient' && buy.wallet === 2000, `buy with 2,000 chips: ${JSON.stringify(buy)}`)
  const pick = await fn('chooseFigure', { figure: 'card_shark', platform: 'steam' })
  check(pick?.error === 'not-owned' && pick.figure === 'stranger', `choosing an unowned figure: ${JSON.stringify(pick)}`)
  const claim = await fn('claimSteamItems', { ticket: 'ab'.repeat(16) })
  check(claim?.error === 'steam-not-configured', `Steam claims wait for the Steam app: ${JSON.stringify(claim)}`)
  const w = await fn('wallet', {})
  check(JSON.stringify(w?.owned) === '[]' && w?.figure === 'stranger' && w?.catalog === CATALOG_VERSION, `the wallet says what is owned and worn: ${JSON.stringify(w)}`)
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
  await rule(assertFails(getDoc(doc(alice, 'alerts/fortune-complete:alice'))), 'cannot read the alerts')
  await rule(assertFails(getDoc(doc(alice, 'grants/alice:card_shark'))), 'cannot read the grant records')
  await rule(assertFails(setDoc(doc(alice, 'grants/alice:card_shark'), { uid: 'alice' })), 'cannot grant itself a figure')
  await rule(assertFails(getDoc(doc(alice, 'steam_claims/1'))), 'cannot read Steam claims')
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
