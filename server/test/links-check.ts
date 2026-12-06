/**
 * `npm run check:links` — keeping an account (server/src/links.ts), with no
 * Firebase:
 *
 * 1. What is linked: read from the ID token's identities (only the linkable
 *    providers, never an email), plus Steam's claim.
 * 2. When to ask: never for a new account (no wall before the first hand),
 *    never once something is linked; the beta figure, any figure, chips worth
 *    keeping, a good few hands, in that order.
 * 3. The switch: only for a sign-in by a linkable provider, never to one's own
 *    account or a deleted one; the token minted is for the account proved.
 * 4. The game: every way it links is offered only where it works (an app
 *    without its Firebase config offers nothing; Google on iOS waits for its
 *    URL scheme), and the plugin is installed under its alias.
 * 5. The beta figure (beta.ts): granted while testing or before the cutoff,
 *    once, never to a deleted account; listed only to its owners; drawn.
 */
import { readFileSync } from 'node:fs'
import type { Firestore } from 'firebase-admin/firestore'
import type { Account } from '../src/ledger'
import { BETA_FIGURE, KEEP_CHIPS, askToKeep, keepReason, linkedFrom, switchTarget } from '../src/links'
import { betaOpen, betaUntil, grantBeta } from '../src/beta'
import { itemOf } from '../src/catalog'

