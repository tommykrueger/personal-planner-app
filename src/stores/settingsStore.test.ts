import { createPinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { storageService } from '../services/storage'
import { STORAGE_KEYS } from '../services/storage/storageKeys'
import { useSettingsStore } from './settingsStore'

describe('settingsStore', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('übernimmt gespeicherte Einstellungen und ändert den Store nur nach erfolgreichem Speichern', () => {
    const values = new Map<string, string>([[STORAGE_KEYS.settings, '{"theme":"dark"}']])
    let full = false
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => {
          if (full) throw new DOMException('full', 'QuotaExceededError')
          values.set(key, value)
        },
        removeItem: (key: string) => { values.delete(key) },
      },
    })
    storageService.initialize()
    const store = useSettingsStore(createPinia())
    store.load()
    expect(store.theme).toBe('dark')

    store.setTheme('light')
    expect(store.theme).toBe('light')
    expect(storageService.getSettings().theme).toBe('light')

    full = true
    expect(() => store.setTheme('dark')).toThrowError(expect.objectContaining({ code: 'quota-exceeded' }))
    expect(store.theme).toBe('light')
    expect(storageService.getSettings().theme).toBe('light')
  })
})
