import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BACKUP_APPLICATION, LEGACY_BACKUP_APPLICATION, MAX_BACKUP_SIZE } from './backupFormat'
import { ExportService } from './exportService'
import { ImportService } from './importService'
import type { StorageAdapter } from './storage/StorageAdapter'
import { StorageService, type StoredData } from './storage/StorageService'
import { STORAGE_KEYS } from './storage/storageKeys'

class MemoryAdapter implements StorageAdapter {
  readonly values = new Map<string, unknown>()

  get<T>(key: string): T | null {
    return this.values.has(key) ? structuredClone(this.values.get(key)) as T : null
  }

  set<T>(key: string, value: T): void {
    this.values.set(key, structuredClone(value))
  }

  remove(key: string): void {
    this.values.delete(key)
  }
}

const timestamp = '2027-01-01T12:00:00.000Z'
const data: StoredData = {
  plans: [{
    id: 'plan', name: 'Plan', description: '', status: 'active', createdAt: timestamp, updatedAt: timestamp,
    phases: [{
      id: 'phase', planId: 'plan', name: 'Phase', description: '', order: 0, durationDays: 1,
      startDate: '2027-01-01', endDate: '2027-01-01', status: 'active',
      goals: [{
        id: 'goal', title: 'Ziel', description: '', category: '', type: 'boolean', frequency: 'daily',
        required: true, order: 0, active: true,
      }],
    }],
  }],
  tracking: [{
    id: 'entry', planId: 'plan', phaseId: 'phase', goalId: 'goal', date: '2027-01-01',
    status: 'completed', updatedAt: timestamp,
  }],
  dayNotes: [{ id: 'note', planId: 'plan', date: '2027-01-01', text: 'Notiz', createdAt: timestamp, updatedAt: timestamp }],
  settings: { theme: 'dark', updatedAt: timestamp },
}

