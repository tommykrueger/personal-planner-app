import {
  BACKUP_APPLICATION,
  BACKUP_FORMAT_VERSION,
  BackupError,
  LEGACY_BACKUP_APPLICATION,
  MAX_BACKUP_SIZE,
  type Backup,
  type BackupSummary,
} from './backupFormat'
import { storageService } from './storage'
import { isStoredData, type StorageService } from './storage/StorageService'
import { CURRENT_STORAGE_VERSION } from './storage/storageKeys'
import { isTimestamp } from './storage/validation'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export class ImportService {
  private readonly storage: Pick<StorageService, 'replaceAll'>

  constructor(storage: Pick<StorageService, 'replaceAll'>) {
    this.storage = storage
  }

  async readFile(file: File): Promise<Backup> {
    if (!file.name.toLowerCase().endsWith('.json')) {
      throw new BackupError('Bitte eine JSON-Datei auswählen.')
    }
    if (file.size === 0 || file.size > MAX_BACKUP_SIZE) {
      throw new BackupError('Die Datei ist leer oder größer als 10 MiB.')
    }
    let text: string
    try {
      text = await file.text()
    } catch (error: unknown) {
      throw new BackupError('Die Backup-Datei konnte nicht gelesen werden.', error)
    }
    return this.parse(text)
  }

  parse(text: string): Backup {
    let value: unknown
    try {
      value = JSON.parse(text)
    } catch (error: unknown) {
      throw new BackupError('Die Datei enthält kein gültiges JSON.', error)
    }
    if (!isRecord(value) || !isRecord(value.metadata)) {
      throw new BackupError('Die Backup-Metadaten fehlen oder sind ungültig.')
    }
    const metadata = value.metadata
    const application = metadata.application
    const isSupportedApplication =
      application === BACKUP_APPLICATION || application === LEGACY_BACKUP_APPLICATION
    if (!isSupportedApplication || !isTimestamp(metadata.exportedAt)) {
      throw new BackupError('Die Backup-Metadaten sind ungültig.')
    }
    if (metadata.formatVersion !== BACKUP_FORMAT_VERSION || metadata.storageVersion !== CURRENT_STORAGE_VERSION) {
      throw new BackupError('Die Backup- oder Speicher-Version wird nicht unterstützt.')
    }
    if (!isStoredData(value.data)) {
      throw new BackupError('Die Backup-Daten sind unvollständig oder ungültig.')
    }
    return {
      metadata: {
        application,
        formatVersion: BACKUP_FORMAT_VERSION,
        storageVersion: CURRENT_STORAGE_VERSION,
        exportedAt: metadata.exportedAt,
      },
      data: value.data,
    }
  }

  summarize(backup: Backup): BackupSummary {
    const phases = backup.data.plans.flatMap((plan) => plan.phases)
    return {
      plans: backup.data.plans.length,
      phases: phases.length,
      goals: phases.reduce((count, phase) => count + phase.goals.length, 0),
      tracking: backup.data.tracking.length,
      dayNotes: backup.data.dayNotes.length,
      exportedAt: backup.metadata.exportedAt,
    }
  }

  import(backup: Backup): void {
    const checked = this.parse(JSON.stringify(backup))
    this.storage.replaceAll(checked.data)
  }
}

export const importService = new ImportService(storageService)
