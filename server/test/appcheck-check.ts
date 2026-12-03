/**
 * `npm run check:appcheck` — App Check's wiring (server/src/appcheck.ts,
 * web/online/appcheck.ts), with no Firebase:
 *
 * 1. One switch: every callable in index.ts takes PLAYER, ADMIN or OPEN;
 *    ADMIN only on the admin page's functions, OPEN only on appCheckSteam;
 *    PLAYER follows ENFORCE_APP_CHECK, the other two never enforce.
 * 2. The Steam build's token: refused until Steam is set up, for a bad,
 *    invalid or unowned ticket; minted for an owned copy (a family-shared
 *    one too), for the desktop app, inside Firebase's 30 min - 7 day limits.
 * 3. The game: App Check starts before Auth, Firestore and Functions; it is
 *    off in an app built without its Firebase config (Firebase would stop
 *    the iOS app), off against the emulators, and the Steam build asks the
 *    function by its real name.
 */
import { readFileSync } from 'node:fs'
import { ADMIN, ENFORCE_APP_CHECK, OPEN, PLAYER, STEAM_TOKEN_TTL_MS, steamAppCheck } from '../src/appcheck'
import type { SteamOwnership, SteamVerifier } from '../src/store'
import { appCheckMode } from '../../web/online/appcheck'

let failures = 0
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${what}`)
  if (!ok) failures++
}
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')

// ---- 1. One switch ----------------------------------------------------------------

console.log('appcheck: one switch')
{
  const index = read('../src/index.ts')
  const calls = [...index.matchAll(/export const (\w+) = onCall\((\w+)?/g)].map((m) => ({ name: m[1], opts: m[2] }))
  check(calls.length >= 18 && index.split('onCall(').length - 1 === calls.length, `${calls.length} callables, each exported as one`)
  for (const c of calls) {
    const want = c.name.startsWith('admin') ? 'ADMIN' : c.name === 'appCheckSteam' ? 'OPEN' : 'PLAYER'
    if (c.opts !== want) check(false, `${c.name} takes ${c.opts ?? 'no options'}, not ${want}`)
  }
  check(calls.every((c) => ['PLAYER', 'ADMIN', 'OPEN'].includes(c.opts!)), 'every callable takes the App Check options (PLAYER, ADMIN or OPEN)')
  check(PLAYER.enforceAppCheck === ENFORCE_APP_CHECK, `player functions follow the switch (${ENFORCE_APP_CHECK ? 'enforcing' : 'monitoring'})`)
  check(ADMIN.enforceAppCheck === false && OPEN.enforceAppCheck === false, 'the admin functions and appCheckSteam never enforce')
}

// ---- 2. The Steam build's token ---------------------------------------------------

console.log("appcheck: the Steam build's token")
{
  const TICKET = '14000000a1b2c3d4e5f6'
  const owner: SteamOwnership = { steamId: '76561198000000001', ownerSteamId: '76561198000000001', owns: true, purchasedAt: null }
  const steamSays = (o: SteamOwnership | null): SteamVerifier => async () => o
  const minted: { appId: string; ttl: number }[] = []
  const mint = async (appId: string, ttlMillis: number) => { minted.push({ appId, ttl: ttlMillis }); return { token: `tok-${appId}`, ttlMillis } }
  const now = 1_800_000_000_000

  check((await steamAppCheck(TICKET, 'webapi', null, 'desk', mint, now)).error === 'steam-not-configured', 'refused until Steam is set up')
  check((await steamAppCheck(TICKET, 'webapi', steamSays(owner), '', mint, now)).error === 'steam-not-configured', 'refused until the desktop app id is known')
  check((await steamAppCheck('not hex!', 'webapi', steamSays(owner), 'desk', mint, now)).error === 'bad-request', 'a malformed ticket: refused before Steam is asked')
  check((await steamAppCheck(TICKET, 'webapi', steamSays(null), 'desk', mint, now)).error === 'steam-invalid', 'a ticket Steam rejects: refused')
  check((await steamAppCheck(TICKET, 'webapi', steamSays({ ...owner, owns: false }), 'desk', mint, now)).error === 'steam-not-owned', 'a Steam account without the game: refused')
  check(minted.length === 0, 'nothing minted for any of those')
  const ok = await steamAppCheck(TICKET, 'webapi', steamSays(owner), 'desk', mint, now)
  check(ok.token === 'tok-desk' && ok.expireTimeMillis === now + STEAM_TOKEN_TTL_MS, 'an owned copy gets a token for the desktop app, with its expiry')
  const shared = await steamAppCheck(TICKET, 'webapi', steamSays({ ...owner, ownerSteamId: '76561198000000002' }), 'desk', mint, now)
  check(!!shared.token, 'a family-shared copy is a genuine copy: it gets one too')
  check(STEAM_TOKEN_TTL_MS >= 30 * 60e3 && STEAM_TOKEN_TTL_MS <= 7 * 864e5 && minted.every((m) => m.ttl === STEAM_TOKEN_TTL_MS), 'the lifetime is inside Firebase\'s 30 minutes to 7 days')
  let kind = ''
  await steamAppCheck(TICKET, 'session', async (_t, k) => { kind = k; return owner }, 'desk', mint, now)
  check(kind === 'session', 'the ticket kind is passed on to Steam')
}

// ---- 3. The game ------------------------------------------------------------------

console.log('appcheck: the game')
{
  const net = read('../../web/online/net.ts')
  const init = net.slice(net.indexOf('function init('))
  const at = (s: string) => init.indexOf(s)
  check(at('startAppCheck(') > 0 && at('startAppCheck(') < at('initializeAuth(') && at('startAppCheck(') < at('getFirestore(') && at('startAppCheck(') < at('getFunctions('),
    'App Check starts before Auth, Firestore and Functions')
  check(appCheckMode('ios') === 'off' && appCheckMode('android') === 'off', 'an app built without its Firebase config never asks for App Check')
  check(appCheckMode('steam') === 'steam', 'the Steam build asks the server for its token')
  check(appCheckMode('web') === 'off' || /APP_CHECK_WEB_KEY = '[^']+'/.test(read('../../web/online/config.ts')), 'a browser uses reCAPTCHA only once a site key is set')
  check(read('../../web/online/appcheck.ts').includes("'appCheckSteam'") && read('../src/index.ts').includes('export const appCheckSteam'), 'the Steam build calls the function by its real name')
  const build = read('../../web/build.mjs')
  check(build.includes('GoogleService-Info.plist in Resources') && build.includes('google-services.json') && build.includes('__NATIVE_FIREBASE__'),
    'the build tells the game which apps carry their Firebase config')
}

if (failures) { console.error(`appcheck checks FAILED (${failures})`); process.exit(1) }
console.log('appcheck checks passed')