describe('Backup-Export und -Import', () => {
  let adapter: MemoryAdapter
  let storage: StorageService
  let exporter: ExportService
  let importer: ImportService

  beforeEach(() => {
    adapter = new MemoryAdapter()
    storage = new StorageService(adapter)
    storage.initialize()
    exporter = new ExportService(storage)
    importer = new ImportService(storage)
  })

  it('exportiert alle Datensätze mit lesbarem JSON und versionierten Metadaten ohne Änderung', () => {
    storage.replaceAll(data)
    const before = structuredClone([...adapter.values])
    const backup = exporter.createBackup(new Date(timestamp))
    const json = exporter.serialize(backup)
    expect(backup).toEqual({
      metadata: { application: 'Personal Task Planner', formatVersion: 1, storageVersion: 1, exportedAt: timestamp },
      data,
    })
    expect(JSON.parse(json)).toEqual(backup)
    expect(json).toContain('\n  "metadata"')
    expect([...adapter.values]).toEqual(before)
  })

  it('exportiert auch einen leeren Datenbestand vollständig', () => {
    expect(exporter.createBackup(new Date(timestamp)).data).toEqual({
      plans: [], tracking: [], dayNotes: [], settings: { theme: 'light' },
    })
  })

  it('startet den Download mit Datumsnamen und gibt die Objekt-URL frei', () => {
    const link = { href: '', download: '', click: vi.fn(), remove: vi.fn() }
    const append = vi.fn()
    vi.stubGlobal('document', { createElement: () => link, body: { append } })
    vi.useFakeTimers()
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup')
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    try {
      exporter.download(new Date(2027, 0, 1, 12))
      expect(link.download).toBe('fitmach-plan-backup-2027-01-01.json')
      expect(link.href).toBe('blob:backup')
      expect(link.click).toHaveBeenCalledOnce()
      expect(link.remove).toHaveBeenCalledOnce()
      const blob = create.mock.calls[0]?.[0]
      expect(blob).toBeInstanceOf(Blob)
      if (!(blob instanceof Blob)) throw new Error('Backup-Blob fehlt')
      expect(blob.type).toBe('application/json;charset=utf-8')
      vi.runAllTimers()
      expect(revoke).toHaveBeenCalledWith('blob:backup')
    } finally {
      create.mockRestore()
      revoke.mockRestore()
      vi.useRealTimers()
      vi.unstubAllGlobals()
    }
  })

  it('liest eine gültige JSON-Datei und erstellt eine Zusammenfassung', async () => {
    storage.replaceAll(data)
    const json = exporter.serialize(exporter.createBackup(new Date(timestamp)))
    const backup = await importer.readFile(new File([json], 'backup.json', { type: 'application/json' }))
    expect(backup.data).toEqual(data)
    expect(importer.summarize(backup)).toEqual({
      plans: 1, phases: 1, goals: 1, tracking: 1, dayNotes: 1, exportedAt: timestamp,
    })
  })

  it('accepts backups exported under the previous application name', () => {
    const backup = exporter.createBackup(new Date(timestamp))
    backup.metadata.application = LEGACY_BACKUP_APPLICATION

    expect(importer.parse(JSON.stringify(backup)).metadata.application).toBe(LEGACY_BACKUP_APPLICATION)
  })

  it.each([
    ['ungültiges JSON', '{'],
    ['leeres JSON', ''],
    ['fehlende Metadaten', '{"data":{}}'],
    ['fehlende Tagesnotizen', JSON.stringify({
      metadata: { application: BACKUP_APPLICATION, formatVersion: 1, storageVersion: 1, exportedAt: timestamp },
      data: { plans: [], tracking: [], settings: { theme: 'light' } },
    })],
    ['falsche Datentypen', JSON.stringify({
      metadata: { application: BACKUP_APPLICATION, formatVersion: 1, storageVersion: 1, exportedAt: timestamp },
      data: { plans: 'invalid', tracking: [], dayNotes: [], settings: { theme: 'light' } },
    })],
    ['unbekannte Formatversion', JSON.stringify({
      metadata: { application: BACKUP_APPLICATION, formatVersion: 2, storageVersion: 1, exportedAt: timestamp },
      data,
    })],
    ['unbekannte Speicherversion', JSON.stringify({
      metadata: { application: BACKUP_APPLICATION, formatVersion: 1, storageVersion: 2, exportedAt: timestamp },
      data,
    })],
  ])('lehnt %s ohne Speicheränderung ab', (_name, text) => {
    const before = structuredClone([...adapter.values])
    expect(() => importer.parse(text)).toThrow()
    expect([...adapter.values]).toEqual(before)
  })

  it('lehnt leere, zu große und nicht als JSON benannte Dateien ab', async () => {
    await expect(importer.readFile(new File([], 'empty.json'))).rejects.toThrow('leer')
    await expect(importer.readFile(new File(['x'], 'backup.txt'))).rejects.toThrow('JSON-Datei')
    const oversized = new File([new Uint8Array(MAX_BACKUP_SIZE + 1)], 'big.json')
    await expect(importer.readFile(oversized)).rejects.toThrow('größer')
  })

  it('lehnt verschachtelte ungültige Daten ab und erhält unbekannte Datenfelder', () => {
    const backup = exporter.createBackup(new Date(timestamp))
    const invalid = structuredClone(data)
    const goal = invalid.plans[0]?.phases[0]?.goals[0]
    if (!goal) throw new Error('Testziel fehlt')
    goal.title = ''
    const parsed: unknown = JSON.parse(JSON.stringify({ ...backup, data: invalid }))
    if (typeof parsed !== 'object' || parsed === null) throw new Error('Backup fehlt')
    const invalidJson = JSON.stringify(parsed).replace('"title":""', '"title":3')
    expect(() => importer.parse(invalidJson)).toThrow('ungültig')

    const extraData = { ...data, settings: { ...data.settings, additionalField: 'erhalten' } }
    const result = importer.parse(JSON.stringify({ ...backup, data: extraData }))
    expect(result.data.settings).toEqual(extraData.settings)
  })

  it('ersetzt sämtliche Daten erst nach dem Import', () => {
    const backup = importer.parse(JSON.stringify({
      metadata: { application: BACKUP_APPLICATION, formatVersion: 1, storageVersion: 1, exportedAt: timestamp },
      data,
    }))
    expect(storage.getAll().plans).toEqual([])
    importer.import(backup)
    expect(storage.getAll()).toEqual(data)
    expect(adapter.get(STORAGE_KEYS.importRecovery)).toBeNull()
  })

  it('stellt die alten Daten wieder her, wenn ein Schreibvorgang fehlschlägt', () => {
    const before = storage.getAll()
    const set = adapter.set.bind(adapter)
    let failed = false
    vi.spyOn(adapter, 'set').mockImplementation((key, value) => {
      if (key === STORAGE_KEYS.tracking && !failed) {
        failed = true
        throw new Error('Speicher voll')
      }
      set(key, value)
    })
    expect(() => storage.replaceAll(data)).toThrow('wiederhergestellt')
    expect(storage.getAll()).toEqual(before)
    expect(adapter.get(STORAGE_KEYS.importRecovery)).toBeNull()
  })

  it('behält den Wiederherstellungspunkt und repariert ihn beim nächsten Start', () => {
    const before = storage.getAll()
    const set = adapter.set.bind(adapter)
    const spy = vi.spyOn(adapter, 'set').mockImplementation((key, value) => {
      if (key === STORAGE_KEYS.tracking) throw new Error('Speicher nicht verfügbar')
      set(key, value)
    })
    expect(() => storage.replaceAll(data)).toThrow('Sicherung bleibt')
    expect(adapter.get(STORAGE_KEYS.importRecovery)).toEqual(before)
    expect(() => storage.getAll()).toThrow('nicht initialisiert')
    spy.mockRestore()
    const restarted = new StorageService(adapter)
    expect(restarted.initialize()).toEqual(before)
    expect(adapter.get(STORAGE_KEYS.importRecovery)).toBeNull()
  })

  it('ändert keine Daten, wenn der Wiederherstellungspunkt nicht gespeichert werden kann', () => {
    const before = structuredClone([...adapter.values])
    const set = adapter.set.bind(adapter)
    vi.spyOn(adapter, 'set').mockImplementation((key, value) => {
      if (key === STORAGE_KEYS.importRecovery) throw new Error('Speicher voll')
      set(key, value)
    })
    expect(() => storage.replaceAll(data)).toThrow()
    expect([...adapter.values]).toEqual(before)
  })
})
