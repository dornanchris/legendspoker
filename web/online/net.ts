/**
 * The game's side of online play: sign-in, the server's calls, and live
 * reads of the table and the player's own cards. Nothing here decides
 * anything. The client states intents and draws what the server writes
 * (ONLINE-PLAN.md: the server decides; clients send intents only).
 *
 * Sign-in is anonymous: a Firebase account per device, kept across
 * launches. Linking Google, Apple, Game Center, Play Games or Steam to it
 * (keep.ts) keeps the same account and its chips on a new device.
 *
 * Every call also carries an App Check token where this copy of the game
 * can get one (appcheck.ts): the server's proof the call is from the game.
 */
import { type FirebaseApp, getApps, initializeApp } from 'firebase/app'
import {
  type Auth, browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence,
  inMemoryPersistence, initializeAuth, onAuthStateChanged, signInAnonymously, signInWithCustomToken, signOut,
} from 'firebase/auth'
import { type Firestore, connectFirestoreEmulator, doc, getFirestore, onSnapshot } from 'firebase/firestore'
import { type Functions, connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions'
import type { Intent } from '../../server/src/hand'
import type { KeepReason, LinkProvider } from '../../server/src/links'
import type { PrivateCards, Reply, TableDoc } from '../../server/src/tables'
import { startAppCheck } from './appcheck'
import { EMULATOR_PORTS, PROJECT, REGION, USE_EMULATORS, emulatorHost, playerSlot } from './config'
import { platform } from './platform'
import { noteWallet } from './remind'

export type { KeepReason, LinkProvider, PrivateCards, TableDoc }

export type WalletView = {
  wallet: number; atTables: number; debt: number; toppedUp: number; nextTopUp: number
  /** Catalogue ids owned beyond the Stranger, and the figure chosen. */
  owned: string[]; figure: string; catalog: number
  /** Online play is being tested (server/src/testing.ts): every figure may be
   *  worn, and "Add 2,000 chips" is offered. */
  testing?: boolean
  /** The chip store (server/src/stakes.ts): 'closed' until payments are wired
   *  up; 'testing' while online play is tested, when packs are free. */
  chipStore?: 'testing' | 'closed'
  /** The table this account still sits at, if any: a seat left behind by a
   *  closed app, which the game gives up rather than offering back. */
  seatedAt?: string | null
  /** The sign-ins this account can be found again by (server/src/links.ts). */
  linked: LinkProvider[]
  /** Why the game should offer to keep this account now, or null: nothing
   *  to lose, or something is already linked. The server decides. */
  ask: KeepReason | null
}

/** How the player sits down: their Stranger's colour and the first name they
 *  signed the invitation with (cosmetic; the server cleans the name). */
export type SeatAs = { colour?: string; name?: string }
export type BuyReply = { error?: string; owned: string[]; wallet: number; replayed?: boolean }
export type ChipsReply = { error?: string; wallet?: number; chips?: number }

export type Net = {
  uid: string
  wallet(): Promise<WalletView>
  /** Quick play at a stake (server/src/stakes.ts; none: the 2,000 stake). */
  quickSeat(as: SeatAs, stake?: string): Promise<Reply>
  /** A private table at a stake: its friends pay the same buy-in. */
  createPrivate(as: SeatAs, stake?: string): Promise<Reply>
  joinPrivate(code: string, as: SeatAs): Promise<Reply>
  /** Busted, the seat still held: buy back in for the table's buy-in. */
  rebuy(tableId: string): Promise<Reply>
  /** A chip pack. Disconnected: free while online play is tested, else refused ('store-closed'). */
  buyChips(pack: string): Promise<ChipsReply>
  /** While online play is tested: 2,000 chips into the wallet. */
  addTestChips(): Promise<{ error?: string; wallet: number }>
  /** Wake the table functions up before they are needed (no cold start on the first move). */
  warm(): void
  /** The server's clock, as near as this device can tell (from the replies' `at`). */
  serverNow(): number
  /** Buy a figure with chips (the server checks the price and charges once). */
  buy(item: string): Promise<BuyReply>
  /** Sit down as this figure from now on (owned and wearable here). */
  chooseFigure(figure: string): Promise<{ error?: string; figure: string }>
  /** The Steam edition's figures, from a Steam ticket the desktop shell gets (server/src/store.ts). */
  claimSteamItems(ticket: string, kind: string, switchTo?: boolean): Promise<{ granted?: string[]; error?: string; token?: string }>
  /** A sign-in token for this same account, for the apps' native linking (keep.ts). */
  linkToken(): Promise<{ token: string }>
  /** Anonymous play statistics (web/online/telemetry.ts). */
  track(events: { name: string; props: Record<string, string | number> }[]): Promise<{ counted: number }>
  act(tableId: string, intent: Omit<Intent, 'requestId'>): Promise<Reply>
  tick(tableId: string): Promise<Reply>
  /** This player's screen is open at the table (every 20 s; a player not heard
   *  from for 90 s is taken off: server/src/tables.ts ABSENT_MS). Also a tick. */
  here(tableId: string): Promise<Reply>
  leave(tableId: string): Promise<Reply>
  watchTable(tableId: string, on: (t: TableDoc | null) => void): () => void
  watchCards(tableId: string, on: (c: PrivateCards | null) => void): () => void
}

/** A request id the server accepts ([A-Za-z0-9_-]). getRandomValues works
 *  on plain http too, where a phone on the local network opens the game. */
export function requestId(): string {
  const b = new Uint8Array(16)
  crypto.getRandomValues(b)
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
}

let connecting: Promise<Net> | null = null

/** Sign in (once per window) and hand back the calls. */
export function connect(): Promise<Net> {
  return (connecting ??= open().catch((e) => { connecting = null; throw e }))
}

type Firebase = { app: FirebaseApp; auth: Auth; db: Firestore; fns: Functions }
let firebase: Firebase | null = null

/** Firebase for this window, once: no sign-in yet. */
function init(): Firebase {
  if (firebase) return firebase
  const slot = playerSlot()
  const name = slot === '1' ? '[DEFAULT]' : `player-${slot}`
  const app: FirebaseApp = getApps().find((a) => a.name === name) ?? initializeApp(PROJECT, name)
  startAppCheck(app, platform()) // first: Auth, Firestore and Functions then send its tokens
  const auth: Auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence] })
  const db = getFirestore(app)
  const fns = getFunctions(app, REGION)
  if (USE_EMULATORS) {
    const host = emulatorHost()
    connectAuthEmulator(auth, `http://${host}:${EMULATOR_PORTS.auth}`, { disableWarnings: true })
    connectFirestoreEmulator(db, host, EMULATOR_PORTS.firestore)
    connectFunctionsEmulator(fns, host, EMULATOR_PORTS.functions)
  }
  return (firebase = { app, auth, db, fns })
}

