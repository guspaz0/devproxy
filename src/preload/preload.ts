import { contextBridge, Event, ipcRenderer } from 'electron'

// Define proxy API directly in preload
export const proxyApi = {
  getProxyConfig: () => ipcRenderer.invoke('get-proxy-config'),
  setTargetUrl: (url: string) => ipcRenderer.send('set-target-url', url),
  setProxyPort: (port: number) => ipcRenderer.send('set-proxy-port', port),
  onConsoleLog: (cb: (message: string) => void) =>
    ipcRenderer.on('on-console-log', (_, message: string) => cb(message)),
  onStatusCheck: (callback: () => void) => ipcRenderer.on('check-status', callback),
  getDarkMode: async (): Promise<boolean> => (await ipcRenderer.invoke('get-dark-mode')) as boolean,
  setDarkMode: (darkMode: boolean) => ipcRenderer.invoke('set-dark-mode', darkMode),
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('proxyApi', proxyApi)
  } catch (err) {
    console.error(err)
  }
} else {
  window.proxyApi = proxyApi
}

// Apply dark mode to the document if needed
window.onload = async () => {
  try {
    if (window.proxyApi) {
      const darkMode = await window.proxyApi.getDarkMode()
      if (darkMode) {
        document.body.classList.add('dark-mode')
      }
    }
  } catch (error) {
    console.error('Error detecting dark mode:', error)
  }

  // Listen for theme changes from the main process
  void ipcRenderer.on('theme-changed', (event: Event, darkMode: boolean) => {
    if (darkMode) {
      document.body.classList.add('dark-mode')
    } else {
      document.body.classList.remove('dark-mode')
    }
  })
}
