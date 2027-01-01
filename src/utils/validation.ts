import type { GoalFrequency, GoalType } from '../types/goal'
import { isCalendarDate } from './date'

export const MAX_DURATION_DAYS = 3650

export interface PhaseInput {
  name: string
  description: string
  durationDays: number
  startDate: string | null
}

export interface GoalInput {
  title: string
  description: string
  category: string
  type: GoalType
  frequency: GoalFrequency
  targetValue?: number
  unit?: string
  required: boolean
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>

export function validatePlan(input: { name: string }): FieldErrors<{ name: string }> {
  return input.name.trim() ? {} : { name: 'Bitte gib einen Namen für den Plan ein.' }
}

export function validatePhase(input: PhaseInput): FieldErrors<PhaseInput> {
  const errors: FieldErrors<PhaseInput> = {}
  if (!input.name.trim()) errors.name = 'Bitte gib einen Namen für die Phase ein.'
  if (!Number.isInteger(input.durationDays) || input.durationDays < 1 || input.durationDays > MAX_DURATION_DAYS) {
    errors.durationDays = `Die Dauer muss eine ganze Zahl von 1 bis ${MAX_DURATION_DAYS} Tagen sein.`
  }
  if (input.startDate !== null && !isCalendarDate(input.startDate)) {
    errors.startDate = 'Bitte gib ein gültiges Startdatum ein.'
  }
  return errors
}

export function validateGoal(input: GoalInput): FieldErrors<GoalInput> {
  const errors: FieldErrors<GoalInput> = {}
  if (!input.title.trim()) errors.title = 'Bitte gib einen Titel für das Ziel ein.'
  const target = input.targetValue
  if (input.type === 'numeric' && (target === undefined || !Number.isFinite(target) || target <= 0)) {
    errors.targetValue = 'Bitte gib einen Zielwert größer als 0 ein.'
  }
  return errors
}