/** The account kept on this device from an earlier launch, if any. */
function known(auth: Auth): Promise<string | null> {
  return new Promise((resolve) => {
    const stop = onAuthStateChanged(auth, (u) => { stop(); resolve(u?.uid ?? null) })
  })
}

/** The online account this device has, WITHOUT making one (Settings asks before offering deletion). */
export async function existingAccount(): Promise<string | null> {
  return known(init().auth)
}

/** This window's Auth and Functions, for keep.ts (linking and switching). No sign-in is made. */
export function firebaseOf(): { auth: Auth; fns: Functions } {
  const { auth, fns } = init()
  return { auth, fns }
}

/** The next connect() signs in afresh: this device is now another account (keep.ts). */
export function reconnect(): void {
  connecting = null
}

/**
 * Delete this device's online account (server/src/account.ts): its chips
 * and figures are gone for good and the sign-in is deleted. Refused while
 * seated at a table. Signs this device out after.
 */
export async function deleteAccount(): Promise<{ error?: string; deleted?: boolean }> {
  const { auth, fns } = init()
  if (!(await known(auth))) return { error: 'no-account' }
  const r = (await httpsCallable(fns, 'deleteAccount')({ confirm: 'DELETE' })).data as { error?: string; deleted?: boolean }
  if (r.deleted) { await signOut(auth); connecting = null }
  return r
}

