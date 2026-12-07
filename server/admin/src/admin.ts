/**
 * The admin page (Firebase Hosting): a dashboard, the review queue and a
 * player lookup, over the admin* functions. The page holds no power of its
 * own: the functions check the admin claim (and a second factor, while
 * REQUIRE_SECOND_FACTOR in server/src/admin.ts is on) on every call and log
 * it. Plain DOM, no framework.
 */
import { initializeApp } from 'firebase/app'
import { ReCaptchaEnterpriseProvider, initializeAppCheck } from 'firebase/app-check'
import {
  GoogleAuthProvider, type MultiFactorError, TotpMultiFactorGenerator, type TotpSecret, connectAuthEmulator, getAuth,
  getMultiFactorResolver, getRedirectResult, multiFactor, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut,
} from 'firebase/auth'
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions'
import { APP_CHECK_WEB_KEY, EMULATOR_PORTS, PROJECT, REGION, USE_EMULATORS, emulatorHost } from '../../../web/online/config'

const app = initializeApp(PROJECT)
// The admin functions never require App Check (server/src/appcheck.ts), but
// signing in will once Authentication enforces it: reCAPTCHA Enterprise,
// once its site key exists (it lists this page's domain).
if (APP_CHECK_WEB_KEY && !USE_EMULATORS) {
  initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(APP_CHECK_WEB_KEY), isTokenAutoRefreshEnabled: true })
}
const auth = getAuth(app)
const fns = getFunctions(app, REGION)
if (USE_EMULATORS) {
  const host = emulatorHost()
  connectAuthEmulator(auth, `http://${host}:${EMULATOR_PORTS.auth}`, { disableWarnings: true })
  connectFunctionsEmulator(fns, host, EMULATOR_PORTS.functions)
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const main = $('main')
const el = (tag: string, attrs: Record<string, string> = {}, ...kids: (Node | string | null)[]) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v)
  for (const k of kids) if (k !== null) e.append(k)
  return e
}
const n = (x: unknown) => (typeof x === 'number' ? x.toLocaleString('en-US') : x === undefined || x === null ? '–' : String(x))
const when = (ms: unknown) => (typeof ms === 'number' ? new Date(ms).toISOString().replace('T', ' ').slice(0, 16) : '–')
const call = async <T = any>(name: string, data: unknown = {}): Promise<T> => (await httpsCallable(fns, name)(data)).data as T

function table(head: string[], rows: (string | Node)[][]) {
  return el('table', {}, el('tr', {}, ...head.map((h) => el('th', {}, h))), ...rows.map((r) => el('tr', {}, ...r.map((c, i) => el('td', i === 0 ? { class: 'l' } : {}, c)))))
}

function failed(e: any) {
  const code = String(e?.message ?? e)
  if (/mfa-required/.test(code)) return enrol()
  if (/not-admin/.test(code)) { main.replaceChildren(el('p', { class: 'bad' }, 'This account is not an admin. (server/scripts/make-admin.ts, then sign out and in.)')); return }
  main.replaceChildren(el('p', { class: 'bad' }, `Failed: ${code}`))
}

// ---- Sign-in, with the second factor ------------------------------------------

/** The second step of a sign-in: the code from the authenticator app. */
async function secondFactor(e: MultiFactorError) {
  const resolver = getMultiFactorResolver(auth, e)
  const hint = resolver.hints.find((h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID)
  if (!hint) return failed('no authenticator app enrolled')
  const code = prompt('The six-digit code from your authenticator app')
  if (!code) return
  await resolver.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code.trim())).catch(failed)
}

$('signin').onclick = async () => {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider())
  } catch (e: any) {
    if (e?.code === 'auth/multi-factor-auth-required') return secondFactor(e)
    // A browser that blocks or cannot show the pop-up: the same sign-in by redirect.
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e?.code)) {
      return signInWithRedirect(auth, new GoogleAuthProvider())
    }
    failed(e)
  }
}
// Back from a redirect sign-in (the second step, if one is asked for, comes here too).
getRedirectResult(auth).catch((e) => (e?.code === 'auth/multi-factor-auth-required' ? secondFactor(e) : failed(e)))
$('signout').onclick = () => signOut(auth)

