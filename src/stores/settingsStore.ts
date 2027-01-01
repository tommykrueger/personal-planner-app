import { defineStore } from 'pinia'
import { settingsService, type SettingsChanges } from '../services/settingsService'
import type { UserSettings } from '../types/settings'

interface SettingsState {
  settings: UserSettings
  isLoaded: boolean
}

export const useSettingsStore = defineStore('settings', {
  state: (): SettingsState => ({
    settings: { theme: 'light' },
    isLoaded: false,
  }),
  getters: {
    theme: (state): UserSettings['theme'] => state.settings.theme,
  },
  actions: {
    load(): void {
      if (this.isLoaded) return
      this.settings = settingsService.load()
      this.isLoaded = true
    },
    updateSettings(changes: SettingsChanges): void {
      this.settings = settingsService.update(changes)
    },
    setTheme(theme: UserSettings['theme']): void {
      this.updateSettings({ theme })
    },
  },
})
