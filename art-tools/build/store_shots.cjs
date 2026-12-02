// Store screenshots (Steam asks for 1920x1080; the stores take landscape
// shots at that size or scaled down): the built game (dist/, `npm run
// build:app` first) in an offscreen Electron window, with a save that has
// cleared the tables before each one, the table taken and a few hands
// called so cards lie on the board.
//
//   npx electron art-tools/build/store_shots.cjs [out dir]   (default store/screenshots)
//
// Uses the Electron the desktop shell already has: no browser download.
const { app, BrowserWindow } = require('electron')
const { join } = require('node:path')
const { mkdirSync, writeFileSync } = require('node:fs')

const ROOT = join(__dirname, '..', '..')
const OUT = process.argv.find((a, i) => i > 1 && !a.startsWith('-') && !a.endsWith('.cjs')) ?? join(ROOT, 'store', 'screenshots')
const ORDER = ['white_house', 'athens', 'pirate_cove', 'camelot', 'rome', 'baker_street', 'transylvania', 'station']
// What to capture: a table (taken, then `calls` calls or checks), or any route.
const SHOTS = [
  { name: '01-white-house', table: 'white_house', calls: 2 },
  { name: '02-pirate-cove', table: 'pirate_cove', calls: 3 },
  { name: '03-transylvania', table: 'transylvania', calls: 2 },
  { name: '04-baker-street', table: 'baker_street', calls: 1 },
  { name: '05-the-station', table: 'station', calls: 2 },
  { name: '06-the-tour', route: '#/tour', before: 'station' },
]
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function saveFor(table) {
  const rec = { attempts: 1, wins: 1, losses: 0, bestPlace: 1, respectTier: 3, respectPoints: 20, cleared: true, firstClearedAt: '2026-01-01', fastestWin: 40 }
  const before = ORDER.slice(0, Math.max(0, ORDER.indexOf(table) === -1 ? ORDER.length : ORDER.indexOf(table)))
  return { player: { name: 'Stranger', invitedAt: '2026-01-01' }, tables: Object.fromEntries(before.map((t) => [t, rec])), settings: { showLog: false, shareStats: false } }
}

async function shot(win, s) {
  const index = join(ROOT, 'dist', 'index.html')
  await win.loadFile(index, { search: 'boot=0' })
  const save = saveFor(s.table ?? s.before)
  await win.webContents.executeJavaScript(`localStorage.setItem('legends-poker/save', ${JSON.stringify(JSON.stringify(save))}); true`)
  await win.loadFile(index, { search: 'boot=0&pace=0.4', hash: (s.route ?? `#/intro/${s.table}`).slice(1) })
  await wait(1500)
  if (s.table) {
    await win.webContents.executeJavaScript(`document.querySelector('button.primary')?.click(); true`)
    await wait(9000)
    for (let i = 0; i < (s.calls ?? 0); i++) {
      await win.webContents.executeJavaScript(`(() => { const b = [...document.querySelectorAll('.buttons button')].find((x) => x.offsetParent && /^(Call|Check)/.test(x.textContent)); b?.click(); return !!b })()`)
      await wait(5000)
    }
  } else await wait(4000)
  const img = await win.webContents.capturePage()
  writeFileSync(join(OUT, `${s.name}.png`), img.toPNG())
  console.log(s.name, img.getSize())
}

app.whenReady().then(async () => {
  mkdirSync(OUT, { recursive: true })
  const win = new BrowserWindow({ show: false, width: 1920, height: 1080, useContentSize: true, webPreferences: { offscreen: true, sandbox: true } })
  win.webContents.setFrameRate(30)
  for (const s of SHOTS) {
    try { await shot(win, s) } catch (e) { console.error(s.name, e.message) }
  }
  app.quit()
})