/** Set up an authenticator app (TOTP) as the second factor. */
async function enrol() {
  const user = auth.currentUser
  if (!user) return
  main.replaceChildren(el('div', { class: 'card' },
    el('p', {}, 'Admin calls need two-step sign-in. Set up an authenticator app (1Password, Google Authenticator, Authy...).'),
    el('button', { id: 'enrol' }, 'Set up two-step sign-in')))
  $('enrol').onclick = async () => {
    try {
      const session = await multiFactor(user).getSession()
      const secret: TotpSecret = await TotpMultiFactorGenerator.generateSecret(session)
      const uri = secret.generateQrCodeUrl(user.email ?? 'admin', 'Legends Poker admin')
      main.replaceChildren(el('div', { class: 'card' },
        el('p', {}, 'Add this key to your authenticator app, then enter the code it shows.'),
        el('pre', {}, secret.secretKey), el('pre', { class: 'muted' }, uri)))
      const code = prompt('The six-digit code from your authenticator app')
      if (!code) return
      await multiFactor(user).enroll(TotpMultiFactorGenerator.assertionForEnrollment(secret, code.trim()), 'Authenticator app')
      alert('Two-step sign-in is set up. Sign in again.')
      await signOut(auth)
    } catch (e) { failed(e) }
  }
}

onAuthStateChanged(auth, (u) => {
  $('signin').hidden = !!u
  $('signout').hidden = !u
  $('tabs').hidden = !u
  $('who').textContent = u ? u.email ?? u.uid : ''
  if (u) show('dashboard')
  else main.replaceChildren(el('p', { class: 'muted' }, 'Sign in with an admin account. Every action here is logged.'))
})

// ---- The pages --------------------------------------------------------------------

for (const b of document.querySelectorAll<HTMLButtonElement>('#tabs button')) b.onclick = () => show(b.dataset.tab!)

async function show(tab: string) {
  for (const b of document.querySelectorAll<HTMLButtonElement>('#tabs button')) b.classList.toggle('on', b.dataset.tab === tab)
  main.replaceChildren(el('p', { class: 'muted' }, 'Loading…'))
  try {
    if (tab === 'dashboard') await dashboard()
    else if (tab === 'queue') await queue()
    else player()
  } catch (e) { failed(e) }
}

async function dashboard() {
  const d = await call('adminDashboard')
  const sum = (o: Record<string, number> | undefined) => Object.values(o ?? {}).reduce((a, b) => a + b, 0)
  // App Check: of the day's players, how many called with a valid token (server/src/appcheck.ts).
  const today = d.days[0] ?? {}
  const checked = ['steam', 'ios', 'android', 'web'].filter((p) => today[`active_${p}`])
    .map((p) => `${p} ${n(today[`appcheck_${p}`] ?? 0)} of ${n(today[`active_${p}`])}`).join(', ')
  main.replaceChildren(
    el('div', { class: 'card row' },
      el('b', {}, `Open alerts: ${d.openAlerts}`), el('b', {}, `Open fraud flags: ${d.openFlags}`),
      el('span', {}, `Supply through ${n(d.supply?.through)}: minted ${n(d.supply?.minted)}, burned ${n(d.supply?.burned)}`),
      el('span', { class: d.reconcile?.problems?.length ? 'bad' : 'ok' },
        d.reconcile ? `Weekly reconcile ${when(d.reconcile.at)}: ${d.reconcile.problems.length ? `${d.reconcile.problems.length} problems` : 'clean'}` : 'No weekly reconcile yet'),
      el('span', { class: d.appCheck === 'enforcing' ? 'ok' : '' },
        `App Check ${d.appCheck}. Players with a valid token${today.day ? ` on ${today.day}` : ''}: ${checked || 'none counted yet'}`)),
    table(['Day', 'Active', 'App Check', 'New', 'Steam', 'iOS', 'Android', 'Web', 'Campaign done', 'Online hands', 'Players', 'Showdowns', 'Timeouts', 'Issued', 'Removed', 'Circulation', 'Balanced'],
      d.days.map((r: any) => [r.day, n(r.active), n(r.appcheck ?? 0), n(r.new_players), n(r.active_steam), n(r.active_ios), n(r.active_android), n(r.active_web),
        n(r.campaign_completions), n(r.online?.hands), n(r.online?.players), n(r.online?.showdowns), n(r.online?.timeouts),
        n(r.economy ? sum(r.economy.issued) : undefined), n(r.economy ? sum(r.economy.removed) : undefined), n(r.holdings?.circulation),
        r.supply ? el('span', { class: r.supply.balanced ? 'ok' : 'bad' }, r.supply.balanced ? 'yes' : 'NO') : '–'])),
    el('p', { class: 'muted' }, 'Retention (d1/d7/d30) is counted on each first day: ' +
      d.days.filter((r: any) => r.new_players).map((r: any) => `${r.day}: ${n(r.retained_d1 ?? 0)}/${n(r.retained_d7 ?? 0)}/${n(r.retained_d30 ?? 0)} of ${n(r.new_players)}`).join('; ')),
  )
}

