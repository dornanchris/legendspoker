// Steam, through steamworks.js, for one thing: a ticket that proves to the
// game's server (server/src/store.ts, claimSteamItems) that this Steam
// account owns the game, so the Steam edition's figures can be granted.
// The ticket is checked by the server with Steam; nothing here is trusted.
//
// Started only when desktop/steam.json names the app and the Steam client is
// running; otherwise every call answers null and the game plays on.
const { join } = require('node:path')
const { readFileSync } = require('node:fs')

/** Must match STEAM_IDENTITY in server/src/store.ts. */
const IDENTITY = 'legendspoker'
let client = null
let tried = false

function start() {
  if (tried) return client
  tried = true
  try {
    const { appId } = JSON.parse(readFileSync(join(__dirname, 'steam.json'), 'utf8'))
    if (!Number.isInteger(appId)) return null
    const steamworks = require('steamworks.js')
    client = steamworks.init(appId)
    steamworks.electronEnableSteamOverlay()
  } catch (e) {
    console.warn('Steam is not available:', e && e.message)
    client = null
  }
  return client
}

/** A Web API ticket as hex, or null when Steam is not running for this app. */
async function ticket() {
  const c = start()
  if (!c) return null
  try {
    const t = await c.auth.getAuthTicketForWebApi(IDENTITY)
    return { ticket: t.getBytes().toString('hex'), kind: 'webapi' }
  } catch (e) {
    console.warn('No Steam ticket:', e && e.message)
    return null
  }
}

module.exports = { start, ticket }
