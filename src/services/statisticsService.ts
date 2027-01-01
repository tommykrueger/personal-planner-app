import type { DevelopmentGoal } from '../types/goal'
import type { DevelopmentPhase } from '../types/phase'
import type { DevelopmentPlan } from '../types/plan'
import type { DailyTracking, DayNote, TrackingStatus } from '../types/tracking'
import { dayProgress, sumProgress, type DayProgress } from '../utils/calculations'
import { addDays, daysBetween, weekdayIndex } from '../utils/date'
import { progressLevel, summarizeDay } from './calendarService'
import { goalsForDay, lastPhaseDate } from './dayService'

export interface DayPoint {
  date: string
  /** Undokumentierte Tage gehen in keine Auswertung ein. */
  documented: boolean
  progress: DayProgress
}

export interface GoalStatistic {
  goal: DevelopmentGoal
  progress: DayProgress
}

export interface CategoryStatistic {
  category: string
  progress: DayProgress
}

export interface PhaseStatistics {
  /** Alle Tage der Phase bis einschließlich heute. */
  days: DayPoint[]
  documentedDays: number
  completedDays: number
  /** Über alle dokumentierten Tage; offene Ziele zählen mit, übersprungene nicht. */
  progress: DayProgress
  goals: GoalStatistic[]
  categories: CategoryStatistic[]
}

export interface TimeProgress {
  day: number
  total: number
  percent: number
}

export type TrendPeriod = 'week' | 'month'

export interface TrendPoint {
  /** Montag der Woche (`JJJJ-MM-TT`) oder Monat (`JJJJ-MM`). */
  period: string
  documentedDays: number
  progress: DayProgress
}

const UNCATEGORIZED = 'Ohne Kategorie'

function groupByDate(entries: readonly DailyTracking[]): Map<string, DailyTracking[]> {
  const result = new Map<string, DailyTracking[]>()
  for (const entry of entries) {
    const group = result.get(entry.date)
    if (group) group.push(entry)
    else result.set(entry.date, [entry])
  }
  return result
}

export function isFullyCompleted({ documented, progress }: DayPoint): boolean {
  return documented && progressLevel(progress) === 'complete'
}

export function phaseStatistics(
  phase: DevelopmentPhase,
  entries: readonly DailyTracking[],
  today: string,
): PhaseStatistics {
  const entriesByDate = groupByDate(entries.filter((entry) => entry.phaseId === phase.id))
  const lastDate = lastPhaseDate(phase)
  const end = lastDate !== null && lastDate < today ? lastDate : today

  const days: DayPoint[] = []
  const goals = new Map<string, { goal: DevelopmentGoal; statuses: TrackingStatus[] }>()
  const allStatuses: TrackingStatus[] = []

  if (phase.startDate !== null && lastDate !== null) {
    for (let date = phase.startDate; date <= end; date = addDays(date, 1)) {
      const items = goalsForDay(phase, entriesByDate.get(date) ?? [], date)
      const statuses = items.map((item) => item.status)
      const documented = statuses.some((status) => status !== 'pending')
      days.push({ date, documented, progress: dayProgress(statuses) })

      for (const { goal, status } of items) {
        const record = goals.get(goal.id) ?? { goal, statuses: [] }
        goals.set(goal.id, record)
        if (documented) {
          record.statuses.push(status)
          allStatuses.push(status)
        }
      }
    }
  }

  const records = [...goals.values()].sort((a, b) => a.goal.order - b.goal.order)
  const categories = new Map<string, TrackingStatus[]>()
  for (const { goal, statuses } of records) {
    const category = goal.category || UNCATEGORIZED
    categories.set(category, [...(categories.get(category) ?? []), ...statuses])
  }

  return {
    days,
    documentedDays: days.filter((day) => day.documented).length,
    completedDays: days.filter(isFullyCompleted).length,
    progress: dayProgress(allStatuses),
    goals: records.map(({ goal, statuses }) => ({ goal, progress: dayProgress(statuses) })),
    categories: [...categories]
      .sort(([a], [b]) => a.localeCompare(b, 'de'))
      .map(([category, statuses]) => ({ category, progress: dayProgress(statuses) })),
  }
}

/**
 * Lückenlose Tage des Plans vom ersten Phasenstart bis zum letzten Phasentag bzw. heute.
 * Addiert die Phasenauswertungen, damit an Wechseltagen keine Einträge verloren gehen.
 */
