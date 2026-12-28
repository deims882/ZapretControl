'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('zapret', {
  getState: () => ipcRenderer.invoke('zapret:get-state'),
  toggle: () => ipcRenderer.invoke('zapret:toggle'),
  update: () => ipcRenderer.invoke('zapret:update'),
  selectStrategy: (file) => ipcRenderer.invoke('zapret:select-strategy', file),
  checkUpdates: () => ipcRenderer.invoke('zapret:check-updates'),
  diagnose: () => ipcRenderer.invoke('zapret:diagnose'),
  toggleTraffic: (id, selected) => ipcRenderer.invoke('zapret:traffic-toggle', id, selected),
  addTrafficSite: (domain) => ipcRenderer.invoke('zapret:traffic-add-site', domain),
  setTrafficDomains: (id, text) => ipcRenderer.invoke('zapret:traffic-set-domains', id, text),
  removeTrafficCustom: (id) => ipcRenderer.invoke('zapret:traffic-remove-custom', id),
  pickTrafficExe: () => ipcRenderer.invoke('zapret:traffic-pick-exe'),
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  setHotkey: (accelerator) => ipcRenderer.invoke('app:set-hotkey', accelerator),
  setHotkeyEnabled: (enabled) => ipcRenderer.invoke('app:set-hotkey-enabled', enabled),
  minimize: () => ipcRenderer.send('window:minimize'),
  close: () => ipcRenderer.send('window:close'),
  onState: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('zapret:state', handler);
    return () => ipcRenderer.removeListener('zapret:state', handler);
  },
});
