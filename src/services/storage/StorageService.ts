import type { DevelopmentPlan } from '../../types/plan'
import type { UserSettings } from '../../types/settings'
import type { DailyTracking, DayNote } from '../../types/tracking'
import type { StorageAdapter } from './StorageAdapter'
import { StorageError } from './StorageError'
import { CURRENT_STORAGE_VERSION, STORAGE_KEYS } from './storageKeys'
import { isDayNotes, isPlans, isTrackingEntries, isUserSettings } from './validation'

export interface StoredData {
  plans: DevelopmentPlan[]
  tracking: DailyTracking[]
  settings: UserSettings
  dayNotes: DayNote[]
}

export function isStoredData(value: unknown): value is StoredData {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const data = value as Record<string, unknown>
  return isPlans(data.plans) && isTrackingEntries(data.tracking)
    && isUserSettings(data.settings) && isDayNotes(data.dayNotes)
}

export class StorageService {
  private initialized = false
  private readonly adapter: StorageAdapter

  constructor(adapter: StorageAdapter) {
    this.adapter = adapter
  }

  initialize(): StoredData {
    this.initialized = false
    this.recoverImport()
    const version = this.adapter.get<unknown>(STORAGE_KEYS.version)
    if (version !== null && version !== CURRENT_STORAGE_VERSION) {
      throw new StorageError(
        'unsupported-version',
        'Die gespeicherte Schema-Version wird nicht unterstützt.',
        STORAGE_KEYS.version,
      )
    }

    const plans = this.readOptional(STORAGE_KEYS.plans, isPlans)
    const tracking = this.readOptional(STORAGE_KEYS.tracking, isTrackingEntries)
    const settings = this.readOptional(STORAGE_KEYS.settings, isUserSettings)
    const dayNotes = this.readOptional(STORAGE_KEYS.dayNotes, isDayNotes)
    const data: StoredData = {
      plans: plans ?? [],
      tracking: tracking ?? [],
      settings: settings ?? { theme: 'light' },
      dayNotes: dayNotes ?? [],
    }

    if (plans === null) this.adapter.set(STORAGE_KEYS.plans, data.plans)
    if (tracking === null) this.adapter.set(STORAGE_KEYS.tracking, data.tracking)
    if (settings === null) this.adapter.set(STORAGE_KEYS.settings, data.settings)
    if (dayNotes === null) this.adapter.set(STORAGE_KEYS.dayNotes, data.dayNotes)
    if (version === null) this.adapter.set(STORAGE_KEYS.version, CURRENT_STORAGE_VERSION)
    this.initialized = true
    return data
  }

  getPlans(): DevelopmentPlan[] {
    return this.readRequired(STORAGE_KEYS.plans, isPlans)
  }

  savePlans(plans: DevelopmentPlan[]): void {
    this.write(STORAGE_KEYS.plans, plans, isPlans)
  }

  getTracking(): DailyTracking[] {
    return this.readRequired(STORAGE_KEYS.tracking, isTrackingEntries)
  }

  saveTracking(tracking: DailyTracking[]): void {
    this.write(STORAGE_KEYS.tracking, tracking, isTrackingEntries)
  }

  getDayNotes(): DayNote[] {
    return this.readRequired(STORAGE_KEYS.dayNotes, isDayNotes)
  }

  saveDayNotes(dayNotes: DayNote[]): void {
    this.write(STORAGE_KEYS.dayNotes, dayNotes, isDayNotes)
  }

  getSettings(): UserSettings {
    return this.readRequired(STORAGE_KEYS.settings, isUserSettings)
  }

  saveSettings(settings: UserSettings): void {
    this.write(STORAGE_KEYS.settings, settings, isUserSettings)
  }

  getAll(): StoredData {
    return {
      plans: this.getPlans(),
      tracking: this.getTracking(),
      settings: this.getSettings(),
      dayNotes: this.getDayNotes(),
    }
  }

