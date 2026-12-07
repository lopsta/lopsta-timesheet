const { contextBridge, ipcRenderer } = require('electron');
const { createLopstaPreloadBridge } = require('@lopsta/electron-ipc/preload');

createLopstaPreloadBridge({
    contextBridge,
    ipcRenderer,
    allowedEventRoutes: ['job.progress', 'job.status']
});
