import type { GoalFrequency, GoalType } from '../types/goal'
import type { PhaseStatus } from '../types/phase'
import type { PlanStatus } from '../types/plan'
import type { TrackingStatus } from '../types/tracking'

export function formatPercent(percent: number | null): string {
  return percent === null ? '–' : `${percent} %`
}

export const TRACKING_STATUS_LABELS: Record<TrackingStatus, string> = {
  pending: 'Offen',
  completed: 'Erledigt',
  failed: 'Fehlgeschlagen',
  skipped: 'Übersprungen',
}

export const STATUS_LABELS: Record<PlanStatus | PhaseStatus, string> = {
  draft: 'Entwurf',
  scheduled: 'Geplant',
  active: 'Aktiv',
  completed: 'Abgeschlossen',
  archived: 'Archiviert',
}

export const GOAL_TYPE_LABELS: Record<GoalType, string> = {
  boolean: 'Ja / Nein',
  numeric: 'Zahlenwert',
}

export const FREQUENCY_LABELS: Record<GoalFrequency, string> = {
  daily: 'Täglich',
  weekly: 'Wöchentlich',
  custom: 'Benutzerdefiniert',
}