  replaceAll(data: StoredData): void {
    if (!isStoredData(data)) {
      throw new StorageError('invalid-data', 'Die Importdaten entsprechen nicht dem erwarteten Format.')
    }
    const previous = this.getAll()
    if (this.adapter.get<unknown>(STORAGE_KEYS.importRecovery) !== null) {
      throw new StorageError('invalid-data', 'Eine ausstehende Wiederherstellung muss zuerst abgeschlossen werden.')
    }
    this.adapter.set(STORAGE_KEYS.importRecovery, previous)
    try {
      this.writeAll(data)
      this.adapter.remove(STORAGE_KEYS.importRecovery)
    } catch (error: unknown) {
      try {
        this.writeAll(previous)
        this.adapter.remove(STORAGE_KEYS.importRecovery)
      } catch (recoveryError: unknown) {
        this.initialized = false
        throw new StorageError(
          'unavailable',
          'Der Import und die Wiederherstellung sind fehlgeschlagen. Die Sicherung bleibt im lokalen Speicher. Bitte Speicherplatz freigeben und die App neu laden.',
          STORAGE_KEYS.importRecovery,
          new AggregateError([error, recoveryError]),
        )
      }
      throw new StorageError('unavailable', 'Der Import ist fehlgeschlagen. Die bisherigen Daten wurden wiederhergestellt.', undefined, error)
    }
  }

  private writeAll(data: StoredData): void {
    this.adapter.set(STORAGE_KEYS.plans, data.plans)
    this.adapter.set(STORAGE_KEYS.tracking, data.tracking)
    this.adapter.set(STORAGE_KEYS.settings, data.settings)
    this.adapter.set(STORAGE_KEYS.dayNotes, data.dayNotes)
  }

  private recoverImport(): void {
    const recovery = this.adapter.get<unknown>(STORAGE_KEYS.importRecovery)
    if (recovery === null) return
    if (!isStoredData(recovery)) {
      throw new StorageError('invalid-data', 'Die Sicherung zur Wiederherstellung ist ungültig.', STORAGE_KEYS.importRecovery)
    }
    if (this.adapter.get<unknown>(STORAGE_KEYS.version) !== CURRENT_STORAGE_VERSION) {
      throw new StorageError('unsupported-version', 'Die Speicher-Version der Wiederherstellung wird nicht unterstützt.', STORAGE_KEYS.version)
    }
    try {
      this.writeAll(recovery)
      this.adapter.remove(STORAGE_KEYS.importRecovery)
    } catch (error: unknown) {
      throw new StorageError('unavailable', 'Die Wiederherstellung ist fehlgeschlagen. Die Sicherung bleibt im lokalen Speicher.', STORAGE_KEYS.importRecovery, error)
    }
  }

  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new StorageError('not-initialized', 'Der Speicher wurde noch nicht initialisiert.')
    }
    if (this.adapter.get<unknown>(STORAGE_KEYS.version) !== CURRENT_STORAGE_VERSION) {
      throw new StorageError('unsupported-version', 'Die gespeicherte Schema-Version hat sich geändert.', STORAGE_KEYS.version)
    }
  }

  private readOptional<T>(key: string, guard: (value: unknown) => value is T): T | null {
    const value = this.adapter.get<unknown>(key)
    if (value === null) return null
    if (!guard(value)) {
      throw new StorageError('invalid-data', 'Gespeicherte Daten entsprechen nicht dem erwarteten Format.', key)
    }
    return value
  }

  private readRequired<T>(key: string, guard: (value: unknown) => value is T): T {
    this.ensureInitialized()
    const value = this.readOptional(key, guard)
    if (value === null) {
      throw new StorageError('invalid-data', 'Gespeicherte Daten fehlen.', key)
    }
    return value
  }

  private write<T>(key: string, value: T, guard: (value: unknown) => value is T): void {
    if (!guard(value)) {
      throw new StorageError('invalid-data', 'Die Daten entsprechen nicht dem erwarteten Format.', key)
    }
    this.readRequired(key, guard)
    this.adapter.set(key, value)
  }
}
