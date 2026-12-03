// The one bridge from the game page to the desktop shell: a Steam ticket
// for claiming the Steam edition's figures (desktop/steam.cjs). Nothing
// else of Node or Electron reaches the page.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('legendsDesktop', {
  steamTicket: () => ipcRenderer.invoke('steam-ticket'),
})
