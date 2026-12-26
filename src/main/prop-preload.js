'use strict';
// The prop page can only be told what to draw. It has no other access.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('prop', { on: (cb) => ipcRenderer.on('prop', (_e, m) => cb(m)) });
