/**
 * Entitlements that are not bought with chips: the Steam characters. Owning
 * the Steam game grants the Card Shark and the Leprechaun; buying it inside
 * the launch window also grants the Phantom (open decision 5: the window).
 *
 * Ownership is checked with Steam, by the server, from a session ticket the
 * Steam build gets from Steamworks (never from anything the client claims).
 * One Steam account grants one game account: the claim is recorded by Steam
 * id, so a single purchase cannot dress every anonymous account a player makes.
 * A family-shared (borrowed) copy grants nothing.
 *
 * The claim is also the account's LINK to Steam (Phase B: platform
 * identities linked explicitly, never merged): on another computer, the same
 * Steam account finds its game account taken by that link, and the player
 * may switch to it (`switchTo`), signing in with a custom token for the
 * linked account. Nothing is merged; the account they leave stays as it is.
 *
 * Chip purchases live in ledger.ts (`purchase`), where the chips move.
 */
import type { Firestore } from 'firebase-admin/firestore'
import { CATALOG, CATALOG_VERSION, type Item, type Owned } from './catalog'
import type { Account } from './ledger'
import { ACCOUNTS } from './wallet'

export const STEAM_CLAIMS = 'steam_claims'
export const GRANTS = 'grants'

/**
 * The launch bonus window for the Phantom, ms since the epoch, [from, until).
 * Null until the owner settles it (open decision 5): no Phantom is granted.
 */
export const PHANTOM_WINDOW: readonly [number, number] | null = null

/** What Steam says about the player who sent a ticket. */
export type SteamOwnership = { steamId: string; ownerSteamId: string; owns: boolean; purchasedAt: number | null }
/** Checks a Steamworks ticket with Steam; null when it is not valid. */
export type SteamVerifier = (ticket: string, kind: TicketKind) => Promise<SteamOwnership | null>
/** 'webapi': GetAuthTicketForWebApi(STEAM_IDENTITY), what desktop/steam.cjs sends; 'session': an older session ticket. */
export type TicketKind = 'webapi' | 'session'
/** The identity the Steam build asks its Web API ticket for (desktop/steam.cjs IDENTITY). */
export const STEAM_IDENTITY = 'legendspoker'
/** A Steamworks ticket as the desktop build sends it: hex. */
export const validTicket = (t: unknown): t is string => typeof t === 'string' && /^[0-9A-Fa-f]{16,4096}$/.test(t)

/** The items a verified Steam owner is granted. */
export function steamItems(o: SteamOwnership): Item[] {
  if (!o.owns || o.ownerSteamId !== o.steamId) return []
  const inWindow = !!PHANTOM_WINDOW && o.purchasedAt !== null && o.purchasedAt >= PHANTOM_WINDOW[0] && o.purchasedAt < PHANTOM_WINDOW[1]
  return CATALOG.filter((i) => i.source === 'steam' || (i.source === 'steam_bonus' && inWindow))
}

export type ClaimReply = { granted?: string[]; error?: string; token?: string }
export type ClaimOptions = {
  /** Switch this device to the game account the Steam account is linked to. */
  switchTo?: boolean
  /** A custom sign-in token for an account (Firebase Auth, in index.ts). */
  mint?: (uid: string) => Promise<string>
}

/**
 * Grant the Steam items this ticket proves. Idempotent: items already owned
 * are left as they are, and a claim repeated from the same account grants
 * nothing new. Each grant writes an audit record beside the entitlement.
 */
export async function claimSteam(db: Firestore, uid: string, ticket: unknown, verify: SteamVerifier | null, now = Date.now(), kindRaw: unknown = 'webapi', opts: ClaimOptions = {}): Promise<ClaimReply> {
  if (!verify) return { error: 'steam-not-configured' }
  if (!validTicket(ticket)) return { error: 'bad-request' }
  const o = await verify(ticket, kindRaw === 'session' ? 'session' : 'webapi')
  if (!o) return { error: 'steam-invalid' }
  if (!o.owns) return { error: 'steam-not-owned' }
  if (o.ownerSteamId !== o.steamId) return { error: 'steam-borrowed' }
  if (!/^\d{1,20}$/.test(o.steamId)) return { error: 'steam-invalid' }
  const items = steamItems(o)
  if (opts.switchTo) {
    const claim = await db.collection(STEAM_CLAIMS).doc(o.steamId).get()
    const other = claim.exists ? (claim.data()!.uid as string) : null
    if (!other || other === uid) return { error: 'nothing-to-switch' }
    const theirs = (await db.collection(ACCOUNTS).doc(other).get()).data() as Account | undefined
    if (!theirs || theirs.closedAt || !opts.mint) return { error: 'nothing-to-switch' }
    return { token: await opts.mint(other) }
  }
  const accountRef = db.collection(ACCOUNTS).doc(uid)
  const claimRef = db.collection(STEAM_CLAIMS).doc(o.steamId)
  return db.runTransaction(async (tx) => {
    const [acct, claim] = await tx.getAll(accountRef, claimRef)
    if (!acct.exists) return { error: 'no-account' }
    if (claim.exists && claim.data()!.uid !== uid) return { error: 'steam-claimed-elsewhere' }
    const a = acct.data() as Account
    const owned: Record<string, Owned> = { ...a.owned }
    const granted: string[] = []
    for (const item of items) {
      if (owned[item.id]) continue
      owned[item.id] = { source: item.source, at: now, catalog: CATALOG_VERSION, ref: `steam:${o.steamId}` }
      granted.push(item.id)
      tx.create(db.collection(GRANTS).doc(`${uid}:${item.id}`), {
        uid, item: item.id, source: item.source, steamId: o.steamId, purchasedAt: o.purchasedAt, at: now, catalog: CATALOG_VERSION,
      })
    }
    if (!claim.exists) tx.create(claimRef, { uid, at: now })
    if (granted.length) tx.set(accountRef, { ...a, owned, version: a.version + 1 })
    return { granted }
  })
}

/**
 * The real check, through Steam's Web API (publisher key, server side only).
 * UNVERIFIED against a live app until the Steam app exists: confirm the
 * endpoints' versions and the purchase time's format then.
 */
export function steamWebApi(appId: string, key: string, get: (url: string) => Promise<any> = (u) => fetch(u).then((r) => r.json())): SteamVerifier {
  const base = 'https://partner.steam-api.com'
  return async (ticket, kind) => {
    const identity = kind === 'webapi' ? `&identity=${STEAM_IDENTITY}` : ''
    const auth = await get(`${base}/ISteamUserAuth/AuthenticateUserTicket/v1/?key=${encodeURIComponent(key)}&appid=${encodeURIComponent(appId)}&ticket=${ticket}${identity}`)
    const p = auth?.response?.params
    if (!p || p.result !== 'OK' || typeof p.steamid !== 'string') return null
    const own = await get(`${base}/ISteamUser/CheckAppOwnership/v3/?key=${encodeURIComponent(key)}&steamid=${p.steamid}&appid=${encodeURIComponent(appId)}`)
    const o = own?.appownership
    if (!o) return null
    const t = typeof o.timestamp === 'number' ? o.timestamp * 1000 : Date.parse(String(o.timestamp ?? ''))
    return { steamId: p.steamid, ownerSteamId: String(o.ownersteamid ?? p.ownersteamid ?? p.steamid), owns: !!o.ownsapp, purchasedAt: Number.isFinite(t) ? t : null }
  }
}
