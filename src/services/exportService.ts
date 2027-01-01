import { todayLocal } from '../utils/date'
import { BACKUP_APPLICATION, BACKUP_FORMAT_VERSION, BackupError, type Backup } from './backupFormat'
import { storageService } from './storage'
import type { StorageService } from './storage/StorageService'
import { CURRENT_STORAGE_VERSION } from './storage/storageKeys'

export class ExportService {
  private readonly storage: Pick<StorageService, 'getAll'>

  constructor(storage: Pick<StorageService, 'getAll'>) {
    this.storage = storage
  }

  createBackup(now = new Date()): Backup {
    return {
      metadata: {
        application: BACKUP_APPLICATION,
        formatVersion: BACKUP_FORMAT_VERSION,
        storageVersion: CURRENT_STORAGE_VERSION,
        exportedAt: now.toISOString(),
      },
      data: this.storage.getAll(),
    }
  }

  serialize(backup: Backup): string {
    return JSON.stringify(backup, null, 2)
  }

  download(now = new Date()): void {
    const json = this.serialize(this.createBackup(now))
    let url: string | undefined
    let link: HTMLAnchorElement | undefined
    try {
      url = URL.createObjectURL(new Blob([json], { type: 'application/json;charset=utf-8' }))
      link = document.createElement('a')
      link.href = url
      link.download = `fitmach-plan-backup-${todayLocal(now)}.json`
      document.body.append(link)
      link.click()
    } catch (error: unknown) {
      throw new BackupError('Der Backup-Download konnte nicht gestartet werden.', error)
    } finally {
      link?.remove()
      if (url) {
        const objectUrl = url
        setTimeout(() => URL.revokeObjectURL(objectUrl), 0)
      }
    }
  }
}

export const exportService = new ExportService(storageService)
