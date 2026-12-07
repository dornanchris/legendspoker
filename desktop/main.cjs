// The desktop shell for Steam: one window showing dist/index.html from disk.
// The game already runs from file:// (hash routes, bundled data, synthesised
// sound), so this file only makes the window: landscape, no menu bar, F11
// for full screen, nothing that navigates away. Online play will talk to the
// backend from the page itself; this process stays a window, plus one
// bridge (preload.cjs): a Steam ticket for the Steam figures (steam.cjs) and
// the campaign save's file (below).
const { app, BrowserWindow, ipcMain, shell } = require('electron')
const steam = require('./steam.cjs')
const { join } = require('node:path')
const { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } = require('node:fs')

const INDEX = join(__dirname, '..', 'dist', 'index.html')

// The campaign save (web/store.ts) is a plain JSON file, not the page's
// localStorage: Electron keeps that under a folder named after the app, so
// renaming the app would start a fresh save. This folder is named after the
// app's id instead and never moves: %APPDATA%\com.cddevs.legendspoker on
// Windows, ~/Library/Application Support/com.cddevs.legendspoker on a Mac.
// It is also the folder Steam Cloud can sync (LAUNCH.md). `npm run desktop`
// and the packed app share it.
const SAVE_NAMES = ['save', 'save-unlocked'] // the campaign, and the unlocked test build's
const saveFile = (name) => {
  if (!SAVE_NAMES.includes(name)) throw new Error(`no save called ${name}`)
  return join(app.getPath('appData'), 'com.cddevs.legendspoker', `${name}.json`)
}

function readSave(name) {
  try {
    return readFileSync(saveFile(name), 'utf8')
  } catch (err) {
    if (err.code === 'ENOENT') return null
    throw err
  }
}

/** Written whole or not at all: the new file goes down beside the old, then takes its name. */
function writeSave(name, raw) {
  if (typeof raw !== 'string') throw new Error('a save is text')
  const file = saveFile(name)
  const part = `${file}.part`
  mkdirSync(join(file, '..'), { recursive: true })
  writeFileSync(part, raw)
  try {
    renameSync(part, file)
  } catch {
    // Windows refuses the rename while something (a virus scan, a sync) holds the file open
    writeFileSync(file, raw)
    rmSync(part, { force: true })
  }
}

function open() {
  if (!existsSync(INDEX)) {
    console.error('dist/index.html is missing: run npm run build:app first.')
    app.exit(1)
    return
  }
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 667,          // the smallest phone the layout is checked at
    minHeight: 375,
    backgroundColor: '#0f0d0c',
    title: 'Legends Poker',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: join(__dirname, 'preload.cjs'),
      devTools: !app.isPackaged,
    },
  })
  win.setMenuBarVisibility(false)
  // A window taller than it is wide is never shown (landscape only, rule 4).
  win.on('will-resize', (e, b) => { if (b.height > b.width) e.preventDefault() })

  // Links out (the about page, later a store page) open in the browser;
  // the window itself never leaves the game.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) e.preventDefault()
  })
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen())
      e.preventDefault()
    }
  })

  win.once('ready-to-show', () => win.show())
  win.loadFile(INDEX)
}

ipcMain.handle('steam-ticket', () => steam.ticket())
ipcMain.handle('save-read', (_e, name) => readSave(name))
ipcMain.on('save-write', (e, name, raw) => {
  try {
    writeSave(name, raw)
    e.returnValue = true
  } catch (err) {
    console.error('The save was not written:', err)
    e.returnValue = false
  }
})
steam.start() // before the window: the Steam overlay hooks in at start-up
app.whenReady().then(open)
app.on('window-all-closed', () => app.quit())
