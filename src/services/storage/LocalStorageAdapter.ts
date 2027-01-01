import { StorageError } from './StorageError'
import type { StorageAdapter } from './StorageAdapter'

export class LocalStorageAdapter implements StorageAdapter {
  get<T>(key: string): T | null {
    let raw: string | null
    try {
      raw = window.localStorage.getItem(key)
    } catch (error: unknown) {
      throw new StorageError('unavailable', 'LocalStorage konnte nicht gelesen werden.', key, error)
    }

    if (raw === null) return null

    let value: unknown
    try {
      value = JSON.parse(raw)
    } catch (error: unknown) {
      throw new StorageError('invalid-json', 'Gespeicherte Daten enthalten ungültiges JSON.', key, error)
    }
    if (value === null) {
      throw new StorageError('invalid-data', 'Gespeicherte Daten dürfen nicht null sein.', key)
    }
    return value as T
  }

  set<T>(key: string, value: T): void {
    let raw: string | undefined
    try {
      raw = JSON.stringify(value)
    } catch (error: unknown) {
      throw new StorageError('serialization', 'Daten konnten nicht serialisiert werden.', key, error)
    }
    if (raw === undefined || raw === 'null') {
      throw new StorageError('serialization', 'Dieser Wert kann nicht gespeichert werden.', key)
    }
    try {
      window.localStorage.setItem(key, raw)
    } catch (error: unknown) {
      const isQuotaError = error instanceof Error && error.name === 'QuotaExceededError'
      throw new StorageError(
        isQuotaError ? 'quota-exceeded' : 'unavailable',
        isQuotaError ? 'Der lokale Speicher ist voll.' : 'LocalStorage konnte nicht beschrieben werden.',
        key,
        error,
      )
    }
  }

  remove(key: string): void {
    try {
      window.localStorage.removeItem(key)
    } catch (error: unknown) {
      throw new StorageError('unavailable', 'LocalStorage konnte nicht geändert werden.', key, error)
    }
  }
}
