/**
 * Keeping an account: a sign-in linked to THIS online account, so a new
 * phone or computer finds its chips and figures again (ONLINE-PLAN.md,
 * "Account linking before the beta"; the server's side is
 * server/src/links.ts). Firebase linking keeps the uid. Two accounts are
 * never merged: a sign-in that already belongs to another account offers to
 * SWITCH to that one, and the account left behind stays as it is.
 *
 *   web       Google and Sign in with Apple, by popup, linked onto the
 *             anonymous user (linkWithPopup). The switch signs in with the
 *             credential the refusal carries.
 *   ios       Game Center, Apple, and Google (once its URL scheme is in
 *             Info.plist), through the native plugin
 *             @capacitor-firebase/authentication, installed as
 *             capacitor-firebase-authentication: the same alias rule as App
 *             Check's (Swift packages are named by their folder).
 *   android   Play Games, Google and Apple, the same way.
 *   steam     the Steam link (server/src/store.ts): the claim of the Steam
 *             figures is the link, and a Steam account already on another
 *             game account offers the switch.
 *
 * The apps link in the NATIVE Firebase SDK, because Game Center and Play
 * Games have no web sign-in, and a WebView cannot finish Google's or Apple's
 * popup. The native SDK is first signed in as this same account (a custom
 * token from `linkToken`), links there, and signs out; this window's user is
 * then reloaded so its ID token (what the server reads) shows the link. On a
 * refusal the native SDK signs in with the provider, which IS the other
 * account, and the server turns that sign-in's ID token into a custom token
 * for this window (`switchToken`). Native linking is device-only: it needs
 * the app's Firebase config file (web/build.mjs, __NATIVE_FIREBASE__) and
 * each provider set up in the console and the stores (OWNER-TODO.md).
 *
 * Nothing here decides anything: the server says what is linked and when to
 * ask (the wallet reply); this only carries out what the player chose.
 */
import { FirebaseAuthentication } from 'capacitor-firebase-authentication'
import {
  type AuthCredential, type AuthProvider, GoogleAuthProvider, OAuthProvider, browserPopupRedirectResolver,
  linkWithCredential, linkWithPopup, reload, signInWithCredential, signInWithPopup,
} from 'firebase/auth'
import { httpsCallable } from 'firebase/functions'
import type { SwitchReply } from '../../server/src/links'
import { USE_EMULATORS } from './config'
import { type LinkProvider, type Net, existingAccount, firebaseOf, reconnect, switchAccount } from './net'
import { platform } from './platform'

/** web/build.mjs: which native apps carried their Firebase config (and, on iOS, Google's URL scheme). */
declare const __NATIVE_FIREBASE__: { ios: boolean; android: boolean; iosGoogle?: boolean }
const NATIVE = typeof __NATIVE_FIREBASE__ !== 'undefined' ? __NATIVE_FIREBASE__ : { ios: false, android: false, iosGoogle: false }

export const PROVIDER_NAME: Record<LinkProvider, string> = {
  google: 'Google', apple: 'Apple', gamecenter: 'Game Center', playgames: 'Play Games', steam: 'Steam',
}

/**
 * The apps' sign-ins whose setup is DONE and tried on a device (OWNER-TODO.md,
 * "Account linking": the Firebase console, the stores, Xcode and Play). An
 * app offers a sign-in only once it is listed here. One that is not set up
 * fails when tapped, and while online play is tested every tester owns the
 * Diver, so every tester would be asked to keep the account with nothing
 * that works (the owner, 5 December 2026: hide it until they are set up).
 * With none listed, an app shows no ask and no Settings entry. Add each as
 * its setup is finished: Steam once `desktop/steam.json` has the app id.
 * The iPhone's three were listed on 9 December 2026, once its capabilities
 * were on the App ID and Game Center was on in App Store Connect, to be tried
 * on the owner's phone: take out any that fails there until it is fixed.
 */
export const READY: Record<'ios' | 'android' | 'steam', readonly LinkProvider[]> = {
  ios: ['gamecenter', 'apple', 'google'],
  android: [],
  steam: [],
}
const ready = (where: keyof typeof READY, all: LinkProvider[]) => all.filter((p) => READY[where].includes(p))

/**
 * The sign-ins this copy of the game can link, platform's own first. Apple's
 * rule: an iOS app that offers Google offers Sign in with Apple too (list
 * both in READY). An app without its Firebase config offers none, and an app
 * offers only what READY says is set up. The browser is not gated: it is for
 * the emulators (`?idp=`) and not handed to players.
 */
export function providersHere(where = platform()): LinkProvider[] {
  if (where === 'steam') return ready('steam', ['steam'])
  if (where === 'ios') return NATIVE.ios ? ready('ios', ['gamecenter', 'apple', ...(NATIVE.iosGoogle ? ['google' as const] : [])]) : []
  if (where === 'android') return NATIVE.android ? ready('android', ['playgames', 'google', 'apple']) : []
  return ['google', 'apple']
}

