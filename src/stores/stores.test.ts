import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { storageService } from '../services/storage'
import { STORAGE_KEYS } from '../services/storage/storageKeys'
import type { GoalReference } from '../services/trackingService'
import type { DevelopmentPlan } from '../types/plan'
import { byOrder } from '../utils/calculations'
import { initializeStores } from './initializeStores'
import { usePlanStore } from './planStore'
import { useTrackingStore } from './trackingStore'

const timestamp = '2027-01-01T10:00:00.000Z'

const seededPlan: DevelopmentPlan = {
  id: 'plan-1',
  name: 'Fitness',
  description: '',
  createdAt: timestamp,
  updatedAt: timestamp,
  status: 'active',
  phases: [{
    id: 'phase-1',
    planId: 'plan-1',
    name: 'Start',
    description: '',
    order: 0,
    durationDays: 30,
    startDate: '2027-01-01',
    endDate: '2027-01-30',
    status: 'active',
    goals: [{
      id: 'goal-1',
      title: 'Wasser',
      description: '',
      category: 'Gesundheit',
      type: 'numeric',
      frequency: 'daily',
      targetValue: 1,
      unit: 'l',
      required: true,
      order: 0,
      active: true,
    }],
  }],
}

const reference: GoalReference = { planId: 'plan-1', phaseId: 'phase-1', goalId: 'goal-1', date: '2027-01-01' }

let values: Map<string, string>
let writes: string[]
let failingKey: string | null

/** Neue Pinia-Instanz über demselben Speicher, entspricht einem Neuladen der Seite. */
function startApp() {
  const pinia = createPinia()
  setActivePinia(pinia)
  initializeStores(pinia)
  return { pinia, plans: usePlanStore(), tracking: useTrackingStore() }
}

function seed(): void {
  values.set(STORAGE_KEYS.plans, JSON.stringify([seededPlan]))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2027, 1, 1, 12))
  values = new Map()
  writes = []
  failingKey = null
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (key === failingKey) throw new DOMException('full', 'QuotaExceededError')
        writes.push(key)
        values.set(key, value)
      },
      removeItem: (key: string) => { values.delete(key) },
    },
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('initializeStores', () => {
  it('lädt gespeicherte Daten nur einmal pro Pinia-Instanz', () => {
    seed()
    const { pinia, plans } = startApp()
    const initialize = vi.spyOn(storageService, 'initialize')
    initializeStores(pinia)

    expect(initialize).not.toHaveBeenCalled()
    expect(plans.activePlan?.id).toBe('plan-1')
    initialize.mockRestore()
  })
})

