/**
 * The Cloud Functions: thin wrappers that check who is asking and the shape
 * of what they ask, then hand over to wallet.ts and tables.ts, where the
 * rules live. A client never moves chips or cards by asking to: it states
 * an intent, the server decides.
 *
 *   wallet     balances; opens the account and applies the top-up when due
 *   quickSeat  sit at the fullest quick-play table of a stake with a free chair, or open one
 *   createPrivate  open a private table at a stake (real chips) and get its join code
 *   joinPrivate    sit at a private table by its code
 *   rebuy      busted, the seat still held: buy back in from the wallet
 *   buyChips   a chip pack (stakes.ts); disconnected: granted only while testing
 *   act        fold / check / call / bet / raise in the current hand
 *   tick       let time move on: an expired turn, the next deal, cash-outs
 *   leave      stand up (at once between hands, else when the hand settles)
 *   sweep      every 5 minutes: tick tables nobody is watching
 *   buy, chooseFigure, claimSteamItems   the store (catalog.ts, store.ts)
 *   track      the game's analytics events (telemetry.ts)
 *   admin*     the admin page: admin claim (a second factor if admin.ts asks), every call logged
 *   daily, reconcileWeekly, summaryWeekly   the scheduled jobs (daily.ts)
 *   mailAlert  an alert that should be mailed becomes a `mail` document
 *   deleteAccount  the player deletes their online account (account.ts)
 *   linkToken, switchToken   keeping an account: the apps' native linking and
 *                  the switch to a player's other account (links.ts)
 *   addTestChips   while online play is tested (testing.ts): 2,000 chips
 *   appCheckSteam  the Steam build's App Check token, from a Steam ticket
 *
 * The table calls (quickSeat, createPrivate, joinPrivate, act, tick) answer
 * `{ warm: true }` at once and do nothing else: the game sends one each as
 * the player chooses a figure, so the first real move does not wait for a
 * cold start.
 *
 * App Check (appcheck.ts): every player function takes PLAYER, so ONE line
 * there turns enforcement on; the admin functions take ADMIN, never enforced.
 */
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { setGlobalOptions } from 'firebase-functions/v2'
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { onDocumentCreated } from 'firebase-functions/v2/firestore'
import { getAuth } from 'firebase-admin/auth'
import { getAppCheck } from 'firebase-admin/app-check'
import * as admin from './admin'
import { deleteAccount as closeAccount } from './account'
import { ADMIN, OPEN, PLAYER, steamAppCheck } from './appcheck'
import { type AlertDoc, MAIL, mailFor, raise } from './alerts'
import { runDaily, runReconcile, weeklySummary } from './daily'
import { dayBefore, dayOf } from './metrics'
import { track as countEvents } from './telemetry'
import type { Action, Intent } from './hand'
import { CATALOG_VERSION, DEFAULT_FIGURE } from './catalog'
import { escrowTotal, nextReset, validId } from './ledger'
import { askToKeep, keepFacts, linkedFrom, switchTarget } from './links'
import { claimSteam, steamWebApi } from './store'
import { checkPut, readSave, writeSave } from './saves'
import { TESTING, TEST_CHIPS } from './testing'
import { packOf, stakeFor } from './stakes'
import { actAt, createPrivate as startPrivate, dueTables, hereAt, joinPrivate as joinByCode, leaveAt, quickSeat as seatAt, rebuyAt, tickAt } from './tables'
import { perform } from './wallet'

// A hard ceiling on instances: a bug or an attack cannot run up the bill
// past it. Raise it when the player count asks.
setGlobalOptions({ region: 'us-central1', maxInstances: 10 })

initializeApp()
const db = getFirestore()
db.settings({ ignoreUndefinedProperties: true })

const ACTIONS: readonly Action[] = ['fold', 'check', 'call', 'bet', 'raise']

function who(req: CallableRequest): string {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Sign in first.')
  return req.auth.uid
}
function id(v: unknown, what: string): string {
  if (!validId(v)) throw new HttpsError('invalid-argument', `${what} is missing or not an id`)
  return v
}
/** The stake a seating asks for (stakes.ts): none is the 2,000 stake. */
function stake(v: unknown) {
  const s = stakeFor(v)
  if (!s) throw new HttpsError('invalid-argument', 'stake')
  return s
}

