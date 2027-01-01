import type { DevelopmentPhase } from '../types/phase'
import type { DevelopmentPlan } from '../types/plan'
import type { DailyTracking } from '../types/tracking'
import { dayProgress, type DayProgress } from '../utils/calculations'
import { goalsForDay, phaseForDate } from './dayService'

/** `none`: keine Tracking-Daten oder keine wertbaren Ziele. */
export type DayLevel = 'complete' | 'high' | 'medium' | 'low' | 'none'

export interface DaySummary {
  phase: DevelopmentPhase | null
  progress: DayProgress
  /** Mindestens ein anwendbares Ziel hat einen anderen Status als „offen“. */
  documented: boolean
  level: DayLevel
}

/** Vergleicht die genauen Anteile, damit Runden keine Schwelle überschreitet. */
export function progressLevel({ completed, open, failed }: DayProgress): DayLevel {
  const relevant = completed + open + failed
  if (relevant === 0) return 'none'
  if (completed === relevant) return 'complete'
  if (completed * 100 >= relevant * 75) return 'high'
  if (completed * 100 >= relevant * 40) return 'medium'
  return 'low'
}

/** `entries` sind die Einträge des Plans an diesem Tag. */
export function summarizeDay(plan: DevelopmentPlan, date: string, entries: readonly DailyTracking[]): DaySummary {
  const phase = phaseForDate(plan, date)
  const statuses = phase ? goalsForDay(phase, entries, date).map((item) => item.status) : []
  const progress = dayProgress(statuses)
  const documented = statuses.some((status) => status !== 'pending')
  return { phase, progress, documented, level: documented ? progressLevel(progress) : 'none' }
}
