import type { DevelopmentGoal } from '../../types/goal'
import type { DevelopmentPhase } from '../../types/phase'
import type { DevelopmentPlan } from '../../types/plan'
import type { UserSettings } from '../../types/settings'
import type { DailyTracking, DayNote } from '../../types/tracking'
import { isCalendarDate } from '../../utils/date'

type RecordValue = Record<string, unknown>

function isRecord(value: unknown): value is RecordValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function isTimestamp(value: unknown): value is string {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
    && isCalendarDate(value.slice(0, 10))
    && Number.isFinite(Date.parse(value))
}

function optional(value: unknown, guard: (value: unknown) => boolean): boolean {
  return value === undefined || guard(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function oneOf(value: unknown, values: readonly string[]): boolean {
  return typeof value === 'string' && values.includes(value)
}

function hasOptionalTimestamps(value: RecordValue): boolean {
  return optional(value.createdAt, isTimestamp) && optional(value.updatedAt, isTimestamp)
}

function isGoal(value: unknown): value is DevelopmentGoal {
  return isRecord(value)
    && isId(value.id)
    && hasOptionalTimestamps(value)
    && isString(value.title)
    && isString(value.description)
    && isString(value.category)
    && oneOf(value.type, ['boolean', 'numeric'])
    && oneOf(value.frequency, ['daily', 'weekly', 'custom'])
    && optional(value.targetValue, isFiniteNumber)
    && optional(value.unit, isString)
    && typeof value.required === 'boolean'
    && isFiniteNumber(value.order)
    && typeof value.active === 'boolean'
}

function isPhase(value: unknown): value is DevelopmentPhase {
  return isRecord(value)
    && isId(value.id)
    && isId(value.planId)
    && hasOptionalTimestamps(value)
    && isString(value.name)
    && isString(value.description)
    && isFiniteNumber(value.order)
    && isFiniteNumber(value.durationDays)
    && (value.startDate === null || isCalendarDate(value.startDate))
    && (value.endDate === null || isCalendarDate(value.endDate))
    && oneOf(value.status, ['draft', 'scheduled', 'active', 'completed'])
    && optional(value.completedAt, isCalendarDate)
    && Array.isArray(value.goals)
    && value.goals.every(isGoal)
}

function isPlan(value: unknown): value is DevelopmentPlan {
  return isRecord(value)
    && isId(value.id)
    && isString(value.name)
    && isString(value.description)
    && isTimestamp(value.createdAt)
    && isTimestamp(value.updatedAt)
    && oneOf(value.status, ['draft', 'active', 'completed', 'archived'])
    && Array.isArray(value.phases)
    && value.phases.every(isPhase)
}

function isTracking(value: unknown): value is DailyTracking {
  return isRecord(value)
    && isId(value.id)
    && isId(value.planId)
    && isId(value.phaseId)
    && isId(value.goalId)
    && isCalendarDate(value.date)
    && oneOf(value.status, ['completed', 'failed', 'skipped', 'pending'])
    && optional(value.value, isFiniteNumber)
    && optional(value.note, isString)
    && optional(value.createdAt, isTimestamp)
    && isTimestamp(value.updatedAt)
}

export function isPlans(value: unknown): value is DevelopmentPlan[] {
  if (!Array.isArray(value) || !value.every(isPlan)) return false
  const phases = value.flatMap((plan) => plan.phases)
  return hasUniqueIds(value)
    && hasUniqueIds(phases)
    && hasUniqueIds(phases.flatMap((phase) => phase.goals))
}

export function isTrackingEntries(value: unknown): value is DailyTracking[] {
  if (!Array.isArray(value) || !value.every(isTracking) || !hasUniqueIds(value)) return false
  const goalDates = new Set(value.map((entry) => JSON.stringify([entry.goalId, entry.date])))
  return goalDates.size === value.length
}

function isDayNote(value: unknown): value is DayNote {
  return isRecord(value)
    && isId(value.id)
    && isId(value.planId)
    && isCalendarDate(value.date)
    && isString(value.text)
    && isTimestamp(value.createdAt)
    && isTimestamp(value.updatedAt)
}

export function isDayNotes(value: unknown): value is DayNote[] {
  if (!Array.isArray(value) || !value.every(isDayNote) || !hasUniqueIds(value)) return false
  const planDates = new Set(value.map((note) => JSON.stringify([note.planId, note.date])))
  return planDates.size === value.length
}

function hasUniqueIds(items: readonly { id: string }[]): boolean {
  return new Set(items.map((item) => item.id)).size === items.length
}

export function isUserSettings(value: unknown): value is UserSettings {
  return isRecord(value)
    && oneOf(value.theme, ['light', 'dark'])
    && optional(value.updatedAt, isTimestamp)
}