export const wallet = onCall(PLAYER, async (req) => {
  const uid = who(req)
  const now = Date.now()
  const [r, facts] = await Promise.all([perform(db, uid, { kind: 'wallet' }, now), keepFacts(db, uid)])
  const granted = r.entries.filter((e) => e.kind === 'opening' || e.kind === 'topup')
  // the sign-ins this account can be found again by, and whether to ask (links.ts)
  const linked = linkedFrom(req.auth!.token, facts.steam)
  return {
    wallet: r.account.wallet,
    atTables: escrowTotal(r.account),
    // the table this player still sits at, if any (a closed app's seat): the
    // game gives it up rather than offering it back (the owner)
    seatedAt: Object.keys(r.account.escrow)[0] ?? null,
    debt: r.account.debt,
    toppedUp: granted.reduce((n, e) => n + e.amount, 0),
    nextTopUp: nextReset(now),
    owned: Object.keys(r.account.owned ?? {}),
    figure: r.account.figure ?? DEFAULT_FIGURE,
    catalog: CATALOG_VERSION,
    testing: TESTING,
    // the chip store: no payment is wired up yet (stakes.ts); while testing, packs are free
    chipStore: TESTING ? 'testing' : 'closed',
    linked,
    ask: askToKeep(r.account, linked),
  }
})

/** While online play is tested (testing.ts): 2,000 chips into the wallet, as
 *  a ledger grant with its own entry (keyed by the request, so a retry adds
 *  them once). Refused once testing is off. */
export const addTestChips = onCall(PLAYER, async (req) => {
  const uid = who(req)
  if (!TESTING) throw new HttpsError('failed-precondition', 'Not while the game is live.')
  const r = await perform(db, uid, { kind: 'grant', amount: TEST_CHIPS, ref: `test-${id(req.data?.requestId, 'requestId')}` })
  return { error: r.error, wallet: r.account.wallet }
})

/**
 * A chip pack (stakes.ts). DISCONNECTED: no Apple, Google or Steam purchase
 * is wired up, so while online play is tested the pack's chips are simply
 * granted (a ledger 'pack' entry, minted, keyed by the request so a retry
 * adds them once), and otherwise the store is closed. Release 2 checks a
 * verified receipt here instead, and keys the entry by it.
 */
export const buyChips = onCall(PLAYER, async (req) => {
  const uid = who(req)
  const pack = packOf(req.data?.pack)
  if (!pack) throw new HttpsError('invalid-argument', 'pack')
  if (!TESTING) return { error: 'store-closed' }
  const r = await perform(db, uid, { kind: 'pack', pack: pack.id, requestId: id(req.data?.requestId, 'requestId') })
  return { error: r.error, wallet: r.account.wallet, chips: pack.chips, replayed: r.replayed }
})

/** Buy a figure with chips: one transaction, never charged twice (ledger.ts). */
export const buy = onCall(PLAYER, async (req) => {
  const uid = who(req)
  const r = await perform(db, uid, { kind: 'purchase', item: id(req.data?.item, 'item') })
  return { error: r.error, owned: Object.keys(r.account.owned ?? {}), wallet: r.account.wallet, replayed: r.replayed }
})

/** Choose the figure to sit down as, from those owned and wearable here. */
export const chooseFigure = onCall(PLAYER, async (req) => {
  const uid = who(req)
  const r = await perform(db, uid, { kind: 'figure', figure: id(req.data?.figure, 'figure'), platform: String(req.data?.platform ?? 'web'), open: TESTING })
  return { error: r.error, figure: r.account.figure ?? DEFAULT_FIGURE }
})

/**
 * Steam's check of a ticket, or null until the Steam app exists:
 * STEAM_APP_ID and STEAM_WEB_API_KEY (the publisher key, bound as a secret)
 * must both be set.
 */
function steam() {
  const appId = process.env.STEAM_APP_ID ?? '', key = process.env.STEAM_WEB_API_KEY ?? ''
  return appId && key ? steamWebApi(appId, key) : null
}

/** The Steam characters, from a Steamworks ticket. */
export const claimSteamItems = onCall(PLAYER, async (req) => {
  const uid = who(req)
  // Switching needs a custom token: in production the functions' service
  // account must hold "Service Account Token Creator" (LAUNCH.md).
  return claimSteam(db, uid, req.data?.ticket, steam(), Date.now(), req.data?.kind,
    { switchTo: req.data?.switch === true, mint: (other) => getAuth().createCustomToken(other) })
})

/** A call that only wakes the function up (see the top of this file). */
const warming = (req: CallableRequest) => req.data?.warm === true

/**
 * The Steam build's App Check token (appcheck.ts): no attestation exists on
 * a desktop, so owning the game on Steam is the proof. No sign-in needed
 * (a token may be wanted before one), and never enforced: it is how a
 * token is had. Minting needs the same "Service Account Token Creator" role.
 */
