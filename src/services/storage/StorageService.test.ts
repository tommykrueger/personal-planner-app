import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DevelopmentPlan } from '../../types/plan'
import { LocalStorageAdapter } from './LocalStorageAdapter'
import { StorageService } from './StorageService'
import { CURRENT_STORAGE_VERSION, STORAGE_KEYS } from './storageKeys'

describe('StorageService', () => {
  let values: Map<string, string>
  let service: StorageService

  const plan: DevelopmentPlan = {
    id: 'plan-1',
    name: 'Plan',
    description: '',
    createdAt: '2027-01-01T10:00:00.000Z',
    updatedAt: '2027-01-01T10:00:00.000Z',
    status: 'active',
    phases: [{
      id: 'phase-1',
      planId: 'plan-1',
      name: 'Phase',
      description: '',
      order: 0,
      durationDays: 30,
      startDate: '2028-02-29',
      endDate: null,
      status: 'active',
      goals: [{
        id: 'goal-1',
        title: 'Ziel',
        description: '',
        category: 'Fitness',
        type: 'boolean',
        frequency: 'daily',
        required: true,
        order: 0,
        active: true,
      }],
    }],
  }

  beforeEach(() => {
    values = new Map()
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => { values.set(key, value) },
        removeItem: (key: string) => { values.delete(key) },
      },
    })
    service = new StorageService(new LocalStorageAdapter())
  })

  afterEach(() => vi.unstubAllGlobals())

  it('initialisiert fehlende Werte und speichert sie getrennt', () => {
    expect(service.initialize()).toEqual({ plans: [], tracking: [], dayNotes: [], settings: { theme: 'light' } })
    expect(JSON.parse(values.get(STORAGE_KEYS.version) ?? '')).toBe(CURRENT_STORAGE_VERSION)
    expect(JSON.parse(values.get(STORAGE_KEYS.plans) ?? '')).toEqual([])
    expect(JSON.parse(values.get(STORAGE_KEYS.tracking) ?? '')).toEqual([])
    expect(JSON.parse(values.get(STORAGE_KEYS.settings) ?? '')).toEqual({ theme: 'light' })
  })

  it('übernimmt gültige unversionierte Daten unverändert und initialisiert nur Fehlendes', () => {
    const raw = JSON.stringify([plan], null, 2)
    values.set(STORAGE_KEYS.plans, raw)
    values.set(STORAGE_KEYS.settings, '{"theme":"dark"}')
    expect(service.initialize()).toEqual({ plans: [plan], tracking: [], dayNotes: [], settings: { theme: 'dark' } })
    expect(values.get(STORAGE_KEYS.plans)).toBe(raw)
    expect(values.get(STORAGE_KEYS.settings)).toBe('{"theme":"dark"}')
    expect(service.initialize().plans).toEqual([plan])
  })

  it('speichert und lädt gültige Änderungen über separate Namespaces', () => {
    service.initialize()
    const tracking = [{
      id: 'entry-1', planId: 'plan-1', phaseId: 'phase-1', goalId: 'goal-1',
      date: '2028-02-29', status: 'completed' as const, updatedAt: '2028-02-29T12:00:00Z',
    }]
    service.savePlans([plan])
    service.saveTracking(tracking)
    service.saveSettings({ theme: 'dark' })
    const restarted = new StorageService(new LocalStorageAdapter())
    expect(restarted.initialize()).toEqual({ plans: [plan], tracking, dayNotes: [], settings: { theme: 'dark' } })
    expect(restarted.getPlans()).toEqual([plan])
    expect(restarted.getTracking()).toEqual(tracking)
    expect(restarted.getSettings()).toEqual({ theme: 'dark' })
  })

  it.each([
    ['unbekannte zukünftige Version', '2', 'unsupported-version'],
    ['unbekannte ältere Version', '0', 'unsupported-version'],
    ['ungültige Version', '"1"', 'unsupported-version'],
    ['ungültiges JSON', '{', 'invalid-json'],
  ])('verweigert %s ohne vorhandene Daten zu ändern', (_description, version, code) => {
    values.set(STORAGE_KEYS.version, version)
    values.set(STORAGE_KEYS.plans, JSON.stringify([plan]))
    const before = [...values]
    expect(() => service.initialize()).toThrowError(expect.objectContaining({ code }))
    expect([...values]).toEqual(before)
  })

  it('validiert alle vorhandenen Daten vor dem Schreiben fehlender Werte', () => {
    values.set(STORAGE_KEYS.settings, '{"theme":"unknown"}')
    const before = [...values]
    expect(() => service.initialize()).toThrowError(expect.objectContaining({
      code: 'invalid-data',
      key: STORAGE_KEYS.settings,
    }))
    expect([...values]).toEqual(before)
  })

  it('lehnt ungültige verschachtelte Daten ab und lässt sie unangetastet', () => {
    const invalid = structuredClone(plan)
    const phase = invalid.phases[0]
    if (!phase) throw new Error('Testphase fehlt')
    phase.startDate = '2027-02-29'
    values.set(STORAGE_KEYS.plans, JSON.stringify([invalid]))
    const before = [...values]
    expect(() => service.initialize()).toThrowError(expect.objectContaining({ code: 'invalid-data' }))
    expect([...values]).toEqual(before)
  })

  it('verweigert Zugriff vor Initialisierung und nach einer Versionsänderung', () => {
    expect(() => service.getPlans()).toThrowError(expect.objectContaining({ code: 'not-initialized' }))
    service.initialize()
    values.set(STORAGE_KEYS.version, '2')
    expect(() => service.savePlans([plan])).toThrowError(expect.objectContaining({ code: 'unsupported-version' }))
    expect(values.get(STORAGE_KEYS.plans)).toBe('[]')
  })

  it('überschreibt keine nach Initialisierung beschädigten Daten', () => {
    service.initialize()
    values.set(STORAGE_KEYS.plans, '{')
    expect(() => service.savePlans([plan])).toThrowError(expect.objectContaining({ code: 'invalid-json' }))
    expect(values.get(STORAGE_KEYS.plans)).toBe('{')
  })

  it('lehnt doppelte IDs ab, ohne bestehende Daten zu ändern', () => {
    service.initialize()
    expect(() => service.savePlans([plan, plan])).toThrowError(expect.objectContaining({ code: 'invalid-data' }))
    expect(values.get(STORAGE_KEYS.plans)).toBe('[]')
  })

  it('kann nach einem abgebrochenen Initialisieren fortfahren, ohne Daten zu ersetzen', () => {
    const raw = JSON.stringify([plan], null, 2)
    values.set(STORAGE_KEYS.plans, raw)
    const storage = window.localStorage
    const setItem = storage.setItem.bind(storage)
    const spy = vi.spyOn(storage, 'setItem').mockImplementation((key, value) => {
      if (key === STORAGE_KEYS.settings) throw new DOMException('full', 'QuotaExceededError')
      setItem(key, value)
    })
    expect(() => service.initialize()).toThrowError(expect.objectContaining({ code: 'quota-exceeded' }))
    expect(values.get(STORAGE_KEYS.plans)).toBe(raw)
    expect(values.has(STORAGE_KEYS.version)).toBe(false)
    spy.mockRestore()
    expect(service.initialize().plans).toEqual([plan])
    expect(values.get(STORAGE_KEYS.plans)).toBe(raw)
  })
})
