const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ruler', {
  getState: () => ipcRenderer.invoke('get-state'),
  update: (partial) => ipcRenderer.send('update', partial),
  action: (name, arg) => ipcRenderer.send('action', name, arg),
  showMenu: () => ipcRenderer.send('show-menu'),
  pressStart: () => ipcRenderer.send('press-start'),
  dragMove: () => ipcRenderer.send('drag-move'),
  resizeMove: () => ipcRenderer.send('resize-move'),
  pressEnd: () => ipcRenderer.send('press-end'),
  onState: (cb) => ipcRenderer.on('state', (_e, s) => cb(s)),
  onCursor: (cb) => ipcRenderer.on('cursor', (_e, p) => cb(p)),
  onCommand: (cb) => ipcRenderer.on('command', (_e, c) => cb(c)),
});