export const appCheckSteam = onCall(OPEN, async (req) =>
  steamAppCheck(req.data?.ticket, req.data?.kind, steam(), process.env.DESKTOP_FIREBASE_APP_ID ?? '',
    (appId, ttlMillis) => getAppCheck().createToken(appId, { ttlMillis })))

export const quickSeat = onCall(PLAYER, async (req) => {
  const uid = who(req)
  if (warming(req)) return { warm: true }
  return seatAt(db, uid, id(req.data?.requestId, 'requestId'), Date.now(), req.data?.colour, req.data?.platform, req.data?.name, stake(req.data?.stake))
})

export const createPrivate = onCall(PLAYER, async (req) => {
  const uid = who(req)
  if (warming(req)) return { warm: true }
  return startPrivate(db, uid, id(req.data?.requestId, 'requestId'), Date.now(), req.data?.colour, req.data?.platform, req.data?.name, stake(req.data?.stake))
})

export const joinPrivate = onCall(PLAYER, async (req) => {
  const uid = who(req)
  if (warming(req)) return { warm: true }
  if (typeof req.data?.code !== 'string' || req.data.code.length > 12) throw new HttpsError('invalid-argument', 'code')
  return joinByCode(db, uid, req.data.code, id(req.data?.requestId, 'requestId'), Date.now(), req.data?.colour, req.data?.platform, req.data?.name)
})

export const act = onCall(PLAYER, async (req) => {
  const uid = who(req)
  if (warming(req)) return { warm: true }
  const d = req.data ?? {}
  if (typeof d.handId !== 'string' || d.handId.length > 80) throw new HttpsError('invalid-argument', 'handId')
  if (!ACTIONS.includes(d.action)) throw new HttpsError('invalid-argument', 'action')
  if (!Number.isSafeInteger(d.expectedVersion) || d.expectedVersion < 0) throw new HttpsError('invalid-argument', 'expectedVersion')
  if (d.amount !== undefined && typeof d.amount !== 'number') throw new HttpsError('invalid-argument', 'amount')
  const intent: Intent = { handId: d.handId, action: d.action, expectedVersion: d.expectedVersion, requestId: id(d.requestId, 'requestId') }
  if (d.amount !== undefined) intent.amount = d.amount
  return failing(d.tableId, () => actAt(db, uid, id(d.tableId, 'tableId'), intent))
})

export const tick = onCall(PLAYER, async (req) => {
  const uid = who(req)
  if (warming(req)) return { warm: true }
  const tableId = id(req.data?.tableId, 'tableId')
  if (req.data?.here === true) await hereAt(db, uid, tableId)
  return failing(tableId, () => tickAt(db, tableId))
})

export const rebuy = onCall(PLAYER, async (req) => {
  const uid = who(req)
  const tableId = id(req.data?.tableId, 'tableId')
  return failing(tableId, () => rebuyAt(db, uid, tableId, id(req.data?.requestId, 'requestId')))
})

export const leave = onCall(PLAYER, async (req) => {
  const uid = who(req)
  return leaveAt(db, uid, id(req.data?.tableId, 'tableId'), id(req.data?.requestId, 'requestId'))
})

export const sweep = onSchedule('every 5 minutes', async () => {
  for (const tableId of await dueTables(db)) {
    try { await failing(tableId, () => tickAt(db, tableId)) } catch (e) { console.error(`sweep: ${tableId}`, e) }
  }
})

/**
 * A table the server could not move on (a hand that would not settle: the
 * table and the ledger disagree) raises an urgent alert, once per table per
 * day, and the error still surfaces to the caller and the logs.
 */
async function failing<T>(tableId: unknown, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (e: any) {
    if (e instanceof HttpsError) throw e
    const t = validId(tableId) ? tableId : 'unknown'
    await raise(db, { id: `server-failure:${t}:${dayOf(Date.now())}`, kind: 'server-failure', at: Date.now(), summary: `A table failed: ${String(e?.message ?? e).slice(0, 200)}`, data: { table: t } }).catch(() => {})
    throw e
  }
}

// ---- The player's own account ------------------------------------------------------

/** Delete this online account: chips and figures gone, the sign-in deleted. */
export const deleteAccount = onCall(PLAYER, async (req) => {
  const uid = who(req)
  if (req.data?.confirm !== 'DELETE') throw new HttpsError('invalid-argument', 'confirm')
  const r = await closeAccount(db, uid)
  if (r.error) return r
  await getAuth().deleteUser(uid).catch((e) => { if (e?.code !== 'auth/user-not-found') throw e })
  return { deleted: true }
})

/**
 * Keeping an account, in the apps (links.ts): the native Firebase SDK signs
 * in as this same account with this token, then links Game Center, Play
 * Games, Apple or Google there. A custom token for one's own account gives
 * nothing the caller does not have. Minting needs the functions' service
 * account to hold "Service Account Token Creator" (OWNER-TODO.md).
 */
