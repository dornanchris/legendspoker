/**
 * The admin page's calls. Only an account with the `admin` custom claim
 * (set by `server/scripts/make-admin.ts`) gets past `adminOf` (and, while
 * `REQUIRE_SECOND_FACTOR` is on, only one signed in with a second factor);
 * every call, a lookup included, is written to
 * `admin_log` before it answers (the analytics spec: "restrict access by
 * role and log all administrative actions").
 *
 * Chips are only ever changed through the ledger, as compensating entries
 * (a grant, or a correction that burns), each tied to its log entry.
 */
import type { Firestore } from 'firebase-admin/firestore'
import { ALERTS } from './alerts'
import { ENFORCE_APP_CHECK } from './appcheck'
import { FLAGS, METRICS } from './daily'
import { type Entry, validId } from './ledger'
import { STATS } from './tables'
import { DAILY } from './telemetry'
import { ACCOUNTS, LEDGER, perform } from './wallet'
import { GRANTS } from './store'

export const ADMIN_LOG = 'admin_log'

export type Admin = { uid: string; email: string }
export type Token = { admin?: unknown; email?: unknown; firebase?: { sign_in_second_factor?: unknown } }

/**
 * Whether admin calls also ask for a second factor (an authenticator-app
 * code, TOTP) on top of the admin claim. OFF (the owner, 5 December 2026:
 * "rely on Google accounts"): the admin account's own Google sign-in, and
 * its 2-Step Verification at Google, guard the page. Set true and deploy the
 * functions to ask again; the admin page's set-up screen is still there.
 */
export const REQUIRE_SECOND_FACTOR: boolean = false

/**
 * Who is asking, if they may. `requireMfa` is never true in the local
 * emulators, which cannot complete a second factor the way production does.
 */
export function adminOf(uid: string | undefined, token: Token | undefined, requireMfa: boolean): Admin | { error: string } {
  if (!uid || !token) return { error: 'unauthenticated' }
  if (token.admin !== true) return { error: 'not-admin' }
  if (requireMfa && !token.firebase?.sign_in_second_factor) return { error: 'mfa-required' }
  return { uid, email: typeof token.email === 'string' ? token.email : '' }
}

async function log(db: Firestore, a: Admin, action: string, target: string | null, args: unknown, now: number): Promise<string> {
  const ref = db.collection(ADMIN_LOG).doc()
  await ref.set({ id: ref.id, admin: a.uid, email: a.email, action, target, args: args ?? null, at: now })
  return ref.id
}

/** The dashboard: the last fortnight's daily metrics, the supply, what is open. */
export async function dashboard(db: Firestore, a: Admin, now = Date.now()) {
  await log(db, a, 'dashboard', null, null, now)
  const days = (await db.collection(DAILY).orderBy('day', 'desc').limit(14).get()).docs.map((d) => d.data())
  const [supply, reconcile] = await db.getAll(db.collection(METRICS).doc('supply'), db.collection(METRICS).doc('reconcile'))
  const openAlerts = (await db.collection(ALERTS).where('status', '==', 'open').count().get()).data().count
  const openFlags = (await db.collection(FLAGS).where('status', '==', 'open').count().get()).data().count
  return { days, supply: supply.data() ?? null, reconcile: reconcile.data() ?? null, openAlerts, openFlags, appCheck: ENFORCE_APP_CHECK ? 'enforcing' : 'monitoring' }
}

/** One player: account, counters, recent ledger, grants, alerts and flags. */
export async function player(db: Firestore, a: Admin, uid: unknown, now = Date.now()) {
  if (!validId(uid) || uid.length > 128) return { error: 'bad-request' }
  await log(db, a, 'player', uid, null, now)
  const [account, stats] = await db.getAll(db.collection(ACCOUNTS).doc(uid), db.collection(STATS).doc(uid))
  const entries = (await db.collection(LEDGER).where('account', '==', uid).orderBy('at', 'desc').limit(50).get()).docs.map((d) => d.data() as Entry)
  const grants = (await db.collection(GRANTS).where('uid', '==', uid).get()).docs.map((d) => d.data())
  const alerts = (await db.collection(ALERTS).where('account', '==', uid).get()).docs.map((d) => d.data())
  const flags = (await db.collection(FLAGS).where('accounts', 'array-contains', uid).get()).docs.map((d) => d.data())
  return { account: account.data() ?? null, stats: stats.data() ?? null, entries, grants, alerts, flags }
}

/** The review queue: open alerts and fraud flags, newest first. */
export async function queue(db: Firestore, a: Admin, now = Date.now()) {
  await log(db, a, 'queue', null, null, now)
  const alerts = (await db.collection(ALERTS).where('status', '==', 'open').limit(100).get()).docs.map((d) => d.data())
  const flags = (await db.collection(FLAGS).where('status', '==', 'open').limit(100).get()).docs.map((d) => d.data())
  const by = (x: any, y: any) => (y.at ?? y.raisedAt ?? 0) - (x.at ?? x.raisedAt ?? 0)
  return { alerts: alerts.sort(by), flags: flags.sort(by) }
}

/** Close an alert or a flag, with what was found. */
export async function resolve(db: Firestore, a: Admin, args: { collection?: unknown; id?: unknown; note?: unknown }, now = Date.now()) {
  const coll = args.collection === 'alerts' ? ALERTS : args.collection === 'fraud_flags' ? FLAGS : null
  const note = typeof args.note === 'string' ? args.note.slice(0, 2000) : ''
  if (!coll || typeof args.id !== 'string' || args.id.length > 300 || !note.trim()) return { error: 'bad-request' }
  const ref = db.collection(coll).doc(args.id)
  if (!(await ref.get()).exists) return { error: 'not-found' }
  const logId = await log(db, a, 'resolve', `${coll}/${args.id}`, { note }, now)
  await ref.update({ status: 'reviewed', reviewedBy: a.email || a.uid, reviewedAt: now, note, log: logId })
  return { ok: true }
}

/**
 * Give or take chips, as a compensating ledger entry ('grant' mints into
 * the wallet; 'correction' burns from it). A reason is required; the
 * entry's reference is the admin log entry, so each change is traceable.
 */
export async function adjust(db: Firestore, a: Admin, args: { uid?: unknown; kind?: unknown; amount?: unknown; reason?: unknown }, now = Date.now()) {
  const { uid, kind, amount } = args
  const reason = typeof args.reason === 'string' ? args.reason.trim().slice(0, 500) : ''
  if (!validId(uid) || (kind !== 'grant' && kind !== 'correction') || typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0 || amount > 100_000_000 || !reason) {
    return { error: 'bad-request' }
  }
  if (!(await db.collection(ACCOUNTS).doc(uid).get()).exists) return { error: 'no-account' }
  const logId = await log(db, a, 'adjust', uid, { kind, amount, reason }, now)
  const r = await perform(db, uid, { kind, amount, ref: `admin-${logId}` }, now)
  await db.collection(ADMIN_LOG).doc(logId).update({ result: r.error ?? 'ok', walletAfter: r.account.wallet })
  return { error: r.error, wallet: r.account.wallet }
}