export function planDays(plan: DevelopmentPlan, entries: readonly DailyTracking[], today: string): DayPoint[] {
  const phaseDays = plan.phases
    .filter((phase) => phase.status === 'active' || phase.status === 'completed')
    .flatMap((phase) => phaseStatistics(phase, entries, today).days)
  const dates = phaseDays.map((day) => day.date).sort()
  const first = dates[0]
  const last = dates.at(-1)
  if (first === undefined || last === undefined) return []

  const result: DayPoint[] = []
  for (let date = first; date <= last; date = addDays(date, 1)) {
    const documented = phaseDays.filter((day) => day.date === date && day.documented)
    result.push({ date, documented: documented.length > 0, progress: sumProgress(documented.map((day) => day.progress)) })
  }
  return result
}

/** Fasst Tage je Woche (ab Montag) oder Monat zusammen; Zeiträume ohne Dokumentation bleiben ohne Prozentwert. */
export function trend(days: readonly DayPoint[], period: TrendPeriod): TrendPoint[] {
  const groups = new Map<string, DayPoint[]>()
  for (const day of days) {
    const key = period === 'month' ? day.date.slice(0, 7) : addDays(day.date, -weekdayIndex(day.date))
    const group = groups.get(key) ?? []
    groups.set(key, group)
    if (day.documented) group.push(day)
  }
  return [...groups].map(([key, documented]) => ({
    period: key,
    documentedDays: documented.length,
    progress: sumProgress(documented.map((day) => day.progress)),
  }))
}

/** Tagesnotizen innerhalb der Laufzeit der Phase, älteste zuerst. */
export function phaseNotes(phase: DevelopmentPhase, notes: readonly DayNote[], today: string): DayNote[] {
  const { startDate } = phase
  const lastDate = lastPhaseDate(phase)
  if (startDate === null || lastDate === null) return []
  return notes
    .filter((note) => note.planId === phase.planId && note.text.trim() !== ''
      && note.date >= startDate && note.date <= lastDate && note.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date))
}

export function timeProgress(phase: DevelopmentPhase, today: string): TimeProgress {
  const total = phase.durationDays
  const elapsed = phase.startDate === null ? 0 : daysBetween(phase.startDate, today) + 1
  const day = Math.min(Math.max(elapsed, 0), total)
  return { day, total, percent: Math.round((day / total) * 100) }
}

/** Die letzten `count` Kalendertage bis heute, bewertet wie im Kalender. */
export function recentDays(
  plan: DevelopmentPlan,
  entries: readonly DailyTracking[],
  today: string,
  count = 7,
): DayPoint[] {
  const entriesByDate = groupByDate(entries.filter((entry) => entry.planId === plan.id))
  return Array.from({ length: count }, (_, index) => {
    const date = addDays(today, index - count + 1)
    const { documented, progress } = summarizeDay(plan, date, entriesByDate.get(date) ?? [])
    return { date, documented, progress }
  })
}

/**
 * Anzahl der letzten dokumentierten Tage mit 100 %. Undokumentierte und vollständig
 * übersprungene Tage werden übergangen; heute bricht die Serie erst bei einem Fehlschlag.
 */
export function currentStreak(plan: DevelopmentPlan, entries: readonly DailyTracking[], today: string): number {
  const entriesByDate = groupByDate(entries.filter((entry) => entry.planId === plan.id))
  const dates = [...entriesByDate.keys()].filter((date) => date <= today).sort().reverse()

  let streak = 0
  for (const date of dates) {
    const { documented, level, progress } = summarizeDay(plan, date, entriesByDate.get(date) ?? [])
    if (!documented || level === 'none') continue
    if (level === 'complete') streak += 1
    else if (date !== today || progress.failed > 0) break
  }
  return streak
}

/** Bis zu drei beste und schwächste Ziele; gleichauf liegende Bestwerte gelten nie als schwach. */
export function rankGoals(goals: readonly GoalStatistic[]): { best: GoalStatistic[]; lowest: GoalStatistic[] } {
  const ranked = goals
    .filter((item) => item.progress.percent !== null)
    .sort((a, b) => (b.progress.percent ?? 0) - (a.progress.percent ?? 0))
  const size = Math.max(1, Math.min(3, Math.floor(ranked.length / 2)))
  const best = ranked.slice(0, size)
  const topPercent = best[0]?.progress.percent ?? 0
  const lowest = ranked
    .slice(size)
    .filter((item) => (item.progress.percent ?? 0) < topPercent)
    .slice(-size)
    .reverse()
  return { best, lowest }
}