/** Why a sign-in could not be linked, as a key the screens word (online-keep.ts). */
export type KeepError =
  | 'email-elsewhere' | 'popup-blocked' | 'not-offered' | 'offline' | 'no-steam' | 'steam-borrowed' | 'failed'

export type KeepOutcome =
  /** Linked to this account. */
  | { done: 'linked' }
  /** There was no account on this device: signed in to the one that sign-in has (or a new one). */
  | { done: 'signed-in' }
  /** That sign-in already plays as another account: offer the switch (switchTo). */
  | { conflict: LinkProvider }
  | { cancelled: true }
  | { error: KeepError }

export type SwitchOutcome = { switched: true } | { cancelled: true } | { error: KeepError }

/** A refusal's credential, kept until the player says whether to switch (web only). */
let pending: { provider: LinkProvider; credential: AuthCredential } | null = null

/** Link `p` to this device's account (or, with none yet, sign in by it). */
export async function keepWith(p: LinkProvider, net?: Net): Promise<KeepOutcome> {
  pending = null
  const where = platform()
  if (p === 'steam') return steamLink(net)
  if (where === 'ios' || where === 'android') return nativeKeep(p)
  return webKeep(p)
}

/** After a conflict: sign this device in as the account that sign-in already has. */
export async function switchTo(p: LinkProvider, net?: Net): Promise<SwitchOutcome> {
  const where = platform()
  if (p === 'steam') return steamSwitch(net)
  if (where === 'ios' || where === 'android') return nativeSwitch(p)
  return webSwitch(p)
}

// ---- Browsers -------------------------------------------------------------------

// The popup's resolver is passed to each call rather than set on Auth in
// net.ts: the apps and the Steam build never open one, and need not load it.
function webProvider(p: LinkProvider): AuthProvider {
  // Apple with no scopes: no name or email is asked for, none is needed.
  return p === 'google' ? new GoogleAuthProvider() : new OAuthProvider('apple.com')
}

/**
 * Against the emulators only (`?emu&idp=NAME`): the Auth emulator's fake ID
 * token for NAME in place of the popup, which the browser pane cannot open
 * (it loads a popup in place of the page). Real Firebase refuses such a token.
 */
function emulatorCredential(p: LinkProvider): AuthCredential | null {
  if (!USE_EMULATORS) return null
  const name = new URLSearchParams(location.search).get('idp')
  if (!name || !/^[\w-]{1,40}$/.test(name)) return null
  const token = JSON.stringify({ sub: `${p}-${name}`, email: `${p}-${name}@example.com`, email_verified: true })
  return p === 'google' ? GoogleAuthProvider.credential(token) : new OAuthProvider('apple.com').credential({ idToken: token })
}

async function webKeep(p: LinkProvider): Promise<KeepOutcome> {
  const { auth } = firebaseOf()
  const fake = emulatorCredential(p)
  try {
    // no await before the popup when the user is already known: a browser may
    // block a popup opened too long after the tap
    const user = auth.currentUser ?? ((await existingAccount()) ? auth.currentUser : null)
    if (!user) {
      await (fake ? signInWithCredential(auth, fake) : signInWithPopup(auth, webProvider(p), browserPopupRedirectResolver))
      reconnect()
      return { done: 'signed-in' }
    }
    await (fake ? linkWithCredential(user, fake) : linkWithPopup(user, webProvider(p), browserPopupRedirectResolver))
    return { done: 'linked' }
  } catch (e: any) {
    if (e?.code === 'auth/credential-already-in-use') {
      // the live refusal carries the credential, so switching needs no second
      // popup; without one (the emulators) the switch asks the provider again
      const credential = (p === 'google' ? GoogleAuthProvider.credentialFromError(e) : OAuthProvider.credentialFromError(e)) ?? fake
      pending = credential ? { provider: p, credential } : null
      return { conflict: p }
    }
    return failure(e)
  }
}

async function webSwitch(p: LinkProvider): Promise<SwitchOutcome> {
  const { auth } = firebaseOf()
  const held = pending?.provider === p ? pending.credential : null
  pending = null
  try {
    if (held) {
      try { await signInWithCredential(auth, held) } catch { await signInWithPopup(auth, webProvider(p), browserPopupRedirectResolver) }
    } else {
      await signInWithPopup(auth, webProvider(p), browserPopupRedirectResolver)
    }
    reconnect()
    return { switched: true }
  } catch (e) {
    const f = failure(e)
    return 'error' in f ? f : { cancelled: true }
  }
}

// ---- The apps (native) -----------------------------------------------------------