async function queue() {
  const q = await call('adminQueue')
  const close = (collection: string, id: string) => {
    const b = el('button', {}, 'Mark reviewed') as HTMLButtonElement
    b.onclick = async () => {
      const note = prompt('What did you find? (kept in the log)')
      if (!note?.trim()) return
      await call('adminResolve', { collection, id, note }).catch(failed)
      show('queue')
    }
    return b
  }
  const look = (uid: string) => { const b = el('button', {}, uid.slice(0, 10) + '…') as HTMLButtonElement; b.onclick = () => player(uid); return b }
  main.replaceChildren(
    el('h3', {}, 'Alerts'),
    q.alerts.length ? table(['Raised', 'Kind', 'Summary', 'Account', ''], q.alerts.map((a: any) =>
      [when(a.at), a.kind, a.summary, a.account ? look(a.account) : '–', close('alerts', a.id)])) : el('p', { class: 'muted' }, 'None open.'),
    el('h3', {}, 'Fraud flags'),
    el('p', { class: 'muted' }, 'Evidence for review, never proof. Check both accounts before acting.'),
    q.flags.length ? table(['Raised', 'Accounts', 'One way', 'Share', 'Hands (private)', 'From → to', ''], q.flags.map((f: any) =>
      [when(f.raisedAt), el('span', {}, look(f.accounts[0]), ' ', look(f.accounts[1])), n(f.chips), `${Math.round(f.share * 100)}%`,
        `${n(f.hands)} (${n(f.privateHands)})`, `${f.from.slice(0, 6)} → ${f.to.slice(0, 6)}`, close('fraud_flags', f.id)])) : el('p', { class: 'muted' }, 'None open.'),
  )
}

function player(uid = '') {
  const input = el('input', { placeholder: 'account id (uid)', size: '34', value: uid }) as HTMLInputElement
  const out = el('div')
  const go = el('button', {}, 'Look up') as HTMLButtonElement
  main.replaceChildren(el('div', { class: 'row' }, input, go), out)
  go.onclick = async () => {
    out.replaceChildren(el('p', { class: 'muted' }, 'Loading…'))
    const id = input.value.trim()
    const p = await call('adminPlayer', { uid: id }).catch((e) => { failed(e); return null })
    if (!p) return
    if (p.error || !p.account) { out.replaceChildren(el('p', { class: 'bad' }, p.error ?? 'No such account.')); return }
    const a = p.account
    const kind = el('select', {}, el('option', { value: 'grant' }, 'Grant (mint into wallet)'), el('option', { value: 'correction' }, 'Correction (burn from wallet)')) as HTMLSelectElement
    const amount = el('input', { type: 'number', min: '1', placeholder: 'chips' }) as HTMLInputElement
    const reason = el('input', { placeholder: 'reason (required, logged)', size: '40' }) as HTMLInputElement
    const apply = el('button', { class: 'danger' }, 'Apply') as HTMLButtonElement
    apply.onclick = async () => {
      const amt = Number(amount.value)
      if (!Number.isSafeInteger(amt) || amt <= 0 || !reason.value.trim()) return alert('An amount and a reason are needed.')
      if (!confirm(`${kind.value} ${amt.toLocaleString('en-US')} chips for ${id}? This is a ledger entry and is logged.`)) return
      const r = await call('adminAdjust', { uid: id, kind: kind.value, amount: amt, reason: reason.value }).catch((e) => { failed(e); return null })
      if (r) { alert(r.error ? `Refused: ${r.error}` : `Done. Wallet now ${n(r.wallet)}.`); go.click() }
    }
    out.replaceChildren(
      el('div', { class: 'card' },
        el('div', { class: 'row' }, el('b', {}, `Wallet ${n(a.wallet)}`), el('span', {}, `At tables ${n(Object.values(a.escrow ?? {}).reduce((x: number, y: any) => x + y, 0))}`),
          el('span', {}, `Debt ${n(a.debt)}`), el('span', {}, `Figure ${a.figure ?? 'stranger'}`), el('span', {}, `Owns ${Object.keys(a.owned ?? {}).join(', ') || 'nothing'}`)),
        el('pre', { class: 'muted' }, JSON.stringify(p.stats ?? {}, null, 1))),
      el('div', { class: 'card row' }, kind, amount, reason, apply),
      el('h3', {}, 'Ledger (latest 50)'),
      table(['When', 'Kind', 'Amount', 'From', 'To', 'Wallet after', 'Ref'], p.entries.map((e: any) => [when(e.at), e.kind, n(e.amount), e.from, e.to, n(e.walletAfter), n(e.ref)])),
      el('h3', {}, 'Alerts and flags'),
      el('pre', {}, JSON.stringify({ alerts: p.alerts, flags: p.flags, grants: p.grants }, null, 1)),
    )
  }
  if (uid) go.click()
}
