import type { DevelopmentPlan } from '../types/plan'
import type { TrackingStatus } from '../types/tracking'

export interface DayProgress {
  completed: number
  open: number
  skipped: number
  failed: number
  /** `null`, wenn es keine wertbaren Ziele gibt. */
  percent: number | null
}

/** Übersprungene Ziele zählen nicht in die Prozentbasis, offene gelten nicht als fehlgeschlagen. */
function withPercent(counts: Omit<DayProgress, 'percent'>): DayProgress {
  const relevant = counts.completed + counts.open + counts.failed
  return { ...counts, percent: relevant === 0 ? null : Math.round((counts.completed / relevant) * 100) }
}

export function dayProgress(statuses: readonly TrackingStatus[]): DayProgress {
  const count = (status: TrackingStatus) => statuses.filter((candidate) => candidate === status).length
  return withPercent({
    completed: count('completed'),
    open: count('pending'),
    skipped: count('skipped'),
    failed: count('failed'),
  })
}

/** Addiert die Anzahlen und berechnet den Anteil neu, statt Prozentwerte zu mitteln. */
export function sumProgress(items: readonly DayProgress[]): DayProgress {
  const sum = (key: 'completed' | 'open' | 'skipped' | 'failed') => items.reduce((total, item) => total + item[key], 0)
  return withPercent({ completed: sum('completed'), open: sum('open'), skipped: sum('skipped'), failed: sum('failed') })
}

export function byOrder<T extends { order: number }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.order - b.order)
}

/** Anteil abgeschlossener Phasen in Prozent. */
export function planProgress(plan: DevelopmentPlan): number {
  if (plan.phases.length === 0) return 0
  const completed = plan.phases.filter((phase) => phase.status === 'completed').length
  return Math.round((completed / plan.phases.length) * 100)
}
