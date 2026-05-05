import { ipcRenderer, contextBridge } from 'electron'

// --------- Expose some API to the Renderer process ---------
contextBridge.exposeInMainWorld('ipcRenderer', {
  on(...args: Parameters<typeof ipcRenderer.on>) {
    const [channel, listener] = args
    return ipcRenderer.on(channel, (event, ...args) => listener(event, ...args))
  },
  off(...args: Parameters<typeof ipcRenderer.off>) {
    const [channel, ...omit] = args
    return ipcRenderer.off(channel, ...omit)
  },
  send(...args: Parameters<typeof ipcRenderer.send>) {
    const [channel, ...omit] = args
    return ipcRenderer.send(channel, ...omit)
  },
  invoke(...args: Parameters<typeof ipcRenderer.invoke>) {
    const [channel, ...omit] = args
    return ipcRenderer.invoke(channel, ...omit)
  },

  getSites: () => ipcRenderer.invoke('get-sites'),
  saveSites: (sites: any[]) => ipcRenderer.invoke('save-sites', sites),
  toggleSiteStatus: (siteId: string, action: 'start' | 'stop', port: number) => 
    ipcRenderer.invoke('toggle-site-status', siteId, action, port),
  openExternal: (url: string) => ipcRenderer.invoke('open-external', url),
  checkPort: (port: number) => ipcRenderer.invoke('check-port', port),
  deleteSite: (siteId: string) => ipcRenderer.invoke('delete-site', siteId),
  openSiteFolder: (siteId: string) => ipcRenderer.invoke('open-site-folder', siteId),
  openSiteShell: (siteId: string) => ipcRenderer.invoke('open-site-shell', siteId),
  openInVSCode: (siteId: string) => ipcRenderer.invoke('open-in-vscode', siteId),
  setupAutoLogin: (siteId: string, enabled: boolean) => ipcRenderer.invoke('setup-auto-login', siteId, enabled),
  getWPVersion: (siteId: string) => ipcRenderer.invoke('get-wp-version', siteId),
  getPHPVersion: (siteId: string) => ipcRenderer.invoke('get-php-version', siteId),
  setupXdebug: (siteId: string, enabled: boolean) => ipcRenderer.invoke('setup-xdebug', siteId, enabled),
  testConnection: (config: any) => ipcRenderer.invoke('test-connection', config),
  cloneSite: (config: any, localPath: string, localUrl: string, port: number) => ipcRenderer.invoke('clone-site', config, localPath, localUrl, port),
  dbQuery: (siteId: string, sql: string) => ipcRenderer.invoke('db-query', siteId, sql),
  dbListTables: (siteId: string) => ipcRenderer.invoke('db-list-tables', siteId),
  dbExport: (siteId: string) => ipcRenderer.invoke('db-export', siteId),
  readWpConfig: (siteId: string) => ipcRenderer.invoke('read-wp-config', siteId),
  fixWpConfig: (siteId: string, localUrl: string) => ipcRenderer.invoke('fix-wp-config', siteId, localUrl),
  fixDbDropin: (siteId: string) => ipcRenderer.invoke('fix-db-dropin', siteId),
  nukeWpConfig: (siteId: string, localUrl: string) => ipcRenderer.invoke('nuke-wp-config', siteId, localUrl),
  wpDiagnostics: (siteId: string) => ipcRenderer.invoke('wp-diagnostics', siteId),
  nuclearRepair: (siteId: string) => ipcRenderer.invoke('nuclear-repair', siteId),
  readDebugLog: (siteId: string) => ipcRenderer.invoke('read-debug-log', siteId),
  toggleSafeMode: (siteId: string, enabled: boolean) => ipcRenderer.invoke('toggle-safe-mode', siteId, enabled),
})
