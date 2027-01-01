import type { DevelopmentGoal } from '../types/goal'
import type { DevelopmentPhase } from '../types/phase'
import type { DevelopmentPlan } from '../types/plan'
import type { DailyTracking, TrackingStatus } from '../types/tracking'
import { byOrder } from '../utils/calculations'

export interface DayGoal {
  goal: DevelopmentGoal
  status: TrackingStatus
}

/** Letzter Tag, an dem die Ziele gelten: Vorzeitig abgeschlossene Phasen enden am Abschlusstag. */
export function lastPhaseDate({ status, endDate, completedAt }: DevelopmentPhase): string | null {
  return status === 'completed' && completedAt && endDate && completedAt < endDate ? completedAt : endDate
}

function covers(phase: DevelopmentPhase, date: string): boolean {
  if (phase.status !== 'active' && phase.status !== 'completed') return false
  const lastDate = lastPhaseDate(phase)
  return phase.startDate !== null && lastDate !== null && phase.startDate <= date && date <= lastDate
}

/** Bei Überschneidungen gilt die später gestartete, bei gleichem Start die aktive Phase. */
export function phaseForDate(plan: DevelopmentPlan, date: string): DevelopmentPhase | null {
  const [phase] = plan.phases
    .filter((candidate) => covers(candidate, date))
    .sort((a, b) => (b.startDate ?? '').localeCompare(a.startDate ?? '')
      || Number(b.status === 'active') - Number(a.status === 'active'))
  return phase ?? null
}

/**
 * Alle Häufigkeiten gelten an jedem Tag der Phase. Inaktive Ziele erscheinen nur,
 * wenn für den Tag bereits ein Eintrag existiert.
 */
export function goalsForDay(phase: DevelopmentPhase, entries: readonly DailyTracking[], date: string): DayGoal[] {
  return byOrder(phase.goals).flatMap((goal) => {
    const entry = entries.find((candidate) => candidate.goalId === goal.id && candidate.date === date)
    return goal.active || entry ? [{ goal, status: entry?.status ?? 'pending' }] : []
  })
}
