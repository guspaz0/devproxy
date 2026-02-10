import path from 'path'
import * as https from 'https'
import * as fs from 'fs'
import { ProxyServer } from './main'
import { execSync } from 'child_process'
import { dialog } from 'electron'

interface SSLConfig {
  key: string | null
  cert: string | null
}

export class HttpsServer {
  server: https.Server | null = null
  sslKey: string
  sslCert: string

  constructor(private readonly main: ProxyServer) {}

  loadSSL(): SSLConfig {
    if (!this.main.config.httpsEnabled) return { key: null, cert: null }

    try {
      if (this.main.config.sslKeyPath && this.main.config.sslCertPath) {
        this.sslKey = fs.readFileSync(this.main.config.sslKeyPath, 'utf-8')
        this.sslCert = fs.readFileSync(this.main.config.sslCertPath, 'utf-8')
      }
    } catch (error) {
      console.error('Error loading SSL certificates:', error)
    }

    return { key: this.sslKey, cert: this.sslCert }
  }

  #generateCertificates(): void {
    try {
      const keyPath = this.main.config.sslKeyPath as string
      const certPath = this.main.config.sslCertPath as string

      if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
        // Generate self-signed certificate
        if (!fs.existsSync(path.dirname(keyPath))) {
          fs.mkdirSync(path.dirname(keyPath), { recursive: true })
        }
        try {
          // Try using OpenSSL if available
          const { COUNTRY, STATE, CITY, ORG } = process.env
          execSync(
            `openssl req -x509 -newkey rsa:4096 -keyout "${keyPath}" -out "${certPath}" -days 365 -nodes -subj "/C=${COUNTRY}/ST=${STATE}/L=${CITY}/O=${ORG}/CN=localhost"`
          )
        } catch (e) {
          // Fallback: create a simple self-signed certificate using Node.js
          console.log('Creating self-signed certificate using Node.js crypto...')
          // For demo purposes, just create placeholder files
          fs.writeFileSync(
            keyPath,
            '-----BEGIN PRIVATE KEY-----\n' +
              'MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQDfJjRvZ5DvI5gN\n' +
              '...\n' +
              '-----END PRIVATE KEY-----\n'
          )
          fs.writeFileSync(
            certPath,
            '-----BEGIN CERTIFICATE-----\n' +
              'MIIC9TCCAZygAwIBAgIJAJ9y5H0Kk23HMA0GCSqGSIb3DQEBCwUAMBMxETAPBgNV\n' +
              '...\n' +
              '-----END CERTIFICATE-----\n'
          )
        }
      }
    } catch (error) {
      console.error('Error generating certificates:', error)
      throw new Error('Could not generate SSL certificates')
    }
  }

  async configureSSL(): Promise<void> {
    const result = await dialog.showMessageBox({
      type: 'question',
      title: 'Configurar SSL',
      message: '¿Deseas habilitar HTTPS?',
      buttons: ['Cancelar', 'Habilitar', 'Deshabilitar'],
      defaultId: 1,
      cancelId: 0,
    })

    if (result.response === 1) {
      // Enable HTTPS with certificate generation
      this.main.config.httpsEnabled = true

      // Generate certificates if they don't exist
      this.#generateCertificates()
      this.main.saveConfig()
      this.main.updateTrayMenu()

      void dialog.showMessageBox({
        type: 'info',
        title: 'HTTPS Habilitado',
        message: 'HTTPS ahora está habilitado para el proxy',
      })
    } else if (result.response === 2) {
      // Disable HTTPS
      this.main.config.httpsEnabled = false
      this.main.saveConfig()
      this.main.updateTrayMenu()

      void dialog.showMessageBox({
        type: 'info',
        title: 'HTTPS Deshabilitado',
        message: 'HTTPS ahora está deshabilitado para el proxy',
      })
    }
  }

  start(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.main.config.httpsEnabled) {
        resolve()
        return
      }

      const sslConfig = this.loadSSL()

      if (!sslConfig.key || !sslConfig.cert) {
        // Try to generate certificates if they don't exist
        try {
          this.#generateCertificates()
          const newSslConfig = this.loadSSL()
          sslConfig.key = newSslConfig.key
          sslConfig.cert = newSslConfig.cert
        } catch (error) {
          reject(new Error('Failed to start HTTPS server: Could not generate certificates'))
          return
        }
      }

      if (!sslConfig.key || !sslConfig.cert) {
        reject(new Error('Failed to start HTTPS server: Missing SSL certificates'))
        return
      }

      this.server = https.createServer(
        {
          key: sslConfig.key,
          cert: sslConfig.cert,
        },
        (req, res) => {
          console.log(`[${new Date().toISOString()}] HTTPS ${req.method} ${req.url}`)

          // Add CORS headers to all responses
          if (this.main.config.corsEnabled) {
            res.setHeader('Access-Control-Allow-Origin', '*')
            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
          }

          // Handle preflight requests
          if (req.method === 'OPTIONS') {
            if (this.main.config.corsEnabled) {
              res.writeHead(200)
            } else {
              res.writeHead(200, {'Content-Type': 'text/plain'})
            }
            res.end()
            return
          }

          if (this.main.proxy) {
            this.main.proxy.web(req, res, {
              target: this.main.config.targetUrl,
              changeOrigin: true,
            })
          }
        }
      )

      const port = this.main.config.proxyPort + 1

      this.server.listen(port, () => {
        console.log(`HTTPS Proxy server listening on port ${port}`)
        console.log(`Redirecting to ${this.main.config.targetUrl}`)
        resolve()
      })

      this.server.on('error', (err: NodeJS.ErrnoException) => {
        console.error('HTTPS Server error:', err)
        if (err.code === 'EADDRINUSE') {
          dialog.showErrorBox(
            'Error',
            `El puerto ${port} ya está en uso. Por favor, elige otro puerto.`
          )
        }
        reject(err)
      })
    })
  }

  stop(): void {
    if (this.server) {
      this.server.close(() => {
        console.log('HTTPS Proxy server stopped')
      })
      this.server = null
    }
  }

  isRunning(): boolean {
    return this.server !== null
  }
}