describe('planStore', () => {
  it('erstellt Pläne und behält sie nach erneutem Laden', () => {
    const { plans } = startApp()
    const created = plans.createPlan({ name: '  Lernen  ' })

    expect(created).toMatchObject({ name: 'Lernen', status: 'draft', phases: [] })
    expect(startApp().plans.planById(created.id)).toEqual(created)
  })

  it('lehnt leere Namen und unbekannte IDs ohne Schreibzugriff ab', () => {
    const { plans } = startApp()
    writes = []

    expect(() => plans.createPlan({ name: '  ' })).toThrowError(expect.objectContaining({ code: 'validation' }))
    expect(() => plans.deletePlan('missing')).toThrowError(expect.objectContaining({ code: 'not-found' }))
    expect(() => plans.duplicatePlan('missing')).toThrowError(expect.objectContaining({ code: 'not-found' }))
    expect(writes).toEqual([])
    expect(plans.activePlan).toBeNull()
  })

  it('hält höchstens einen Plan aktiv und schreibt ohne Änderung nicht', () => {
    seed()
    const { plans } = startApp()
    const second = plans.createPlan({ name: 'Zweiter' })
    plans.activatePlan(second.id)

    expect(plans.activePlan?.id).toBe(second.id)
    expect(plans.planById('plan-1')?.status).toBe('draft')

    writes = []
    plans.activatePlan(second.id)
    plans.updatePlan(second.id, { name: 'Zweiter' })
    expect(writes).toEqual([])

    plans.archivePlan(second.id)
    expect(plans.activePlan).toBeNull()
  })

  it('dupliziert mit neuen IDs, ohne Termine und Tracking', () => {
    seed()
    const { plans, tracking } = startApp()
    tracking.recordGoal(reference, { status: 'completed' })
    const copy = plans.duplicatePlan('plan-1')
    const phase = copy.phases[0]

    expect(copy).toMatchObject({ name: 'Fitness (Kopie)', status: 'draft' })
    expect(copy.id).not.toBe('plan-1')
    expect(phase).toMatchObject({ planId: copy.id, status: 'draft', startDate: null, endDate: null })
    expect(phase?.id).not.toBe('phase-1')
    expect(phase?.goals[0]?.id).not.toBe('goal-1')
    expect(tracking.entries).toHaveLength(1)
  })

  it('löscht Plan und zugehöriges Tracking dauerhaft', () => {
    seed()
    const { plans, tracking } = startApp()
    tracking.recordGoal(reference, { status: 'completed' })
    plans.deletePlan('plan-1')

    expect(tracking.entries).toEqual([])
    const reloaded = startApp()
    expect(reloaded.plans.plans).toEqual([])
    expect(reloaded.tracking.entries).toEqual([])
  })

  it('stellt den Plan wieder her, wenn das Tracking nicht gelöscht werden kann', () => {
    seed()
    const { plans, tracking } = startApp()
    tracking.recordGoal(reference, { status: 'completed' })
    failingKey = STORAGE_KEYS.tracking

    expect(() => plans.deletePlan('plan-1')).toThrowError(expect.objectContaining({ code: 'quota-exceeded' }))
    expect(plans.plans).toHaveLength(1)
    expect(tracking.entries).toHaveLength(1)
    expect(startApp().plans.plans).toHaveLength(1)
  })

  it('überschreibt keine zwischenzeitlich gespeicherten Pläne', () => {
    const first = startApp().plans
    const second = startApp().plans
    first.createPlan({ name: 'A' })
    second.createPlan({ name: 'B' })

    expect(startApp().plans.plans.map((plan) => plan.name)).toEqual(['A', 'B'])
  })
})

