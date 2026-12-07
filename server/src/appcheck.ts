/**
 * Firebase App Check: calls from genuine copies of the game only.
 *
 * The web config in the game (web/online/config.ts) is public by design, so
 * anyone can call the functions from a script: sign up anonymously by the
 * thousand and farm the 2,000-chip opening grant, say. App Check makes every
 * call carry a short-lived token that the platform vouches for: App Attest
 * on iOS, Play Integrity on Android, reCAPTCHA Enterprise in a browser, and
 * on Steam a token minted here from a Steam ticket (`steamAppCheck`), since
 * a desktop app has no attestation of its own (web/online/appcheck.ts).
 *
 * ONE SWITCH, `ENFORCE_APP_CHECK`. While it is false the server only
 * MONITORS: a token is checked when sent (firebase-functions does it before
 * our code runs) and counted, never required. Counted twice over: the
 * functions' own logs record every call's verdict (OWNER-TODO.md has the
 * query), and `track` counts each day's players whose calls carried a
 * valid token, by platform, beside the day's active players
 * (`appcheck_<platform>` against `active_<platform>` in daily_metrics; the
 * admin page shows both). When every current build's players show up as
 * valid, set it to true and deploy: every player function then refuses a
 * call without a valid token.
 *
 * Never enforced, whatever the switch says:
 * - the admin page's functions: the admin claim already guards them (with a
 *   second factor if admin.ts asks for one), and an App Check hiccup must
 *   never lock the owner out;
 * - `appCheckSteam`, which is how the Steam build GETS a token, so it
 *   cannot require one (the Steam ticket is its proof);
 * - the local emulators, which the game reaches without App Check (`?emu`).
 *
 * Firestore and Authentication have switches of their own, in the Firebase
 * console (App Check > APIs): not flipped from here (OWNER-TODO.md).
 */
import type { CallableOptions } from 'firebase-functions/v2/https'
import { type SteamVerifier, validTicket } from './store'

/** THE switch: false monitors, true enforces. One line, then deploy. */
export const ENFORCE_APP_CHECK = false

const EMULATED = process.env.FUNCTIONS_EMULATOR === 'true'

/** Every function a player's game calls. */
export const PLAYER: CallableOptions = { enforceAppCheck: ENFORCE_APP_CHECK && !EMULATED }
/** The admin page's functions (the admin claim; admin.ts says whether a second factor too). */
export const ADMIN: CallableOptions = { enforceAppCheck: false }
/** `appCheckSteam`: the way a token is had, so never one to ask for one. */
export const OPEN: CallableOptions = { enforceAppCheck: false }

/**
 * How long a Steam build's token lasts. The game asks for a fresh one
 * shortly before it runs out (Firebase allows 30 minutes to 7 days); an
 * hour, Firebase's own default, keeps a leaked token short-lived for the
 * price of one Steam check an hour per player.
 */
export const STEAM_TOKEN_TTL_MS = 60 * 60e3

export type SteamToken = { token?: string; expireTimeMillis?: number; error?: string }
/** Mints an App Check token for a Firebase app id (the Admin SDK's createToken, in index.ts). */
export type Mint = (appId: string, ttlMillis: number) => Promise<{ token: string; ttlMillis: number }>

/**
 * An App Check token for the Steam build, from a Steamworks Web API ticket
 * (desktop/steam.cjs). Steam is asked whether the ticket is real and the
 * account owns the game; a family-shared copy is still a genuine copy and
 * gets one (it is only refused the Steam FIGURES, store.ts). The token is
 * for the desktop build's own Firebase app (`appId`: DESKTOP_FIREBASE_APP_ID
 * in server/.env), so its calls read apart from the browser's.
 *
 * Refused until Steam is set up (STEAM_APP_ID, STEAM_WEB_API_KEY) and the
 * desktop app id is known: the Steam build then sends no token, which is
 * fine while the server only monitors (and why it must not enforce before).
 */
export async function steamAppCheck(ticket: unknown, kindRaw: unknown, verify: SteamVerifier | null, appId: string, mint: Mint, now = Date.now()): Promise<SteamToken> {
  if (!verify || !appId) return { error: 'steam-not-configured' }
  if (!validTicket(ticket)) return { error: 'bad-request' }
  const o = await verify(ticket, kindRaw === 'session' ? 'session' : 'webapi')
  if (!o || !/^\d{1,20}$/.test(o.steamId)) return { error: 'steam-invalid' }
  if (!o.owns) return { error: 'steam-not-owned' }
  const t = await mint(appId, STEAM_TOKEN_TTL_MS)
  return { token: t.token, expireTimeMillis: now + t.ttlMillis }
}
