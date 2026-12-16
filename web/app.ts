import * as store from './store.js'
import { titleScreen, invitationScreen } from './screens/title.js'
import { mapScreen, introScreen } from './screens/map.js'
import { tableScreen } from './screens/table.js'
import { resultsScreen } from './screens/results.js'
import { ledgerScreen } from './screens/ledger.js'
import { settingsScreen, aboutScreen } from './screens/settings.js'
import { endingScreen } from './screens/ending.js'
import { puppetScreen } from './screens/puppet.js'
import { ikTestScreen } from './screens/iktest.js'
import { curtainPreview } from './screens/results.js'
import { onlineScreen } from './screens/online.js'
import * as sound from './sound.js'
import { assertPatchedEngine } from '../src/engine-guard.js'
import * as telemetry from './online/telemetry.js'
import { initReminders } from './online/remind.js'
import * as cloudsave from './online/cloudsave.js'
import { go } from './dom.js'

/**
 * The shell: one hash router over plain screens.
 *
 * Hash routes, not paths, so the game still opens straight from disk (the
 * bundle is a classic script for the same reason) and the browser's back
 * button works without a server that knows about routes. BUILD-PLAN wanted
 * navigation and persistence stood up before there is anything pretty to
 * lose; this is that, small.
 *
 *   #/                 title
 *   #/invite           the invitation (new player)
 *   #/tour             the map  (#/tour/online opens the Online card)
 *   #/intro/:table     Death's intro, then the chair  (…/open for open tables)
 *   #/table            the table in progress
 *   #/results          after a table
 *   #/ledger/:tab/:id  the ledger
 *   #/settings  #/about  #/ending
 *   #/puppet/:id       the puppet bench (animation preview; not part of the game)
 *   #/iktest           the IK arms on the real stage (?ik=0 for the old clips)
 *   #/curtain/won|lost/:table  the end-of-table curtain call, from made-up numbers
 *   #/online           your online table  (#/online/pick/quick|start/STAKE, join/CODE:
 *                      the figure picker, then a seat)
 */

type Screen = (root: HTMLElement, params: string[]) => void | (() => void)

const ROUTES: Record<string, Screen> = {
  '': titleScreen,
  invite: invitationScreen,
  tour: mapScreen,
  intro: introScreen,
  table: tableScreen,
  results: resultsScreen,
  ledger: ledgerScreen,
  settings: settingsScreen,
  about: aboutScreen,
  ending: endingScreen,
  puppet: puppetScreen,
  iktest: ikTestScreen,
  curtain: curtainPreview,
  online: onlineScreen,
}

let cleanup: (() => void) | void = undefined

function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
  const [name = '', ...params] = parts
  const screen = ROUTES[name] ?? titleScreen
  const root = document.getElementById('app')!
  if (cleanup) cleanup()
  cleanup = undefined
  root.replaceChildren()
  root.dataset.screen = name || 'title'
  window.scrollTo(0, 0)
  cleanup = screen(root, params)
}

async function boot() {
  // A game on the unpatched rules pays pots to the wrong player. Better not
  // to open at all than to deal one hand of that.
  try {
    assertPatchedEngine()
  } catch (err) {
    const p = document.createElement('p')
    p.className = 'engine-error'
    p.textContent = (err as Error).message
    document.getElementById('app')!.replaceChildren(p)
    lift()
    return
  }
  // The apps and the desktop keep the save outside the page (store.ts), so it
  // is read before anything is drawn; the launch screen covers the wait.
  await store.load()
  store.applySettings()
  window.addEventListener('hashchange', route)
  // Decisions are written as they are made; this only catches the habits
  // noted since the last hand ended. An app sent to the background can be
  // closed without a pagehide, so going out of sight flushes too.
  window.addEventListener('pagehide', () => store.flush())
  document.addEventListener('visibilitychange', () => { if (document.hidden) store.flush() })
  // Browsers only let a page make sound after it has been touched, and iOS
  // quietly fails for good if you ask any earlier. Every tap and key press
  // offers; the first one opens the audio, later ones wake it after the OS
  // has suspended it.
  for (const ev of ['pointerdown', 'keydown', 'touchend']) {
    window.addEventListener(ev, sound.unlock, { passive: true, capture: true })
  }
  route()
  lift()
  telemetry.track('session_start')
  // the account's copy of the campaign save, looked at once the account is
  // known; only on the title or the map is the save changed under the player
  // (web/online/cloudsave.ts)
  cloudsave.watch(() => ['', 'tour'].includes(location.hash.replace(/^#\/?/, '').split('/')[0]))
  // a tap on a top-up reminder opens Online (web/online/remind.ts; the apps only)
  initReminders(go)
}

/** How long the launch screen stays at least: one shuffle of Death's, from the first paint. */
const LAUNCH_MS = 2800

/**
 * Take the launch screen (index.html's #boot) down over the title, now that
 * it is drawn: after one of Death's shuffles at the least, or at once on a tap.
 */
function lift() {
  const el = document.getElementById('boot')
  if (!el) return
  let gone = false
  const go = () => {
    if (gone) return
    gone = true
    el.classList.add('lifting')
    setTimeout(() => el.remove(), 700)
  }
  el.addEventListener('pointerdown', go)
  setTimeout(go, Math.max(0, LAUNCH_MS - performance.now()))
}

boot()
