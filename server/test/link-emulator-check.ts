/**
 * Part of `npm run check:emu` (in server/) — keeping an account, end to end
 * in the emulators, with the same Firebase client SDK the game uses
 * (web/online/keep.ts). The Auth emulator takes a fake Google or Apple ID
 * token (a JSON object with a `sub`), so the web flow's link, refusal and
 * switch run for real; the popup itself is only the way such a token is had.
 *
 * 1. Linking keeps the uid, and the wallet says what is linked.
 * 2. A credential already on another account is refused with the credential
 *    in the refusal; signing in with it switches. Nothing is merged: the
 *    account left behind keeps its chips.
 * 3. When the wallet asks: never new, then figure / chips / hands, never once
 *    linked (Steam's claim included).
 * 4. The apps' calls: linkToken signs a second client in as the same account;
 *    switchToken turns a Google sign-in's ID token into that account's, and
 *    refuses an anonymous one and the caller's own.
 */
import { initializeApp as adminApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { initializeApp } from 'firebase/app'
import {
  type Auth, GoogleAuthProvider, OAuthProvider, connectAuthEmulator, inMemoryPersistence, initializeAuth,
  linkWithCredential, signInAnonymously, signInWithCredential, signInWithCustomToken,
} from 'firebase/auth'
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions'
import { STATS } from '../src/tables'
import { STEAM_CLAIMS } from '../src/store'
import { ACCOUNTS, perform } from '../src/wallet'

const PROJECT = 'demo-legendspoker'
let failures = 0
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${what}`)
  if (!ok) failures++
}

adminApp({ projectId: PROJECT })
const db = getFirestore()
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099'
const [fnHost, fnPort] = ['127.0.0.1', 5001]

let n = 0
/** A device: its own Firebase app, Auth and Functions, as each window of the game has. */
function device() {
  const app = initializeApp({ apiKey: 'demo-key', projectId: PROJECT, appId: 'demo-app', authDomain: 'demo-legendspoker.firebaseapp.com' }, `device-${++n}`)
  const auth = initializeAuth(app, { persistence: inMemoryPersistence })
  connectAuthEmulator(auth, `http://${authHost}`, { disableWarnings: true })
  const fns = getFunctions(app, 'us-central1')
  connectFunctionsEmulator(fns, fnHost, fnPort)
  const call = async <T = any>(name: string, data: unknown = {}) => (await httpsCallable(fns, name)(data)).data as T
  return { auth, call }
}
const google = (sub: string) => GoogleAuthProvider.credential(JSON.stringify({ sub, email: `${sub}@example.com`, email_verified: true }))
const apple = (sub: string) => new OAuthProvider('apple.com').credential({ idToken: JSON.stringify({ sub }) })
const codeOf = async (p: Promise<unknown>) => { try { await p; return 'ok' } catch (e: any) { return String(e?.code ?? e) } }
const uidOf = (auth: Auth) => auth.currentUser?.uid ?? null

// ---- 1. Linking keeps the uid -----------------------------------------------------

console.log('linking')
const a = device()
const ada = (await signInAnonymously(a.auth)).user.uid
{
  const w0 = await a.call('wallet')
  check(JSON.stringify(w0.linked) === '[]' && w0.ask === null && w0.wallet === 2000, `a new anonymous account: nothing linked, nothing asked (${JSON.stringify({ linked: w0.linked, ask: w0.ask })})`)
  await linkWithCredential(a.auth.currentUser!, google('ada-google'))
  check(uidOf(a.auth) === ada, 'linking Google keeps the same uid')
  const w1 = await a.call('wallet')
  check(JSON.stringify(w1.linked) === '["google"]' && w1.wallet === 2000, `the wallet says Google is linked, chips untouched (${JSON.stringify(w1.linked)})`)
  await linkWithCredential(a.auth.currentUser!, apple('ada-apple'))
  const w2 = await a.call('wallet')
  check(uidOf(a.auth) === ada && JSON.stringify(w2.linked) === '["apple","google"]', `then Apple too, still the same account (${JSON.stringify(w2.linked)})`)
  check((await codeOf(linkWithCredential(a.auth.currentUser!, google('ada-google-2')))) === 'auth/provider-already-linked', 'a second Google account on it is refused (one of each)')
}

// ---- 2. Already on another account: refused, then switched -------------------------