describe('planStore: Phasen und Ziele', () => {
  beforeEach(seed)

  const phaseInput = { name: 'Aufbau', description: '', durationDays: 30, startDate: null }

  function phasesOf(plans: ReturnType<typeof usePlanStore>) {
    return plans.planById('plan-1')?.phases ?? []
  }

  it('berechnet Termine, sortiert Phasen um und schreibt ohne Änderung nicht', () => {
    const { plans } = startApp()
    plans.createPhase('plan-1', { ...phaseInput, startDate: '2028-02-01' })
    const added = phasesOf(plans)[1]!
    expect(added).toMatchObject({ order: 1, status: 'scheduled', endDate: '2028-03-01' })

    plans.movePhase('plan-1', added.id, -1)
    expect(byOrder(phasesOf(plans)).map((phase) => phase.name)).toEqual(['Aufbau', 'Start'])

    writes = []
    plans.movePhase('plan-1', added.id, -1)
    plans.updatePhase('plan-1', added.id, { ...phaseInput, startDate: '2028-02-01' })
    expect(writes).toEqual([])
    expect(() => plans.createPhase('plan-1', { ...phaseInput, durationDays: 0 }))
      .toThrowError(expect.objectContaining({ code: 'validation' }))
  })

  it('schließt beim Start die aktive Phase ab und erhält ihr Tracking', () => {
    const { plans, tracking } = startApp()
    tracking.recordGoal(reference, { status: 'completed' })
    plans.createPhase('plan-1', phaseInput)
    const next = phasesOf(plans)[1]!
    plans.startPhase('plan-1', next.id, '2027-12-15')

    const reloaded = startApp()
    expect(phasesOf(reloaded.plans)).toMatchObject([
      { id: 'phase-1', status: 'completed', completedAt: '2027-02-01' },
      { id: next.id, status: 'active', startDate: '2027-12-15', endDate: '2028-01-13' },
    ])
    expect(reloaded.tracking.entries).toHaveLength(1)
    expect(() => reloaded.plans.startPhase('plan-1', 'phase-1', '2028-01-01'))
      .toThrowError(expect.objectContaining({ code: 'validation' }))
  })

  it('aktiviert beim Phasenstart den Plan und deaktiviert den bisherigen', () => {
    const { plans } = startApp()
    const other = plans.createPlan({ name: 'Lernen' })
    plans.createPhase(other.id, phaseInput)
    plans.startPhase(other.id, plans.planById(other.id)!.phases[0]!.id, '2027-01-01')

    expect(plans.activePlan?.id).toBe(other.id)
    expect(plans.planById('plan-1')?.status).toBe('draft')
    expect(phasesOf(plans)[0]?.status).toBe('active')
  })

  it('löscht eine Phase mit Tracking und nummeriert die übrigen neu', () => {
    const { plans, tracking } = startApp()
    tracking.recordGoal(reference, { status: 'completed' })
    plans.createPhase('plan-1', phaseInput)
    plans.deletePhase('plan-1', 'phase-1')

    expect(phasesOf(plans)).toMatchObject([{ name: 'Aufbau', order: 0 }])
    expect(tracking.entries).toEqual([])
    expect(startApp().tracking.entries).toEqual([])
  })

  it('legt Ziele an, ändert den Typ und die Reihenfolge', () => {
    const { plans } = startApp()
    const input = {
      title: 'Obst', description: '', category: 'Ernährung',
      type: 'boolean', frequency: 'daily', required: false,
    } as const
    plans.createGoal('plan-1', 'phase-1', input)
    const goals = () => phasesOf(plans)[0]!.goals
    plans.moveGoal('plan-1', 'phase-1', goals()[1]!.id, -1)
    expect(byOrder(goals()).map((goal) => goal.title)).toEqual(['Obst', 'Wasser'])

    plans.updateGoal('plan-1', 'phase-1', 'goal-1', { ...input, title: 'Trinken', targetValue: 2, unit: 'l' })
    const changed = goals().find((goal) => goal.id === 'goal-1')
    expect(changed).toMatchObject({ title: 'Trinken', type: 'boolean' })
    expect(changed).not.toHaveProperty('targetValue')
    expect(changed).not.toHaveProperty('unit')
    expect(() => plans.createGoal('plan-1', 'phase-1', { ...input, type: 'numeric' }))
      .toThrowError(expect.objectContaining({ code: 'validation' }))
  })
})