export const linkToken = onCall(PLAYER, async (req) => {
  const uid = who(req)
  return { token: await getAuth().createCustomToken(uid) }
})

/**
 * The switch to a player's other account: a native sign-in found the
 * credential already on it and proves it with that account's ID token
 * (links.ts). No sign-in needed here (a new phone has none yet): the ID token
 * is the proof. Nothing is merged; the account left behind stays as it is.
 */
export const switchToken = onCall(PLAYER, async (req) =>
  switchTarget(db, req.data?.idToken, req.auth?.uid ?? null,
    (t) => getAuth().verifyIdToken(t, true), (other) => getAuth().createCustomToken(other)))

// ---- The campaign save ------------------------------------------------------------

/**
 * The campaign save kept for this account (saves.ts): `peek` for just when it
 * was written, its hash and summary; otherwise the save too. The game reads
 * it at launch, only on a device that already has an account.
 */
export const campaignSave = onCall(PLAYER, async (req) => {
  const uid = who(req)
  return readSave(db, uid, req.data?.peek === true)
})

/** Keep this save for the account, written at a table's end. Refused
 *  ('conflict') if another device wrote since this one last looked. */
export const putCampaignSave = onCall(PLAYER, async (req) => {
  const uid = who(req)
  const put = checkPut(req.data)
  if ('error' in put) return put
  return writeSave(db, uid, put)
})

// ---- Analytics ------------------------------------------------------------------

/**
 * The game's events: counted, never stored one by one, never trusted for
 * chips. Also App Check's monitor: each day's players whose calls carried a
 * valid token (`req.app`), by platform.
 */
export const track = onCall(PLAYER, async (req) => {
  const uid = who(req)
  return countEvents(db, uid, req.data?.events, req.data?.platform, Date.now(), !!req.app)
})

// ---- The admin page -------------------------------------------------------------

const REQUIRE_MFA = admin.REQUIRE_SECOND_FACTOR && process.env.FUNCTIONS_EMULATOR !== 'true'

function adminWho(req: CallableRequest): admin.Admin {
  const a = admin.adminOf(req.auth?.uid, req.auth?.token as admin.Token | undefined, REQUIRE_MFA)
  if ('error' in a) throw new HttpsError(a.error === 'unauthenticated' ? 'unauthenticated' : 'permission-denied', a.error)
  return a
}

export const adminDashboard = onCall(ADMIN, async (req) => admin.dashboard(db, adminWho(req)))
export const adminPlayer = onCall(ADMIN, async (req) => admin.player(db, adminWho(req), req.data?.uid))
export const adminQueue = onCall(ADMIN, async (req) => admin.queue(db, adminWho(req)))
export const adminResolve = onCall(ADMIN, async (req) => admin.resolve(db, adminWho(req), req.data ?? {}))
export const adminAdjust = onCall(ADMIN, async (req) => admin.adjust(db, adminWho(req), req.data ?? {}))

// ---- Scheduled jobs and mail ------------------------------------------------------

/** Shortly after midnight UTC: the day just ended, summed up. */
export const daily = onSchedule({ schedule: '30 0 * * *', timeZone: 'Etc/UTC' }, async () => {
  const r = await runDaily(db, dayBefore(dayOf(Date.now())))
  console.log('daily', JSON.stringify(r))
})

/** Sundays: every account rebuilt from the whole ledger. */
export const reconcileWeekly = onSchedule({ schedule: '0 3 * * 0', timeZone: 'Etc/UTC' }, async () => {
  const problems = await runReconcile(db)
  console.log('reconcile', problems.length ? problems.slice(0, 20) : 'clean')
})

/** The owner's address for alerts and the weekly summary (server/.env: ADMIN_EMAIL). */
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? ''

/** Mondays: the week's summary, mailed. */
export const summaryWeekly = onSchedule({ schedule: '0 8 * * 1', timeZone: 'Etc/UTC' }, async () => {
  if (!ADMIN_EMAIL) return
  const m = await weeklySummary(db)
  await db.collection(MAIL).add({ to: ADMIN_EMAIL, message: m })
})

/** An alert that should be mailed becomes a `mail` document (the Trigger Email extension sends it). */
export const mailAlert = onDocumentCreated('alerts/{id}', async (event) => {
  const a = event.data?.data() as AlertDoc | undefined
  const m = a ? mailFor(a, ADMIN_EMAIL) : null
  if (m) await db.collection(MAIL).doc(a!.id).create(m).catch(() => {}) // once per alert
})
