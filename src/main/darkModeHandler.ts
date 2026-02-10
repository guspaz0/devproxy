import { app } from 'electron'
import * as fs from 'fs'
import * as path from 'path'

// Interface for dark mode preference
interface DarkModePreference {
  darkMode: boolean;
}

export class DarkModeHandler {
  #darkMode: boolean = false
  #configPath: string

  constructor() {
    this.#configPath = path.join(app.getPath('userData'), 'dark-mode.json')
    this.#darkMode = this.loadDarkModePreference()
  }

  loadDarkModePreference(): boolean {
    try {
      if (fs.existsSync(this.#configPath)) {
        const data = fs.readFileSync(this.#configPath, 'utf-8')
        const preference: DarkModePreference = JSON.parse(data)
        return preference.darkMode
      }
    } catch (error) {
      console.error('Error loading dark mode preference:', error)
    }
    return false
  }

  saveDarkModePreference(darkMode: boolean): void {
    try {
      const preference: DarkModePreference = { darkMode }
      fs.writeFileSync(this.#configPath, JSON.stringify(preference, null, 2))
    } catch (error) {
      console.error('Error saving dark mode preference:', error)
    }
  }

  getDarkMode(): boolean {
    return this.#darkMode
  }

  setDarkMode(darkMode: boolean): void {
    this.#darkMode = darkMode
    this.saveDarkModePreference(darkMode)
  }
}
