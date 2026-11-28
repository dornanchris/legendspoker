/**
 * The Cloud Functions: thin wrappers that check who is asking and the shape
 * of what they ask, then hand over to wallet.ts and tables.ts, where the
 * rules live. A client never moves chips or cards by asking to: it states
 * an intent, the server decides.
 *
 *   wallet     balances; opens the account and applies the top-up when due
 *   quickSeat  sit at the fullest quick-play table with a free chair, or open one
 *   createPrivate  open a private table (real chips) and get its join code
 *   joinPrivate    sit at a private table by its code
 *   act        fold / check / call / bet / raise in the current hand
 *   tick       let time move on: an expired turn, the next deal, cash-outs
 *   leave      stand up (at once between hands, else when the hand settles)
 *   sweep      every 5 minutes: tick tables nobody is watching
 */
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { setGlobalOptions } from 'firebase-functions/v2'
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import type { Action, Intent } from './hand'
import { CATALOG_VERSION, DEFAULT_FIGURE } from './catalog'
import { escrowTotal, nextReset, validId } from './ledger'
import { claimSteam, steamWebApi } from './store'
import { actAt, createPrivate as startPrivate, dueTables, joinPrivate as joinByCode, leaveAt, quickSeat as seatAt, tickAt } from './tables'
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

export const wallet = onCall(async (req) => {
  const uid = who(req)
  const now = Date.now()
  const r = await perform(db, uid, { kind: 'wallet' }, now)
  const granted = r.entries.filter((e) => e.kind === 'opening' || e.kind === 'topup')
  return {
    wallet: r.account.wallet,
    atTables: escrowTotal(r.account),
    debt: r.account.debt,
    toppedUp: granted.reduce((n, e) => n + e.amount, 0),
    nextTopUp: nextReset(now),
    owned: Object.keys(r.account.owned ?? {}),
    figure: r.account.figure ?? DEFAULT_FIGURE,
    catalog: CATALOG_VERSION,
  }
})

/** Buy a figure with chips: one transaction, never charged twice (ledger.ts). */
export const buy = onCall(async (req) => {
  const uid = who(req)
  const r = await perform(db, uid, { kind: 'purchase', item: id(req.data?.item, 'item') })
  return { error: r.error, owned: Object.keys(r.account.owned ?? {}), wallet: r.account.wallet, replayed: r.replayed }
})

/** Choose the figure to sit down as, from those owned and wearable here. */
export const chooseFigure = onCall(async (req) => {
  const uid = who(req)
  const r = await perform(db, uid, { kind: 'figure', figure: id(req.data?.figure, 'figure'), platform: String(req.data?.platform ?? 'web') })
  return { error: r.error, figure: r.account.figure ?? DEFAULT_FIGURE }
})

/**
 * The Steam characters, from a Steamworks session ticket. Refused until the
 * Steam app exists: STEAM_APP_ID and STEAM_WEB_API_KEY (the publisher key,
 * bound as a secret) must both be set.
 */
export const claimSteamItems = onCall(async (req) => {
  const uid = who(req)
  const appId = process.env.STEAM_APP_ID ?? '', key = process.env.STEAM_WEB_API_KEY ?? ''
  return claimSteam(db, uid, req.data?.ticket, appId && key ? steamWebApi(appId, key) : null)
})

export const quickSeat = onCall(async (req) => {
  const uid = who(req)
  return seatAt(db, uid, id(req.data?.requestId, 'requestId'), Date.now(), req.data?.colour, req.data?.platform)
})

export const createPrivate = onCall(async (req) => {
  const uid = who(req)
  return startPrivate(db, uid, id(req.data?.requestId, 'requestId'), Date.now(), req.data?.colour, req.data?.platform)
})

export const joinPrivate = onCall(async (req) => {
  const uid = who(req)
  if (typeof req.data?.code !== 'string' || req.data.code.length > 12) throw new HttpsError('invalid-argument', 'code')
  return joinByCode(db, uid, req.data.code, id(req.data?.requestId, 'requestId'), Date.now(), req.data?.colour, req.data?.platform)
})

export const act = onCall(async (req) => {
  const uid = who(req)
  const d = req.data ?? {}
  if (typeof d.handId !== 'string' || d.handId.length > 80) throw new HttpsError('invalid-argument', 'handId')
  if (!ACTIONS.includes(d.action)) throw new HttpsError('invalid-argument', 'action')
  if (!Number.isSafeInteger(d.expectedVersion) || d.expectedVersion < 0) throw new HttpsError('invalid-argument', 'expectedVersion')
  if (d.amount !== undefined && typeof d.amount !== 'number') throw new HttpsError('invalid-argument', 'amount')
  const intent: Intent = { handId: d.handId, action: d.action, expectedVersion: d.expectedVersion, requestId: id(d.requestId, 'requestId') }
  if (d.amount !== undefined) intent.amount = d.amount
  return actAt(db, uid, id(d.tableId, 'tableId'), intent)
})

export const tick = onCall(async (req) => {
  who(req)
  return tickAt(db, id(req.data?.tableId, 'tableId'))
})

export const leave = onCall(async (req) => {
  const uid = who(req)
  return leaveAt(db, uid, id(req.data?.tableId, 'tableId'), id(req.data?.requestId, 'requestId'))
})

export const sweep = onSchedule('every 5 minutes', async () => {
  for (const tableId of await dueTables(db)) {
    try { await tickAt(db, tableId) } catch (e) { console.error(`sweep: ${tableId}`, e) }
  }
})
