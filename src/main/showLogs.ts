import { app, BrowserWindow, BrowserWindowConstructorOptions } from "electron";
import { ProxyServer } from "./main";
import path from "path";

export class LogsWindow {
    window: BrowserWindow | null
    #windowOptions: BrowserWindowConstructorOptions 

    constructor(
        private readonly main: ProxyServer
    ){
        this.#windowOptions = {
            width: 800,
            height: 600,
            frame: true,
            vibrancy: 'fullscreen-ui', // on MacOS
            backgroundMaterial: 'acrylic', // on Windows 11,
            show: false,
            webPreferences: {
                preload: path.join(__dirname, '../preload/preload.js'),
                nodeIntegration: false,
                contextIsolation: true,
                devTools: !app.isPackaged,
            }
        }
    }

    create(){
        this.window = new BrowserWindow(this.#windowOptions)
        void this.window.loadFile(path.join(__dirname, '../app/showLogs/index.html'))

        this.window.on('close', () => {
            this.window?.close()
        })
        this.window.on('closed', () => {
            this.window = null
        })

        this.window.on('ready-to-show', () => {
            // Capture console logs
            const originalLog = console.log
            const originalError = console.error
            const originalWarn = console.warn

            console.log = (...args) => {
                originalLog(...args)
                this.sendMessage('on-console-log', args.map(arg => 
                    typeof arg === 'string' ? arg : JSON.stringify(arg)
                ).join(' '))
            }

            console.error = (...args) => {
                originalError(...args)
                this.sendMessage('on-console-log', `[ERROR] ${args.map(arg => 
                    typeof arg === 'string' ? arg : JSON.stringify(arg)
                ).join(' ')}`)
            }

            console.warn = (...args) => {
                originalWarn(...args)
                this.sendMessage('on-console-log', `[WARN] ${args.map(arg => 
                    typeof arg === 'string' ? arg : JSON.stringify(arg)
                ).join(' ')}`)
            }

            this.window?.setVibrancy('fullscreen-ui')
            this.window?.show()
            if (!app.isPackaged) {
                this.window?.webContents.openDevTools()
            }
        })
    }

    sendMessage(channel: string, message: string){
        if (this.window) {
            this.window.webContents.send(channel, message)
        }
    }
}