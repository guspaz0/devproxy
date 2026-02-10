import { app, Tray, Menu, dialog, BrowserWindow, ipcMain } from 'electron'
import * as http from 'http'
import * as path from 'path'
import * as fs from 'fs'
import { createProxy } from 'http-proxy'
import { DarkModeHandler } from './darkModeHandler'
import { HttpsServer } from './httpsServer'
import { LogsWindow } from './showLogs'
// import crypto from 'crypto';

process.loadEnvFile(app.isPackaged ? path.join(process.resourcesPath, '.env') : path.join(process.cwd(), '.env'))

export interface ProxyConfig {
  targetUrl: string;
  proxyPort: number;
  isRunning: boolean;
  configPath: string;
  httpsEnabled: boolean;
  sslKeyPath?: string;
  sslCertPath?: string;
  corsEnabled: boolean;
}

export class ProxyServer {
  tray: Tray | null = null
  proxy: ReturnType<typeof createProxy> | null = null
  httpServer: http.Server | null = null
  https: HttpsServer
  config: ProxyConfig
  configPath: string
  darkModeHandler: DarkModeHandler
  logsWindow: LogsWindow

  constructor() {
    this.configPath = path.join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'proxy-config.json')
    this.config = this.loadConfig()
    this.darkModeHandler = new DarkModeHandler()
    this.https = new HttpsServer(this)
    this.logsWindow = new LogsWindow(this)
  }

  loadConfig(): ProxyConfig {
    try {
      if (fs.existsSync(this.configPath)) {
        const data = fs.readFileSync(this.configPath, 'utf-8')
        return JSON.parse(data) as ProxyConfig
      }
    } catch (error) {
      console.error(`Error loading config from ${this.configPath}:`, error)
    }
    return {
      targetUrl: 'http://localhost:3000',
      proxyPort: 8080,
      isRunning: false,
      configPath: this.configPath,
      httpsEnabled: false,
      corsEnabled: true,
      sslKeyPath: path.join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'certs', 'key.pem'),
      sslCertPath: path.join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'certs', 'cert.pem'),
    }
  }

  saveConfig(): void {
    try {
      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2))
    } catch (error) {
      console.error('Error saving config:', error)
    }
  }

  createTrayIcon(): void {
    // Crear un icono simple (en producción, usa un archivo .png o .ico)
    const iconPath = path.join(__dirname, '../assets/icon.png')
    this.tray = new Tray(iconPath)
    this.updateTrayMenu()
  }

  updateTrayMenu(): void {
    if (!this.tray) return

    const statusText = this.config.isRunning ? `✓ Proxy ejecutándose en :${this.config.proxyPort}` : '✗ Proxy detenido'

    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Servidor Proxy',
        enabled: false,
      },
      { type: 'separator' },
      {
        label: statusText,
        enabled: false,
      },
      {
        label: `Redirigiendo a: ${this.config.targetUrl}`,
        enabled: false,
      },
      { type: 'separator' },
      {
        label: this.config.isRunning ? 'Detener Proxy' : 'Iniciar Proxy',
        click: () => this.toggleProxy(),
      },
      { type: 'separator' },
      {
        label: 'Configurar dirección destino...',
        click: () => void this.configureTargetUrl(),
      },
      {
        label: 'Configurar puerto proxy...',
        click: () => this.configureProxyPort(),
      },
      {
        label: 'Configurar SSL...',
        click: () => void this.https?.configureSSL(),
      },
      { type: 'separator' },
      {
        label: `CORS ${this.config.corsEnabled ? 'Habilitado' : 'Deshabilitado'}`,
        click: () => this.toggleCors(),
      },
      { type: 'separator' },
      {
        label: 'Ver logs',
        click: () => this.logsWindow.create(),
      },
      { type: 'separator' },
      {
        label: this.darkModeHandler.getDarkMode() ? 'Modo Claro' : 'Modo Oscuro',
        click: () => this.toggleDarkMode(),
      },
      { type: 'separator' },
      {
        label: 'Salir',
        click: () => {
          this.stopProxy()
          app.quit()
        },
      },
    ])

    this.tray.setContextMenu(contextMenu)
    this.tray.setToolTip(
      this.config.isRunning ? `Proxy activo: ${this.config.proxyPort} → ${this.config.targetUrl}` : 'Proxy detenido'
    )
  }

  toggleCors(): void {
    this.config.corsEnabled = !this.config.corsEnabled
    this.saveConfig()
    this.updateTrayMenu()

    // Notify all windows about the CORS change
    const windows = BrowserWindow.getAllWindows()
    windows.forEach((window) => {
      if (window && !window.isDestroyed()) {
        window.webContents.send('cors-changed', this.config.corsEnabled)
      }
    })

    // If proxy is running, restart it to apply CORS changes
    if (this.config.isRunning) {
      this.stopProxy()
      this.startProxy()
    }
  }

  toggleDarkMode(): void {
    const newDarkModeState = !this.darkModeHandler.getDarkMode()
    this.darkModeHandler.setDarkMode(newDarkModeState)

    // Update tray menu to reflect new mode
    this.updateTrayMenu()

    // Notify all windows about the theme change
    this.notifyAllWindowsOfThemeChange(newDarkModeState)
  }

  notifyAllWindowsOfThemeChange(darkMode: boolean): void {
    // Send a message to all windows about theme change
    const windows = BrowserWindow.getAllWindows()
    windows.forEach((window) => {
      if (window && !window.isDestroyed()) {
        window.webContents.send('theme-changed', darkMode)
      }
    })
  }

  async configureTargetUrl(): Promise<void> {
    const win = new BrowserWindow({
      width: 500,
      height: 200,
      show: false,
      frame: false,
      resizable: false,
      vibrancy: 'fullscreen-ui', // on MacOS
      backgroundMaterial: 'acrylic', // on Windows 11
      webPreferences: {
        preload: path.join(__dirname, '../preload/preload.js'),
        nodeIntegration: false,
        contextIsolation: true,
        devTools: !app.isPackaged,
      },
    })

    void win.loadFile(path.join(__dirname, '../app/proxyUrl/index.html'))

    win.once('ready-to-show', () => {
      win.setVibrancy('fullscreen-ui')
      win.show()
      if (!app.isPackaged) {
        win.webContents.openDevTools()
      }
    })
    const result = await dialog.showMessageBox(win, {
      type: 'question',
      title: 'Configurar dirección destino',
      message: 'Ingresa la URL de destino:',
      detail: `URL actual: ${this.config.targetUrl}`,
      buttons: ['Cancelar', 'Aceptar'],
      defaultId: 1,
      cancelId: 0,
    })
    if (result.response !== 1) {
      // Crear una ventana simple para input
      win.close()
    }
  }

  configureProxyPort(): void {
    const win = new BrowserWindow({
      width: 500,
      height: 200,
      show: false,
      resizable: false,
      frame: false,
      vibrancy: 'fullscreen-ui', // on MacOS
      backgroundMaterial: 'acrylic', // on Windows 11
      webPreferences: {
        preload: path.join(__dirname, '../preload/preload.js'),
        nodeIntegration: false,
        contextIsolation: true,
        devTools: !app.isPackaged,
      },
    })

    void win.loadFile(path.join(__dirname, '../app/proxyPort/index.html'))

    win.once('ready-to-show', () => {
      win.setVibrancy('fullscreen-ui')
      win.show()
      if (!app.isPackaged) {
        win.webContents.openDevTools()
      }
    })
  }

  startProxy(): void {
    if (this.config.isRunning) return

    try {
      // Create proxy server correctly
      this.proxy = createProxy({})

      this.proxy?.on('error', (err, req, res) => {
        console.error('Proxy error:', err)
        if (res && typeof (res as any).writeHead === 'function') {
          ;(res as http.ServerResponse).writeHead(500, {
            'Content-Type': 'text/plain',
          })
          ;(res as http.ServerResponse).end('Proxy error: ' + err.message)
        }
      })

      // Create HTTP server with CORS support
      this.httpServer = http.createServer((req, res) => {
        console.log(`[${new Date().toISOString()}] HTTP ${req.method} ${req.url}`)

        // Add CORS headers to all responses
        if (this.config.corsEnabled) {
          res.setHeader('Access-Control-Allow-Origin', '*')
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        }

        // Handle preflight requests
        if (req.method === 'OPTIONS') {
          if (this.config.corsEnabled) {
            res.writeHead(200)
          } else {
            res.writeHead(200, { 'Content-Type': 'text/plain' })
          }
          res.end()
          return
        }

        if (this.proxy) {
          this.proxy.web(req, res, {
            target: this.config.targetUrl,
            changeOrigin: true,
          })
        }
      })

      this.httpServer.listen(this.config.proxyPort, () => {
        console.log(`HTTP Proxy server listening on port ${this.config.proxyPort}`)
        console.log(`Redirecting to ${this.config.targetUrl}`)
        this.config.isRunning = true
        this.saveConfig()
        this.updateTrayMenu()

        void dialog.showMessageBox({
          type: 'info',
          title: 'Proxy iniciado',
          message: `Proxy ejecutándose en puerto ${this.config.proxyPort}`,
          detail: `Redirigiendo todo el tráfico a: ${this.config.targetUrl}`,
        })
      })

      this.httpServer.on('error', (err: NodeJS.ErrnoException) => {
        console.error('HTTP Server error:', err)
        if (err.code === 'EADDRINUSE') {
          dialog.showErrorBox(
            'Error',
            `El puerto ${this.config.proxyPort} ya está en uso. Por favor, elige otro puerto.`
          )
        }
        this.config.isRunning = false
        this.updateTrayMenu()
      })

      // Create HTTPS server if enabled
      if (this.config.httpsEnabled) {
        this.https?.start().catch((error) => {
          console.error('Failed to start HTTPS server:', error)
          dialog.showErrorBox('Error', 'No se pudo iniciar el servidor HTTPS')
        })
      }
    } catch (error) {
      console.error('Failed to start proxy:', error)
      dialog.showErrorBox('Error', 'No se pudo iniciar el servidor proxy')
    }
  }

  stopProxy(): void {
    if (!this.config.isRunning) return

    if (this.httpServer) {
      this.httpServer.close(() => {
        console.log('HTTP Proxy server stopped')
      })
      this.httpServer = null
    }

    if (this.https.server) {
      this.https.stop()
      this.https.server = null
    }

    if (this.proxy) {
      this.proxy.close()
      this.proxy = null
    }

    this.config.isRunning = false
    this.saveConfig()
    this.updateTrayMenu()
  }

  toggleProxy(): void {
    if (this.config.isRunning) {
      this.stopProxy()
    } else {
      this.startProxy()
    }
  }

  initialize(): void {
    // Configurar IPC handlers
    ipcMain.handle('get-proxy-config', () => {
      return this.getConfig()
    })

    ipcMain.handle('get-dark-mode', async (): Promise<boolean> => {
      return await Promise.resolve(this.darkModeHandler.getDarkMode())
    })

    ipcMain.handle('set-dark-mode', (event: any, darkMode: boolean) => {
      this.darkModeHandler.setDarkMode(darkMode)
      this.updateTrayMenu()
      this.notifyAllWindowsOfThemeChange(darkMode)
    })

    ipcMain.on('set-target-url', (event: any, url: string) => {
      const wasRunning = this.config.isRunning
      if (wasRunning) {
        this.stopProxy()
      }

      this.config.targetUrl = url
      this.saveConfig()
      this.updateTrayMenu()

      if (wasRunning) {
        this.startProxy()
      }
    })

    ipcMain.on('set-proxy-port', (event: any, port: number) => {
      const wasRunning = this.config.isRunning
      if (wasRunning) {
        this.stopProxy()
      }

      this.config.proxyPort = port
      this.saveConfig()
      this.updateTrayMenu()

      if (wasRunning) {
        this.startProxy()
      }
    })

    ipcMain.on('set-https-enabled', (event: any, enabled: boolean) => {
      this.config.httpsEnabled = enabled
      this.saveConfig()
      this.updateTrayMenu()
    })

    this.createTrayIcon()

    // Auto-iniciar si estaba ejecutándose
    if (this.config.isRunning) {
      this.config.isRunning = false // Reset para poder iniciar
      this.startProxy()
    }
  }

  getConfig() {
    return this.config
  }
}
// Inicializar la aplicación
void app.whenReady().then(() => {
  const proxyServer = new ProxyServer()
  proxyServer.initialize()
})

void app.on('window-all-closed', () => {
  // No hacer nada
})
void app.on('before-quit', () => {
  console.log('Finalizando servidor...')
})

void app.on('activate', () => {
  // No hacer nada, solo tray
})
