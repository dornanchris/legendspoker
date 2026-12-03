/**
 * Firebase App Check: every call to the server carries a short-lived token
 * proving it comes from a genuine copy of the game, not from a script that
 * copied the public web config (config.ts). The server counts the tokens,
 * and refuses calls without one once it enforces (server/src/appcheck.ts,
 * ENFORCE_APP_CHECK).
 *
 *   ios, android  the platform's own attestation, through the native plugin
 *                 @capacitor-firebase/app-check: App Attest (DeviceCheck on
 *                 iOS 13 and older), Play Integrity. Only when the build
 *                 found that platform's Firebase config file (web/build.mjs,
 *                 __NATIVE_FIREBASE__): without it, Firebase on iOS stops
 *                 the app the moment App Check is asked for.
 *                 Installed under the alias capacitor-firebase-app-check
 *                 (package.json): Swift packages are named by their folder,
 *                 and node_modules/@capacitor-firebase/app-check would be
 *                 "app-check", the name of Google's own package that the
 *                 Firebase SDK depends on, and Xcode refuses the pair.
 *   steam         a desktop app has no attestation, so the server mints a
 *                 token after Steam confirms a ticket (appCheckSteam):
 *                 owning the game on Steam is the proof.
 *   web           reCAPTCHA Enterprise, once APP_CHECK_WEB_KEY is set.
 *
 * Off against the emulators (`?emu`), which never enforce. A test build
 * made with APPCHECK_DEBUG=1 uses debug tokens on every platform: the token
 * is printed (the browser's console, Xcode, logcat) to be registered in the
 * Firebase console. Never ship one.
 *
 * Nothing here can stop play: a token that cannot be had is simply not
 * sent (the Firebase SDK leaves the header off), and while the server only
 * monitors, the call goes through as before.
 */
import { FirebaseAppCheck } from 'capacitor-firebase-app-check'
import { type FirebaseApp, getApps, initializeApp } from 'firebase/app'
import { type AppCheckToken, CustomProvider, ReCaptchaEnterpriseProvider, initializeAppCheck } from 'firebase/app-check'
import { getFunctions, httpsCallable } from 'firebase/functions'
import type { Platform } from '../../server/src/catalog'
import { APP_CHECK_WEB_KEY, PROJECT, REGION, USE_EMULATORS } from './config'

/** web/build.mjs: APPCHECK_DEBUG=1 (a test build: debug tokens). */
declare const __APPCHECK_DEBUG__: boolean
/** web/build.mjs: which native apps carried their Firebase config when this bundle was built. */
declare const __NATIVE_FIREBASE__: { ios: boolean; android: boolean }

const DEBUG = typeof __APPCHECK_DEBUG__ !== 'undefined' && __APPCHECK_DEBUG__
const NATIVE = typeof __NATIVE_FIREBASE__ !== 'undefined' ? __NATIVE_FIREBASE__ : { ios: false, android: false }

export type AppCheckMode = 'off' | 'debug' | 'native' | 'steam' | 'recaptcha'

/** How this copy of the game proves itself, if it can. */
export function appCheckMode(where: Platform): AppCheckMode {
  if (USE_EMULATORS) return 'off'
  // The native plugin has a debug provider of its own (debug: DEBUG below).
  if (where === 'ios' || where === 'android') return NATIVE[where] ? 'native' : 'off'
  if (DEBUG) return 'debug'
  if (where === 'steam') return 'steam'
  return APP_CHECK_WEB_KEY ? 'recaptcha' : 'off'
}

/** Start App Check on this Firebase app, before anything else uses it. */
export function startAppCheck(app: FirebaseApp, where: Platform): AppCheckMode {
  const mode = appCheckMode(where)
  if (mode === 'off') return mode
  try {
    if (mode === 'debug') (self as any).FIREBASE_APPCHECK_DEBUG_TOKEN = true
    initializeAppCheck(app, { provider: providerFor(mode), isTokenAutoRefreshEnabled: true })
    return mode
  } catch (e) {
    console.warn('App Check did not start:', e)
    return 'off'
  }
}

function providerFor(mode: AppCheckMode) {
  if (mode === 'recaptcha') return new ReCaptchaEnterpriseProvider(APP_CHECK_WEB_KEY)
  if (mode === 'native') return new CustomProvider({ getToken: nativeToken })
  if (mode === 'steam') return new CustomProvider({ getToken: steamToken })
  // Debug: the SDK exchanges its debug token and never asks the provider.
  return new CustomProvider({ getToken: () => Promise.reject(new Error('debug tokens only')) })
}

let nativeReady: Promise<void> | null = null

/** The platform's attestation, by the native Firebase SDK (it caches and renews the token itself). */
async function nativeToken(): Promise<AppCheckToken> {
  nativeReady ??= FirebaseAppCheck.initialize({ debug: DEBUG, isTokenAutoRefreshEnabled: true })
    .catch((e) => { nativeReady = null; throw e })
  await nativeReady
  const t = await FirebaseAppCheck.getToken()
  return { token: t.token, expireTimeMillis: t.expireTimeMillis ?? Date.now() + 30 * 60e3 }
}

type SteamBridge = { steamTicket?: () => Promise<{ ticket: string; kind: string } | null> }

/**
 * A token minted by the server from a Steam ticket (desktop/steam.cjs). Asked
 * through a Firebase app of its own without App Check, or asking for a token
 * would first want a token.
 */
async function steamToken(): Promise<AppCheckToken> {
  const t = await ((window as any).legendsDesktop as SteamBridge | undefined)?.steamTicket?.()
  if (!t) throw new Error('no Steam ticket (is Steam running?)')
  const app = getApps().find((a) => a.name === 'appcheck-steam') ?? initializeApp(PROJECT, 'appcheck-steam')
  const r = (await httpsCallable(getFunctions(app, REGION), 'appCheckSteam')(t)).data as { token?: string; expireTimeMillis?: number; error?: string }
  if (!r.token || !r.expireTimeMillis) throw new Error(`no App Check token: ${r.error ?? 'refused'}`)
  return { token: r.token, expireTimeMillis: r.expireTimeMillis }
}
