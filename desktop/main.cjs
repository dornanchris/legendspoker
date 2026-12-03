// The desktop shell for Steam: one window showing dist/index.html from disk.
// The game already runs from file:// (hash routes, bundled data, synthesised
// sound), so this file only makes the window: landscape, no menu bar, F11
// for full screen, nothing that navigates away. Online play will talk to the
// backend from the page itself; this process stays a window, plus one
// bridge (preload.cjs): a Steam ticket for the Steam figures (steam.cjs).
const { app, BrowserWindow, ipcMain, shell } = require('electron')
const steam = require('./steam.cjs')
const { join } = require('node:path')
const { existsSync } = require('node:fs')

const INDEX = join(__dirname, '..', 'dist', 'index.html')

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
steam.start() // before the window: the Steam overlay hooks in at start-up
app.whenReady().then(open)
app.on('window-all-closed', () => app.quit())
