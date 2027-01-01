import type { StoredData } from './storage/StorageService'

export const BACKUP_APPLICATION = 'Personal Task Planner'
export const LEGACY_BACKUP_APPLICATION = 'Personal Development Planner'
export const BACKUP_FORMAT_VERSION = 1
export const MAX_BACKUP_SIZE = 10 * 1024 * 1024

export interface Backup {
  metadata: {
    application: string
    formatVersion: number
    storageVersion: number
    exportedAt: string
  }
  data: StoredData
}

export interface BackupSummary {
  plans: number
  phases: number
  goals: number
  tracking: number
  dayNotes: number
  exportedAt: string
}

export class BackupError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause })
    this.name = 'BackupError'
  }
}
