/**
 * Keeping an account (ONLINE-PLAN.md, "Account linking before the beta"):
 * sign-in stays anonymous, and a player may link Google, Sign in with Apple,
 * Game Center, Play Games or Steam to the SAME account, so its chips and
 * figures follow them to a new phone. Firebase linking keeps the uid; two
 * accounts are never merged, and an account left behind stays as it is.
 *
 * What the server decides here, from what it can trust:
 * - which sign-ins an account has: the Firebase ones from the ID token's
 *   `firebase.identities` (Google signs the token, so the client cannot
 *   claim one it has not linked), Steam from its claim (`steam_claims`,
 *   store.ts), which only the server writes;
 * - whether there is something to lose, which is when the game asks: a
 *   figure owned (the beta tester's Diver above all), chips worth keeping, or
 *   a few sessions' worth of hands. Never for a new account: no wall before
 *   the first hand. Never once something is linked.
 *
 * The apps link through the native Firebase SDK (Game Center and Play Games
 * have no web sign-in), which first needs to be signed in as the same
 * account: `linkToken` mints a custom token for the caller's own uid. A
 * credential that already belongs to another account is that player's other
 * account; `switchToken` turns the native sign-in's proof of it (a Firebase
 * ID token) into a custom token the game signs in with, as Steam's switch
 * does. Browsers link with a popup and switch with the credential itself, no
 * server needed (web/online/keep.ts).
 *
 * The thresholds are PROPOSED (the owner's to change): constants below.
 */
import type { Firestore } from 'firebase-admin/firestore'
import { BETA_FIGURE } from './catalog'
import type { Account } from './ledger'
import { STEAM_CLAIMS } from './store'
import { STATS } from './tables'
import { ACCOUNTS } from './wallet'

export type LinkProvider = 'google' | 'apple' | 'gamecenter' | 'playgames' | 'steam'

/** Firebase's provider ids for the sign-ins a player may link. */
export const FIREBASE_PROVIDERS: Readonly<Record<string, Exclude<LinkProvider, 'steam'>>> = {
  'google.com': 'google',
  'apple.com': 'apple',
  'gc.apple.com': 'gamecenter',
  'playgames.google.com': 'playgames',
}

/** Why the game asks, strongest first. */
export type KeepReason = 'beta' | 'figure' | 'chips' | 'hands'

/** The beta testers' figure (ONLINE-PLAN.md: the Diver), granted by the server (beta.ts). */
export { BETA_FIGURE }
/** Chips worth keeping, wallet and table together: well over the 2,000 the top-up gives back for nothing. PROPOSED. */
export const KEEP_CHIPS = 5000
/** "A few online sessions": hands played, as the server counts them from real hands. PROPOSED. */
export const KEEP_HANDS = 40

/** The sign-ins an ID token says its account has (`firebase.identities`), and Steam's claim. */
export function linkedFrom(token: unknown, steam: boolean): LinkProvider[] {
  const ids = (token as { firebase?: { identities?: unknown } } | undefined)?.firebase?.identities
  const out = new Set<LinkProvider>()
  if (ids && typeof ids === 'object') {
    for (const [id, v] of Object.entries(ids)) {
      const p = FIREBASE_PROVIDERS[id]
      if (p && Array.isArray(v) && v.length) out.add(p)
    }
  }
  if (steam) out.add('steam')
  return [...out].sort()
}

/** What this account would lose with its device, if anything. */
export function keepReason(a: Pick<Account, 'wallet' | 'escrow' | 'owned' | 'closedAt'>, handsPlayed: number): KeepReason | null {
  if (a.closedAt) return null
  const owned = Object.keys(a.owned ?? {})
  if (owned.includes(BETA_FIGURE)) return 'beta'
  if (owned.length) return 'figure'
  const chips = a.wallet + Object.values(a.escrow ?? {}).reduce((n, v) => n + v, 0)
  if (chips >= KEEP_CHIPS) return 'chips'
  if (handsPlayed >= KEEP_HANDS) return 'hands'
  return null
}

/** Whether to ask now: something to lose and nothing linked to find it again by. */
export function askToKeep(a: Pick<Account, 'wallet' | 'escrow' | 'owned' | 'closedAt'>, handsPlayed: number, linked: readonly LinkProvider[]): KeepReason | null {
  return linked.length ? null : keepReason(a, handsPlayed)
}

/** The facts the wallet reply needs beyond the account: hands played and a Steam link. */
export async function keepFacts(db: Firestore, uid: string): Promise<{ hands: number; steam: boolean }> {
  const [stats, claims] = await Promise.all([
    db.collection(STATS).doc(uid).get(),
    db.collection(STEAM_CLAIMS).where('uid', '==', uid).limit(1).get(),
  ])
  const hands = Number(stats.data()?.handsPlayed ?? 0)
  return { hands: Number.isFinite(hands) ? hands : 0, steam: !claims.empty }
}

/** What Firebase Auth says about an ID token (the Admin SDK's verifyIdToken). */
export type Decoded = { uid: string; firebase?: { sign_in_provider?: string } }
export type SwitchReply = { token?: string; error?: string }

/**
 * Switch a device to the account a native sign-in just proved (an ID token
 * from the native Firebase SDK, signed in with one of the linkable
 * providers). The token is the proof: whoever holds it is already signed in
 * as that account, so a custom token for it gives nothing new. Refused for an
 * anonymous or custom sign-in (that proves no linked identity), for the
 * caller's own account, and for a deleted one.
 */
export async function switchTarget(db: Firestore, idToken: unknown, caller: string | null,
  verify: (t: string) => Promise<Decoded>, mint: (uid: string) => Promise<string>): Promise<SwitchReply> {
  if (typeof idToken !== 'string' || idToken.length < 20 || idToken.length > 8192) return { error: 'bad-request' }
  let d: Decoded
  try { d = await verify(idToken) } catch { return { error: 'invalid-token' } }
  if (!FIREBASE_PROVIDERS[d.firebase?.sign_in_provider ?? '']) return { error: 'not-linked' }
  if (d.uid === caller) return { error: 'same-account' }
  const theirs = (await db.collection(ACCOUNTS).doc(d.uid).get()).data() as Account | undefined
  if (theirs?.closedAt) return { error: 'closed' }
  return { token: await mint(d.uid) }
}