let failures = 0
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${what}`)
  if (!ok) failures++
}
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')

// ---- 1. What is linked ----------------------------------------------------------

console.log('links: what is linked')
{
  check(JSON.stringify(linkedFrom({ firebase: { identities: {}, sign_in_provider: 'anonymous' } }, false)) === '[]', 'an anonymous account: nothing')
  const t = { firebase: { identities: { 'google.com': ['1'], email: ['a@b.c'], 'apple.com': ['x'], 'gc.apple.com': ['G:1'], 'playgames.google.com': ['p'] } } }
  check(JSON.stringify(linkedFrom(t, false)) === '["apple","gamecenter","google","playgames"]', 'every linkable provider, and never the email')
  check(JSON.stringify(linkedFrom(undefined, true)) === '["steam"]', "Steam from its claim alone")
  check(JSON.stringify(linkedFrom({ firebase: { identities: { 'google.com': [] } } }, false)) === '[]', 'an empty identity list is not a link')
  check(JSON.stringify(linkedFrom({ firebase: { identities: { 'facebook.com': ['f'], password: ['p'] } } }, false)) === '[]', 'providers the game does not offer do not count')
}

// ---- 2. When to ask ---------------------------------------------------------------

console.log('links: when to ask')
{
  const fresh: Pick<Account, 'wallet' | 'escrow' | 'owned' | 'closedAt'> = { wallet: 2000, escrow: {}, owned: {} }
  const owned = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, { source: 'chips' as const, at: 0, catalog: 1, ref: 'x' }]))
  check(KEEP_CHIPS === 2000, 'chips worth keeping: anything over the top-up (2,000)')
  check(askToKeep(fresh, []) === null, 'a new account: never asked (no wall before the first hand)')
  check(askToKeep({ ...fresh, wallet: KEEP_CHIPS }, []) === null, 'exactly the top-up: nothing to lose, not asked')
  check(askToKeep({ ...fresh, wallet: 0 }, []) === null, 'busted, nothing owned: not asked')
  check(askToKeep({ ...fresh, wallet: KEEP_CHIPS + 1 }, []) === 'chips', 'one chip over the top-up: asked')
  check(askToKeep({ ...fresh, wallet: 1000, escrow: { t1: 1500 } }, []) === 'chips', 'chips at a table count')
  check(askToKeep({ ...fresh, wallet: 0, escrow: { t1: 2000 } }, []) === null, 'exactly a top-up sat at a table: not asked')
  check(askToKeep({ ...fresh, wallet: 0, owned: owned(['money_bags']) }, []) === 'figure', 'the first figure owned: asked, chips or not')
  check(askToKeep({ ...fresh, wallet: 90_000, owned: owned(['money_bags', BETA_FIGURE]) }, []) === 'beta', 'the beta figure is the strongest reason')
  check(askToKeep({ ...fresh, wallet: 90_000, owned: owned(['money_bags']) }, ['google']) === null, 'never once something is linked')
  check(askToKeep({ ...fresh, wallet: 90_000 }, ['steam']) === null, 'a Steam link counts')
  check(keepReason({ ...fresh, wallet: 90_000, closedAt: 1 }) === null, 'a deleted account has nothing to keep')
}

// ---- 2b. The beta figure ------------------------------------------------------------

console.log('links: the beta figure')
{
  const a: Account = { uid: 'b1', wallet: 2000, escrow: {}, debt: 0, topUpWindow: null, version: 3, owned: {} }
  const T = Date.UTC(2027, 0, 1)
  check(betaUntil(undefined) === 0 && betaUntil('') === 0 && betaUntil('soon') === 0, 'no cutoff, or one that does not parse: none')
  check(betaUntil('2027-01-01T00:00:00Z') === T && betaUntil(String(T)) === T, 'a cutoff as an ISO date or in ms')
  check(betaOpen(T + 1, true, 0), 'while testing: open')
  check(betaOpen(T - 1, false, T) && !betaOpen(T, false, T) && !betaOpen(T + 1, false, 0), 'testing off: open only before the cutoff')
  const g = grantBeta(a, 'hand:t1:7', 5)
  check(!!g && g.owned![BETA_FIGURE].source === 'beta' && g.owned![BETA_FIGURE].ref === 'hand:t1:7', 'granted, naming the hand that granted it')
  check(!!g && g.wallet === a.wallet && g.version === a.version, 'no chips move, and it rides on the settle\'s write')
  check(grantBeta(g!, 'hand:t1:8', 6) === null, 'granted once only')
  const both = grantBeta({ ...a, owned: { money_bags: { source: 'chips', at: 1, catalog: 1, ref: 'x' } } }, 'h', 1)
  check(!!both?.owned?.money_bags && !!both.owned[BETA_FIGURE], 'figures already owned stay')
  check(grantBeta({ ...a, closedAt: 1 }, 'h', 1) === null, 'never to a deleted account')
  const item = itemOf(BETA_FIGURE)
  check(!!item && item.unlisted === true && item.price === null && item.source === 'beta' && !item.steamOnly, 'in the catalogue: never sold, worn anywhere, listed only to its owners')
  check(item?.puppet === 'diver' && read('../../web/puppet/cast.ts').includes("diver: { rig: diverRig"), 'drawn as the Diver (web/puppet/cast.ts)')
  check(askToKeep({ wallet: 2000, escrow: {}, owned: g!.owned }, []) === 'beta', 'once granted, the game asks to keep the account, first of all reasons')
}

// ---- 3. The switch -----------------------------------------------------------------

console.log('links: the switch')
{
  const accounts: Record<string, Partial<Account>> = { kept: { uid: 'kept', wallet: 5000 }, gone: { uid: 'gone', closedAt: 1 } }
  const db = {
    collection: () => ({ doc: (id: string) => ({ get: async () => ({ data: () => accounts[id] }) }) }),
  } as unknown as Firestore
  const tokens: Record<string, { uid: string; firebase: { sign_in_provider: string } }> = {
    'google-kept-xxxxxxxxxxxxxxxxxxxx': { uid: 'kept', firebase: { sign_in_provider: 'google.com' } },
    'gamecenter-kept-xxxxxxxxxxxxxxxx': { uid: 'kept', firebase: { sign_in_provider: 'gc.apple.com' } },
    'anonymous-kept-xxxxxxxxxxxxxxxxx': { uid: 'kept', firebase: { sign_in_provider: 'anonymous' } },
    'custom-kept-xxxxxxxxxxxxxxxxxxxx': { uid: 'kept', firebase: { sign_in_provider: 'custom' } },
    'apple-gone-xxxxxxxxxxxxxxxxxxxxx': { uid: 'gone', firebase: { sign_in_provider: 'apple.com' } },
    'playgames-new-xxxxxxxxxxxxxxxxxx': { uid: 'new', firebase: { sign_in_provider: 'playgames.google.com' } },
  }
  const verify = async (t: string) => { const d = tokens[t]; if (!d) throw new Error('bad token'); return d }
  const minted: string[] = []
  const mint = async (uid: string) => { minted.push(uid); return `custom:${uid}` }
  const sw = (t: unknown, caller: string | null = 'here') => switchTarget(db, t, caller, verify, mint)

  check((await sw(42)).error === 'bad-request' && (await sw('short')).error === 'bad-request', 'no token, or not one: refused')
  check((await sw('x'.repeat(40))).error === 'invalid-token', 'a token Firebase does not accept: refused')
  check((await sw('anonymous-kept-xxxxxxxxxxxxxxxxx')).error === 'not-linked', 'an anonymous sign-in proves no linked identity: refused')
  check((await sw('custom-kept-xxxxxxxxxxxxxxxxxxxx')).error === 'not-linked', "a custom-token sign-in (the game's own) proves none either")
  check((await sw('google-kept-xxxxxxxxxxxxxxxxxxxx', 'kept')).error === 'same-account', 'already that account: nothing to switch to')
  check((await sw('apple-gone-xxxxxxxxxxxxxxxxxxxxx')).error === 'closed', 'a deleted account: refused')
  check(minted.length === 0, 'nothing minted for any of those')
  check((await sw('google-kept-xxxxxxxxxxxxxxxxxxxx')).token === 'custom:kept', 'a Google sign-in: a token for the account it proved')
  check((await sw('gamecenter-kept-xxxxxxxxxxxxxxxx', null)).token === 'custom:kept', 'Game Center, from a device with no account yet')
  check((await sw('playgames-new-xxxxxxxxxxxxxxxxxx')).token === 'custom:new', 'a sign-in that made a new account: its token (the wallet opens it)')
}

// ---- 4. The game --------------------------------------------------------------------

console.log('links: the game')
{
  const keep = read('../../web/online/keep.ts')
  const pkg = JSON.parse(read('../../package.json'))
  check(/^npm:@capacitor-firebase\/authentication@/.test(pkg.dependencies['capacitor-firebase-authentication'] ?? ''),
    'the native plugin is installed under its alias (Swift packages are named by their folder)')
  check(keep.includes("from 'capacitor-firebase-authentication'") && !keep.includes("'@capacitor-firebase/authentication'"), 'the game imports it by the alias')
  const cap = JSON.parse(read('../../capacitor.config.json'))
  const providers: string[] = cap.plugins?.FirebaseAuthentication?.providers ?? []
  check(['gc.apple.com', 'playgames.google.com', 'apple.com', 'google.com'].every((p) => providers.includes(p)) && providers.length === 4,
    'the plugin loads exactly the four providers (no Facebook)')
  const traits = cap.experimental?.ios?.spm?.packageTraits?.['capacitor-firebase-authentication']
  check(JSON.stringify(traits) === '["Google"]' && cap.experimental.ios.spm.swiftToolsVersion === '6.1', "iOS takes the plugin with Google's SDK only, not its default Facebook")
  check(/rgcfaIncludeGoogle = true/.test(read('../../android/variables.gradle')), "Android includes Google's sign-in SDKs (Google and Play Games need them)")
  check(/if \(where === 'ios'\) return NATIVE\.ios \?/.test(keep) && /if \(where === 'android'\) return NATIVE\.android \?/.test(keep),
    'an app built without its Firebase config offers no sign-in (the plugin would stop the iOS app)')
  check(/NATIVE\.iosGoogle \?/.test(keep) && read('../../web/build.mjs').includes('REVERSED_CLIENT_ID'), "Google on iOS waits for its URL scheme in Info.plist")
  check(["ready('ios'", "ready('android'", "ready('steam'"].every((s) => keep.includes(s)),
    'each app offers only the sign-ins READY says are set up (none: no ask, no Settings entry)')
  check(/if \(!providersHere\(\)\.length\) \{ slot\.hidden = true/.test(read('../../web/screens/online-keep.ts')) &&
    /if \(!w\.ask \|\| !offered\.length\) return null/.test(read('../../web/screens/online-keep.ts')),
    'with nothing to offer, neither the ask nor the Settings entry shows')
  const index = read('../src/index.ts')
  check(/export const linkToken = onCall\(PLAYER/.test(index) && /export const switchToken = onCall\(PLAYER/.test(index), 'both new callables take PLAYER')
  check(/'linkToken'/.test(keep) && /'switchToken'/.test(keep), 'the game calls them by their real names')
}

if (failures) { console.error(`link checks FAILED (${failures})`); process.exit(1) }
console.log('link checks passed')
