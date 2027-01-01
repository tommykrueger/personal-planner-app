import type { UserSettings } from '../types/settings'
import { storageService } from './storage'
import type { StorageService } from './storage/StorageService'

export type SettingsChanges = Partial<Omit<UserSettings, 'updatedAt'>>

type SettingsRepository = Pick<StorageService, 'getSettings' | 'saveSettings'>

export class SettingsService {
  private readonly repository: SettingsRepository

  constructor(repository: SettingsRepository) {
    this.repository = repository
  }

  load(): UserSettings {
    return this.repository.getSettings()
  }

  update(changes: SettingsChanges): UserSettings {
    const current = this.repository.getSettings()
    const next: UserSettings = { ...current, ...changes }
    if (next.theme === current.theme) return current

    next.updatedAt = new Date().toISOString()
    this.repository.saveSettings(next)
    return next
  }
}

export const settingsService = new SettingsService(storageService)