type Native = Exclude<LinkProvider, 'steam'>
const NATIVE_LINK: Record<Native, () => Promise<unknown>> = {
  google: () => FirebaseAuthentication.linkWithGoogle(),
  apple: () => FirebaseAuthentication.linkWithApple(),
  gamecenter: () => FirebaseAuthentication.linkWithGameCenter(),
  playgames: () => FirebaseAuthentication.linkWithPlayGames(),
}
const NATIVE_SIGN_IN: Record<Native, () => Promise<unknown>> = {
  google: () => FirebaseAuthentication.signInWithGoogle(),
  apple: () => FirebaseAuthentication.signInWithApple(),
  gamecenter: () => FirebaseAuthentication.signInWithGameCenter(),
  playgames: () => FirebaseAuthentication.signInWithPlayGames(),
}

async function nativeKeep(p: LinkProvider): Promise<KeepOutcome> {
  if (!providersHere().includes(p)) return { error: 'not-offered' }
  const { auth, fns } = firebaseOf()
  if (!(await existingAccount()) || !auth.currentUser) {
    // a new phone: signing in by the provider IS finding the account (or making one)
    const s = await nativeSwitch(p)
    return 'switched' in s ? { done: 'signed-in' } : s
  }
  try {
    const { token } = (await httpsCallable(fns, 'linkToken')({})).data as { token: string }
    await FirebaseAuthentication.signInWithCustomToken({ token })
    await NATIVE_LINK[p as Native]()
  } catch (e: any) {
    if (e?.code === 'auth/credential-already-in-use') return { conflict: p }
    return failure(e)
  } finally {
    await FirebaseAuthentication.signOut().catch(() => {})
  }
  // this window's user and its ID token learn of the link (the server reads it from the token)
  const u = auth.currentUser
  if (u) {
    await reload(u).catch(() => {})
    await u.getIdToken(true).catch(() => {})
  }
  return { done: 'linked' }
}

async function nativeSwitch(p: LinkProvider): Promise<SwitchOutcome> {
  if (!providersHere().includes(p)) return { error: 'not-offered' }
  const { fns } = firebaseOf()
  try {
    await NATIVE_SIGN_IN[p as Native]()
    const { token: idToken } = await FirebaseAuthentication.getIdToken()
    const r = (await httpsCallable(fns, 'switchToken')({ idToken })).data as SwitchReply
    if (!r.token) return { error: 'failed' }
    await switchAccount(r.token)
    return { switched: true }
  } catch (e) {
    const f = failure(e)
    return 'error' in f ? f : { cancelled: true }
  } finally {
    await FirebaseAuthentication.signOut().catch(() => {})
  }
}

// ---- Steam (the desktop build) --------------------------------------------------

type SteamBridge = { steamTicket?: () => Promise<{ ticket: string; kind: string } | null> }
const steamTicket = () => ((window as any).legendsDesktop as SteamBridge | undefined)?.steamTicket?.() ?? Promise.resolve(null)

/** The Steam link is the claim of the Steam figures (store.ts): claiming makes it. */
async function steamLink(net?: Net): Promise<KeepOutcome> {
  if (!net) return { error: 'failed' }
  try {
    const t = await steamTicket()
    if (!t) return { error: 'no-steam' }
    const r = await net.claimSteamItems(t.ticket, t.kind)
    if (r.error === 'steam-claimed-elsewhere') return { conflict: 'steam' }
    if (r.error === 'steam-borrowed') return { error: 'steam-borrowed' }
    if (r.error) return { error: r.error === 'steam-not-configured' ? 'not-offered' : 'failed' }
    return { done: 'linked' }
  } catch { return { error: 'offline' } }
}

async function steamSwitch(net?: Net): Promise<SwitchOutcome> {
  if (!net) return { error: 'failed' }
  try {
    const t = await steamTicket()
    if (!t) return { error: 'no-steam' }
    const r = await net.claimSteamItems(t.ticket, t.kind, true)
    if (!r.token) return { error: 'failed' }
    await switchAccount(r.token)
    return { switched: true }
  } catch { return { error: 'offline' } }
}

// ---- Refusals ---------------------------------------------------------------------

const CANCELLED = new Set([
  'auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled', 'auth/web-context-cancelled',
])

/** A sign-in that did not happen, as the screens word it. */
function failure(e: any): KeepOutcome {
  const code = String(e?.code ?? '')
  const msg = String(e?.message ?? '')
  if (code === 'auth/provider-already-linked') return { done: 'linked' }
  if (CANCELLED.has(code) || /cancel/i.test(msg) || code === '1001' || code === '12501') return { cancelled: true }
  // "one account per email": that address is on another account, by another sign-in
  if (code === 'auth/email-already-in-use' || code === 'auth/account-exists-with-different-credential') return { error: 'email-elsewhere' }
  if (code === 'auth/popup-blocked') return { error: 'popup-blocked' }
  if (code === 'auth/operation-not-allowed' || code === 'UNIMPLEMENTED') return { error: 'not-offered' }
  if (code === 'auth/network-request-failed' || code === 'functions/unavailable') return { error: 'offline' }
  console.warn('keep: not linked', code, msg)
  return { error: 'failed' }
}