describe('trackingStore', () => {
  beforeEach(seed)

  it('führt pro Ziel und Datum genau einen Eintrag und behält ihn nach erneutem Laden', () => {
    const { tracking } = startApp()
    const created = tracking.recordGoal(reference, { status: 'completed', value: 1.5 })
    const changed = tracking.recordGoal(reference, { status: 'failed', value: null })
    tracking.saveNote(reference, 'Müde')
    tracking.recordGoal({ ...reference, date: '2027-01-02' }, { status: 'skipped' })

    expect(changed.id).toBe(created.id)
    expect(changed).not.toHaveProperty('value')
    const reloaded = startApp().tracking
    expect(reloaded.entries).toHaveLength(2)
    expect(reloaded.entriesByDate('2027-01-01')).toMatchObject([{ id: created.id, status: 'failed', note: 'Müde' }])
    expect(reloaded.entriesByDate('2027-01-01', 'other')).toEqual([])
    expect(reloaded.entriesByPhase('phase-1')).toHaveLength(2)
  })

  it('ändert bestehende Einträge und schreibt nur bei Änderungen', () => {
    const { tracking } = startApp()
    const entry = tracking.recordGoal(reference, { status: 'completed' })
    writes = []

    tracking.recordGoal(reference, { status: 'completed' })
    tracking.updateEntry(entry.id, {})
    tracking.saveNote(reference, '')
    expect(writes).toEqual([])

    tracking.updateEntry(entry.id, { note: 'Gut' })
    expect(writes).toEqual([STORAGE_KEYS.tracking])
    tracking.saveNote(reference, '')
    expect(tracking.entries[0]).not.toHaveProperty('note')
  })

  it('legt für fehlende Ziele, Einträge und leere Notizen nichts an', () => {
    const { tracking } = startApp()
    writes = []

    expect(() => tracking.recordGoal({ ...reference, goalId: 'missing' }, { status: 'completed' }))
      .toThrowError(expect.objectContaining({ code: 'not-found' }))
    expect(() => tracking.updateEntry('missing', { status: 'completed' }))
      .toThrowError(expect.objectContaining({ code: 'not-found' }))
    expect(tracking.saveNote(reference, '   ')).toBeNull()
    expect(tracking.entriesByDate(reference.date)).toEqual([])
    expect(writes).toEqual([])
  })

  it('wechselt den Status eines Tages und behält jeden Wechsel nach erneutem Laden', () => {
    for (const status of ['completed', 'failed', 'skipped', 'pending'] as const) {
      startApp().tracking.recordGoal(reference, { status })
      expect(startApp().tracking.entries).toMatchObject([{ status }])
    }
  })

  it('dokumentiert keine zukünftigen Tage', () => {
    const { tracking } = startApp()
    const tomorrow = { ...reference, date: '2027-02-02' }
    writes = []

    const rejected = expect.objectContaining({ code: 'validation' })
    expect(() => tracking.recordGoal(tomorrow, { status: 'completed' })).toThrowError(rejected)
    expect(() => tracking.saveNote(tomorrow, 'x')).toThrowError(rejected)
    expect(() => tracking.saveDayNote('plan-1', tomorrow.date, 'x')).toThrowError(rejected)
    expect(writes).toEqual([])
  })

  it('führt pro Tag eine Notiz, entfernt sie bei leerem Text und mit dem Plan', () => {
    const { plans, tracking } = startApp()
    tracking.saveDayNote('plan-1', '2027-01-01', 'Gut')
    tracking.saveDayNote('plan-1', '2027-01-01', 'Sehr gut')
    tracking.saveDayNote('plan-1', '2027-01-02', 'Müde')
    tracking.saveDayNote('plan-1', '2027-01-02', '  ')

    expect(startApp().tracking.dayNotes).toMatchObject([{ date: '2027-01-01', text: 'Sehr gut' }])
    expect(tracking.entries).toEqual([])

    plans.deletePlan('plan-1')
    expect(tracking.dayNotes).toEqual([])
    expect(startApp().tracking.dayNotes).toEqual([])
  })

  it('behält den State, wenn das Speichern fehlschlägt', () => {
    const { tracking } = startApp()
    failingKey = STORAGE_KEYS.tracking

    expect(() => tracking.recordGoal(reference, { status: 'completed' }))
      .toThrowError(expect.objectContaining({ code: 'quota-exceeded' }))
    expect(tracking.entries).toEqual([])
  })

  it('lehnt gespeicherte Duplikate für Ziel und Datum ab, ohne sie zu verändern', () => {
    const entry = { ...reference, status: 'completed', updatedAt: timestamp }
    const raw = JSON.stringify([{ ...entry, id: 'a' }, { ...entry, id: 'b' }])
    values.set(STORAGE_KEYS.tracking, raw)

    expect(startApp).toThrowError(expect.objectContaining({ code: 'invalid-data' }))
    expect(values.get(STORAGE_KEYS.tracking)).toBe(raw)
  })
})
