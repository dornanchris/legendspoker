/**
 * Where online play connects.
 *
 * The real project, legends-poker (made 2 December 2026), unless the page
 * was opened with `?emu`: then the local emulators under the demo project,
 * which need no account and cost nothing, for development:
 *
 *   cd server && npm run emulators        (this machine only)
 *   cd server && npm run emulators:lan    (phones on the same Wi-Fi too)
 *
 * With `?emu` the emulators are looked for on the host that served the page
 * (so a phone opening http://<this Mac's address>:5173/?emu finds them on
 * this Mac), or on 127.0.0.1 when the page came from disk; `?emu=HOST`
 * names the host.
 *
 * A web config is not a secret (it names the project); the security rules,
 * the functions and App Check (appcheck.ts) are what protect it.
 */
export const REAL_PROJECT = {
  apiKey: 'AIzaSyA8QJuHxiA4jRD822dobkTfLyTl_aE8EM4',
  authDomain: 'legends-poker.firebaseapp.com',
  projectId: 'legends-poker',
  storageBucket: 'legends-poker.firebasestorage.app',
  messagingSenderId: '669297044315',
  appId: '1:669297044315:web:7b52a9c4c825bd921d087e',
}

export const DEMO_PROJECT = {
  apiKey: 'demo-key',
  authDomain: 'demo-legendspoker.firebaseapp.com',
  projectId: 'demo-legendspoker',
  appId: 'demo-app',
}

/**
 * App Check in a browser (appcheck.ts, and the admin page): the reCAPTCHA
 * Enterprise site key, a score-based Web key listing the domains the game
 * or the admin page is served from (never localhost). Public, like the
 * config above. Empty until it is made (OWNER-TODO.md): a browser then sends
 * no App Check token. The apps and the Steam build do not use it.
 */
export const APP_CHECK_WEB_KEY = ''

export const USE_EMULATORS = typeof location !== 'undefined' && new URLSearchParams(location.search).has('emu')

/** The project this page talks to. */
export const PROJECT = USE_EMULATORS ? DEMO_PROJECT : REAL_PROJECT

/**
 * The game's public pages (privacy policy, terms, support, deleting an
 * account): server/site/ on Firebase Hosting.
 */
export const SITE_URL = `https://${REAL_PROJECT.projectId}.web.app`

export const EMULATOR_PORTS = { auth: 9099, firestore: 8080, functions: 5001 }
export const REGION = 'us-central1'

export function emulatorHost(): string {
  const asked = new URLSearchParams(location.search).get('emu')
  if (asked) return asked
  return location.protocol.startsWith('http') && location.hostname ? location.hostname : '127.0.0.1'
}

/**
 * Which local player this window is (`?player=2`): each gets its own
 * sign-in, so two windows on one machine can sit at one table. Testing only;
 * one player per device otherwise.
 */
export function playerSlot(): string {
  const p = new URLSearchParams(location.search).get('player')
  return p && /^[A-Za-z0-9]{1,8}$/.test(p) ? p : '1'
}