/**
 * Sign this device in as another account, by a token the server minted for
 * it (a Steam link found the player's own account). The account left behind
 * stays as it is; nothing is merged.
 */
export async function switchAccount(token: string): Promise<void> {
  await signInWithCustomToken(init().auth, token)
  connecting = null
}

async function open(): Promise<Net> {
  const { auth, db, fns } = init()
  // An account kept from an earlier launch, or a new anonymous one.
  const uid = (await known(auth)) ?? (await signInAnonymously(auth)).user.uid

  // How far this device's clock is from the server's: each table reply says
  // when the server answered, and the request's midpoint is when that was
  // here. The smallest round trip seen is the best measure.
  let skew = 0
  let bestTrip = Infinity
  const call = <T>(fn: string) => async (data: unknown): Promise<T> => {
    const sent = Date.now()
    const out = (await httpsCallable(fns, fn)(data)).data as T
    const back = Date.now()
    const at = (out as { at?: unknown } | null)?.at
    if (typeof at === 'number' && back - sent <= bestTrip * 1.5 + 50) {
      bestTrip = Math.min(bestTrip, back - sent)
      skew = at - (sent + back) / 2
    }
    return out
  }
  const seatArgs = (as: SeatAs) => ({ colour: as.colour, name: as.name, platform: platform(), requestId: requestId() })
  return {
    uid,
    // every read keeps the top-up reminder current (remind.ts)
    wallet: () => call<WalletView>('wallet')({}).then((w) => { noteWallet(w); return w }),
    quickSeat: (as, stake) => call<Reply>('quickSeat')({ ...seatArgs(as), stake }),
    createPrivate: (as, stake) => call<Reply>('createPrivate')({ ...seatArgs(as), stake }),
    joinPrivate: (code, as) => call<Reply>('joinPrivate')({ code, ...seatArgs(as) }),
    rebuy: (tableId) => call<Reply>('rebuy')({ tableId, requestId: requestId() }),
    buyChips: (pack) => call<ChipsReply>('buyChips')({ pack, requestId: requestId() }),
    addTestChips: () => call<{ error?: string; wallet: number }>('addTestChips')({ requestId: requestId() }),
    warm: () => {
      for (const fn of ['act', 'tick', 'quickSeat', 'createPrivate', 'joinPrivate']) void call(fn)({ warm: true }).catch(() => {})
    },
    serverNow: () => Date.now() + skew,
    buy: (item) => call<BuyReply>('buy')({ item }),
    chooseFigure: (figure) => call<{ error?: string; figure: string }>('chooseFigure')({ figure, platform: platform() }),
    track: (events) => call<{ counted: number }>('track')({ events, platform: platform() }),
    linkToken: () => call<{ token: string }>('linkToken')({}),
    claimSteamItems: (ticket, kind, switchTo) => call<{ granted?: string[]; error?: string; token?: string }>('claimSteamItems')({ ticket, kind, switch: !!switchTo }),
    act: (tableId, intent) => call<Reply>('act')({ tableId, ...intent, requestId: requestId() }),
    tick: (tableId) => call<Reply>('tick')({ tableId }),
    here: (tableId) => call<Reply>('tick')({ tableId, here: true }),
    leave: (tableId) => call<Reply>('leave')({ tableId, requestId: requestId() }),
    watchTable: (tableId, on) =>
      onSnapshot(doc(db, 'tables', tableId), (s) => on(s.exists() ? (s.data() as TableDoc) : null), () => on(null)),
    watchCards: (tableId, on) =>
      onSnapshot(doc(db, 'tables', tableId, 'private', uid), (s) => on(s.exists() ? (s.data() as PrivateCards) : null), () => on(null)),
  }
}