console.log('the switch')
{
  const b = device()
  const bo = (await signInAnonymously(b.auth)).user.uid
  await b.call('wallet') // opens bo's account: 2,000
  let refusal: any = null
  try { await linkWithCredential(b.auth.currentUser!, google('ada-google')) } catch (e) { refusal = e }
  check(refusal?.code === 'auth/credential-already-in-use', `ada's Google on a second device's account: refused (${refusal?.code})`)
  check(uidOf(b.auth) === bo, 'the device is still its own account after the refusal')
  // Production's refusal carries the credential (credentialFromError), so the
  // switch needs no second popup; the emulator's is a bare HTTP 400, and the
  // game then asks the provider again (keep.ts, webSwitch): the same here.
  const cred = (refusal ? GoogleAuthProvider.credentialFromError(refusal) : null) ?? google('ada-google')
  await signInWithCredential(b.auth, cred)
  check(uidOf(b.auth) === ada, `signing in with it switches the device to ada's account (${uidOf(b.auth)})`)
  const back = await b.call('wallet')
  check(back.wallet === 2000 && JSON.stringify(back.linked) === '["apple","google"]', "it sees ada's chips and links")
  const left = (await db.collection(ACCOUNTS).doc(bo).get()).data()
  check(left?.wallet === 2000 && !left?.closedAt, 'the account left behind stays as it was: nothing merged, nothing taken')

  const c = device()
  await signInAnonymously(c.auth)
  let r2: any = null
  try { await linkWithCredential(c.auth.currentUser!, apple('ada-apple')) } catch (e) { r2 = e }
  check(r2?.code === 'auth/credential-already-in-use', `the same for Apple (${r2?.code})`)
  await signInWithCredential(c.auth, (r2 ? OAuthProvider.credentialFromError(r2) : null) ?? apple('ada-apple'))
  check(uidOf(c.auth) === ada, 'and Apple switches too')

  // a new phone with no account: signing in with Google IS finding it
  const d = device()
  await signInWithCredential(d.auth, google('ada-google'))
  check(uidOf(d.auth) === ada, 'a device with no account signs straight in to the linked one')
}

// ---- 3. When to ask -------------------------------------------------------------------

console.log('the ask')
{
  const e = device()
  const eve = (await signInAnonymously(e.auth)).user.uid
  check((await e.call('wallet')).ask === null, 'a new account is never asked')
  await db.collection(STATS).doc(eve).set({ handsPlayed: 400 }, { merge: true })
  check((await e.call('wallet')).ask === null, 'hands played alone: not asked (nothing is lost with them)')
  await perform(db, eve, { kind: 'grant', amount: 1, ref: 'test-keep' })
  check((await e.call('wallet')).ask === 'chips', 'one chip over the top-up: asked (chips)')
  await perform(db, eve, { kind: 'grant', amount: 300_000, ref: 'test-keep-2' })
  const bought = await perform(db, eve, { kind: 'purchase', item: 'money_bags' })
  check(!bought.error, `bought a figure (${bought.error ?? 'ok'})`)
  check((await e.call('wallet')).ask === 'figure', 'the first figure owned: asked (figure)')
  await db.collection(STEAM_CLAIMS).doc('76561190000000099').set({ uid: eve, at: Date.now() })
  const steam = await e.call('wallet')
  check(steam.ask === null && JSON.stringify(steam.linked) === '["steam"]', `linked by Steam's claim: not asked (${JSON.stringify(steam.linked)})`)
  await db.collection(STEAM_CLAIMS).doc('76561190000000099').delete()
  await linkWithCredential(e.auth.currentUser!, google('eve-google'))
  const linked = await e.call('wallet')
  check(linked.ask === null && JSON.stringify(linked.linked) === '["google"]', 'linked with Google: not asked')
}

// ---- 4. The apps' calls ---------------------------------------------------------------

console.log("the apps' calls")
{
  // linkToken: the native SDK signs in as this same account (here, a second client)
  const t = await a.call<{ token: string }>('linkToken')
  const native = device()
  await signInWithCustomToken(native.auth, t.token)
  check(uidOf(native.auth) === ada, 'linkToken signs a second client in as the same account')
  const nobody = device()
  check((await codeOf(nobody.call('linkToken'))) === 'functions/unauthenticated', 'linkToken without a sign-in: refused')

  // switchToken: a native Google sign-in proves ada's account to a device with another
  const proof = device()
  await signInWithCredential(proof.auth, google('ada-google'))
  const idToken = await proof.auth.currentUser!.getIdToken()
  const f = device()
  const fay = (await signInAnonymously(f.auth)).user.uid
  const sw = await f.call<{ token?: string; error?: string }>('switchToken', { idToken })
  check(!!sw.token, `switchToken with ada's Google ID token: a token (${sw.error ?? 'ok'})`)
  if (sw.token) await signInWithCustomToken(f.auth, sw.token)
  check(uidOf(f.auth) === ada && fay !== ada, "the device is now ada's account")
  const fresh = device() // a new phone, signed in nowhere, can switch too
  const sw2 = await fresh.call<{ token?: string }>('switchToken', { idToken })
  check(!!sw2.token, 'switchToken needs no sign-in of its own: the ID token is the proof')
  const anon = device()
  await signInAnonymously(anon.auth)
  const anonToken = await anon.auth.currentUser!.getIdToken()
  check((await f.call('switchToken', { idToken: anonToken })).error === 'not-linked', 'an anonymous ID token proves nothing: refused')
  check((await f.call('switchToken', { idToken })).error === 'same-account', "already ada's account: nothing to switch to")
  check((await f.call('switchToken', { idToken: 'x'.repeat(64) })).error === 'invalid-token', 'a made-up token: refused')
  // a deleted account (its sign-in kept here, as if the deletion stopped half way) is not switched to
  const g = device()
  const gus = (await signInWithCredential(g.auth, google('gus-google'))).user.uid
  await g.call('wallet')
  await db.collection(ACCOUNTS).doc(gus).set({ closedAt: Date.now() }, { merge: true })
  check((await f.call('switchToken', { idToken: await g.auth.currentUser!.getIdToken() })).error === 'closed', 'a deleted account: refused')
}

if (failures) { console.error(`link emulator checks FAILED (${failures})`); process.exit(1) }
console.log('link emulator checks passed')
process.exit(0)
