// The one bridge from the game page to the desktop shell: a Steam ticket
// for claiming the Steam edition's figures (desktop/steam.cjs), and the
// campaign save, a file the shell keeps (main.cjs; web/store.ts). Nothing
// else of Node or Electron reaches the page.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('legendsDesktop', {
  steamTicket: () => ipcRenderer.invoke('steam-ticket'),
  save: {
    /** The save file's text, or null if there is none yet. */
    read: (name) => ipcRenderer.invoke('save-read', name),
    /** Synchronous, so the last write is on disk before the window closes. True once written. */
    write: (name, raw) => ipcRenderer.sendSync('save-write', name, raw),
  },
})
