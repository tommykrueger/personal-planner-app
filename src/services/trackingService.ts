import type { DailyTracking, DayNote, TrackingStatus } from '../types/tracking'
import { todayLocal } from '../utils/date'
import { createId } from '../utils/id'
import { ServiceError } from './ServiceError'
import { storageService } from './storage'
import type { StorageService } from './storage/StorageService'

export interface GoalReference {
  planId: string
  phaseId: string
  goalId: string
  date: string
}

export interface TrackingChanges {
  status?: TrackingStatus
  /** `null` entfernt den Wert. */
  value?: number | null
  /** Ein leerer Text entfernt die Notiz. */
  note?: string
}

export interface TrackingResult {
  entries: DailyTracking[]
  entry: DailyTracking
}

type TrackingRepository = Pick<
  StorageService,
  'getPlans' | 'getTracking' | 'saveTracking' | 'getDayNotes' | 'saveDayNotes'
>

export function filterByDate(entries: readonly DailyTracking[], date: string, planId?: string): DailyTracking[] {
  return entries.filter((entry) => entry.date === date && (planId === undefined || entry.planId === planId))
}

export function filterByPhase(entries: readonly DailyTracking[], phaseId: string): DailyTracking[] {
  return entries.filter((entry) => entry.phaseId === phaseId)
}

function assertNotFuture(date: string): void {
  if (date > todayLocal()) {
    throw new ServiceError('validation', 'Zukünftige Tage können noch nicht dokumentiert werden.')
  }
}

function findForGoal(entries: readonly DailyTracking[], reference: GoalReference): DailyTracking | undefined {
  const existing = entries.find((entry) => entry.goalId === reference.goalId && entry.date === reference.date)
  if (existing && (existing.planId !== reference.planId || existing.phaseId !== reference.phaseId)) {
    throw new ServiceError('validation', 'Das Ziel gehört zu einem anderen Plan oder einer anderen Phase.')
  }
  return existing
}

function applyChanges(entry: DailyTracking, changes: TrackingChanges): DailyTracking {
  const next: DailyTracking = { ...entry }
  if (changes.status !== undefined) next.status = changes.status
  if (changes.value === null) delete next.value
  else if (changes.value !== undefined) next.value = changes.value
  if (changes.note !== undefined) {
    if (changes.note.trim()) next.note = changes.note
    else delete next.note
  }
  return next
}

function isUnchanged(before: DailyTracking, after: DailyTracking): boolean {
  return before.status === after.status && before.value === after.value && before.note === after.note
}

export class TrackingService {
  private readonly repository: TrackingRepository

  constructor(repository: TrackingRepository) {
    this.repository = repository
  }

  load(): DailyTracking[] {
    return this.repository.getTracking()
  }

  /** Legt den Eintrag für Ziel und Datum an oder ändert den vorhandenen. */
  record(reference: GoalReference, changes: TrackingChanges): TrackingResult {
    assertNotFuture(reference.date)
    const entries = this.repository.getTracking()
    const existing = findForGoal(entries, reference)
    if (existing) return this.change(entries, existing, changes)

    this.requireGoal(reference)
    const now = new Date().toISOString()
    const { planId, phaseId, goalId, date } = reference
    const entry = applyChanges(
      { id: createId(), planId, phaseId, goalId, date, status: 'pending', createdAt: now, updatedAt: now },
      changes,
    )
    const updated = [...entries, entry]
    this.repository.saveTracking(updated)
    return { entries: updated, entry }
  }

  update(id: string, changes: TrackingChanges): TrackingResult {
    const entries = this.repository.getTracking()
    const existing = entries.find((entry) => entry.id === id)
    if (!existing) throw new ServiceError('not-found', 'Der Tracking-Eintrag wurde nicht gefunden.')
    assertNotFuture(existing.date)
    return this.change(entries, existing, changes)
  }

  /** Eine leere Notiz ohne vorhandenen Eintrag erzeugt keinen Datensatz. */
  saveNote(reference: GoalReference, note: string): { entries: DailyTracking[]; entry: DailyTracking | null } {
    assertNotFuture(reference.date)
    if (!note.trim()) {
      const entries = this.repository.getTracking()
      const existing = findForGoal(entries, reference)
      return existing ? this.change(entries, existing, { note }) : { entries, entry: null }
    }
    return this.record(reference, { note })
  }

  loadDayNotes(): DayNote[] {
    return this.repository.getDayNotes()
  }

  /** Legt die Tagesnotiz an, ändert sie oder entfernt sie bei leerem Text. */
  saveDayNote(planId: string, date: string, text: string): DayNote[] {
    assertNotFuture(date)
    const notes = this.repository.getDayNotes()
    const existing = notes.find((note) => note.planId === planId && note.date === date)
    const isEmpty = !text.trim()
    if (existing ? existing.text === text : isEmpty) return notes

    const now = new Date().toISOString()
    let updated: DayNote[]
    if (isEmpty) {
      updated = notes.filter((note) => note !== existing)
    } else if (existing) {
      updated = notes.map((note) => (note === existing ? { ...note, text, updatedAt: now } : note))
    } else {
      if (!this.repository.getPlans().some((plan) => plan.id === planId)) {
        throw new ServiceError('not-found', 'Der Plan wurde nicht gefunden.')
      }
      updated = [...notes, { id: createId(), planId, date, text, createdAt: now, updatedAt: now }]
    }
    this.repository.saveDayNotes(updated)
    return updated
  }

  private change(entries: DailyTracking[], existing: DailyTracking, changes: TrackingChanges): TrackingResult {
    const changed = applyChanges(existing, changes)
    if (isUnchanged(existing, changed)) return { entries, entry: existing }

    const entry: DailyTracking = { ...changed, updatedAt: new Date().toISOString() }
    const updated = entries.map((candidate) => (candidate.id === entry.id ? entry : candidate))
    this.repository.saveTracking(updated)
    return { entries: updated, entry }
  }

  private requireGoal({ planId, phaseId, goalId }: GoalReference): void {
    const goal = this.repository
      .getPlans()
      .find((plan) => plan.id === planId)
      ?.phases.find((phase) => phase.id === phaseId)
      ?.goals.find((candidate) => candidate.id === goalId)
    if (!goal) throw new ServiceError('not-found', 'Das Ziel wurde in diesem Plan nicht gefunden.')
  }
}

export const trackingService = new TrackingService(storageService)
