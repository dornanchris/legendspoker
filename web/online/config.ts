/**
 * Where online play connects.
 *
 * Until the real Firebase project exists (ONLINE-PLAN.md, Phase B: the
 * owner), the game talks to the local emulators under the demo project,
 * which needs no account and costs nothing:
 *
 *   cd server && npm run emulators        (this machine only)
 *   cd server && npm run emulators:lan    (phones on the same Wi-Fi too)
 *
 * The emulators are looked for on the host that served the page (so a
 * phone opening http://<this Mac's address>:5173 finds them on this Mac),
 * or on 127.0.0.1 when the page came from disk or the app. `?emu=HOST`
 * overrides that.
 *
 * When the real project exists: put its web config in REAL_PROJECT and set
 * USE_EMULATORS to false. A web config is not a secret (it names the
 * project); the security rules and the functions are what protect it.
 */
export const REAL_PROJECT = null as null | {
  apiKey: string
  authDomain: string
  projectId: string
  appId: string
}

export const USE_EMULATORS = REAL_PROJECT === null

/**
 * The game's public pages (privacy policy, terms, support, deleting an
 * account): server/site/ on Firebase Hosting. Null until the real project
 * exists; the About screen then leaves the links out.
 */
export const SITE_URL: string | null = REAL_PROJECT ? `https://${(REAL_PROJECT as { projectId: string }).projectId}.web.app` : null

export const DEMO_PROJECT = {
  apiKey: 'demo-key',
  authDomain: 'demo-legendspoker.firebaseapp.com',
  projectId: 'demo-legendspoker',
  appId: 'demo-app',
}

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
