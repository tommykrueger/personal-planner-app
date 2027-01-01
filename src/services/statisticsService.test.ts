import { describe, expect, it } from 'vitest'
import type { DevelopmentGoal } from '../types/goal'
import type { DevelopmentPhase } from '../types/phase'
import type { DevelopmentPlan } from '../types/plan'
import type { DailyTracking, TrackingStatus } from '../types/tracking'
import { dayProgress } from '../utils/calculations'
import {
  currentStreak,
  phaseNotes,
  phaseStatistics,
  planDays,
  rankGoals,
  recentDays,
  timeProgress,
  trend,
} from './statisticsService'

const timestamp = '2027-01-01T10:00:00.000Z'

function goal(id: string, order: number, category: string): DevelopmentGoal {
  return {
    id, title: id, description: '', category, type: 'boolean',
    frequency: 'daily', required: true, order, active: true,
  }
}

const phase: DevelopmentPhase = {
  id: 'phase', planId: 'plan', name: 'Phase', description: '', order: 0, durationDays: 10,
  startDate: '2027-01-01', endDate: '2027-01-10', status: 'active',
  goals: [goal('a', 0, 'Sport'), goal('b', 1, 'Sport'), goal('c', 2, '')],
}

const plan: DevelopmentPlan = {
  id: 'plan', name: 'Plan', description: '', status: 'active',
  createdAt: timestamp, updatedAt: timestamp, phases: [phase],
}

/** Status der Ziele a, b, c; fehlende Angaben erzeugen keinen Eintrag. */
function day(date: string, ...statuses: TrackingStatus[]): DailyTracking[] {
  return statuses.map((status, index) => {
    const goalId = phase.goals[index]!.id
    return { id: date + goalId, planId: 'plan', phaseId: 'phase', goalId, date, status, updatedAt: timestamp }
  })
}

const done = (date: string) => day(date, 'completed', 'completed', 'completed')

describe('phaseStatistics', () => {
  const entries = [
    ...done('2027-01-01'),
    ...day('2027-01-02', 'completed', 'failed'),
    ...day('2027-01-03', 'skipped', 'completed', 'skipped'),
    ...day('2027-01-04', 'pending'),
  ]
  const result = phaseStatistics(phase, entries, '2027-01-06')

  it('wertet nur dokumentierte Tage bis heute', () => {
    expect(result.days).toHaveLength(6)
    expect(result.documentedDays).toBe(3)
    expect(result.completedDays).toBe(2)
    expect(result.progress).toEqual({ completed: 5, failed: 1, open: 1, skipped: 2, percent: 71 })
  })

  it('unterscheidet die Status je Ziel und Kategorie', () => {
    expect(result.goals.map((item) => item.progress)).toEqual([
      { completed: 2, failed: 0, open: 0, skipped: 1, percent: 100 },
      { completed: 2, failed: 1, open: 0, skipped: 0, percent: 67 },
      { completed: 1, failed: 0, open: 1, skipped: 1, percent: 50 },
    ])
    expect(result.categories).toMatchObject([
      { category: 'Ohne Kategorie', progress: { percent: 50 } },
      { category: 'Sport', progress: { completed: 4, failed: 1, skipped: 1, percent: 80 } },
    ])
  })

  it('liefert ohne Dokumentation keine Prozentwerte statt 0 %', () => {
    const empty = phaseStatistics(phase, [], '2027-01-06')

    expect(empty).toMatchObject({ documentedDays: 0, completedDays: 0, progress: { percent: null } })
    expect(empty.goals.every((item) => item.progress.percent === null)).toBe(true)
  })

  it('ignoriert fremde Phasen und Tage nach vorzeitigem Abschluss', () => {
    const early: DevelopmentPhase = { ...phase, status: 'completed', completedAt: '2027-01-02' }
    const foreign = done('2027-01-02').map((entry) => ({ ...entry, phaseId: 'andere' }))
    const closed = phaseStatistics(early, [...done('2027-01-01'), ...done('2027-01-05'), ...foreign], '2027-01-06')

    expect(closed.days).toHaveLength(2)
    expect(closed.documentedDays).toBe(1)
  })
})

describe('currentStreak', () => {
  it('übergeht undokumentierte und vollständig übersprungene Tage', () => {
    const entries = [
      ...day('2027-01-01', 'failed'),
      ...done('2027-01-02'),
      ...day('2027-01-04', 'skipped', 'skipped', 'skipped'),
      ...done('2027-01-05'),
    ]

    expect(currentStreak(plan, entries, '2027-01-07')).toBe(2)
  })

  it('unterbricht heute erst bei einem Fehlschlag', () => {
    const past = done('2027-01-01')

    expect(currentStreak(plan, [...past, ...day('2027-01-02', 'completed')], '2027-01-02')).toBe(1)
    expect(currentStreak(plan, [...past, ...day('2027-01-02', 'failed')], '2027-01-02')).toBe(0)
    expect(currentStreak(plan, [...past, ...day('2027-01-02', 'completed')], '2027-01-03')).toBe(0)
  })
})

describe('recentDays', () => {
  it('liefert sieben Kalendertage und markiert Lücken', () => {
    const days = recentDays(plan, done('2027-01-02'), '2027-01-03')

    expect(days.map((item) => item.date)[0]).toBe('2026-12-28')
    expect(days).toHaveLength(7)
    expect(days.filter((item) => item.documented).map((item) => item.date)).toEqual(['2027-01-02'])
  })
})

describe('planDays und trend', () => {
  const early: DevelopmentPhase = {
    ...phase, id: 'early', status: 'completed', startDate: '2026-12-30', endDate: '2027-01-01',
    goals: [goal('x', 0, '')],
  }
  const switched: DevelopmentPlan = { ...plan, phases: [early, phase] }
  const entries: DailyTracking[] = [
    { id: 'x', planId: 'plan', phaseId: 'early', goalId: 'x', date: '2027-01-01', status: 'failed', updatedAt: timestamp },
    ...done('2027-01-01'),
    ...day('2027-01-05', 'completed', 'skipped', 'failed'),
  ]
  const days = planDays(switched, entries, '2027-01-12')

  it('führt an Wechseltagen die Einträge beider Phasen zusammen', () => {
    expect(days[0]?.date).toBe('2026-12-30')
    expect(days.at(-1)?.date).toBe('2027-01-10')
    expect(days.find((item) => item.date === '2027-01-01')?.progress)
      .toMatchObject({ completed: 3, failed: 1, percent: 75 })
  })

  it('fasst Wochen ab Montag über den Jahreswechsel zusammen', () => {
    expect(trend(days, 'week')).toMatchObject([
      { period: '2026-12-28', documentedDays: 1, progress: { percent: 75 } },
      { period: '2027-01-04', documentedDays: 1, progress: { percent: 50 } },
    ])
  })

  it('summiert Anzahlen je Monat und lässt undokumentierte Monate ohne Wert', () => {
    expect(trend(days, 'month')).toMatchObject([
      { period: '2026-12', documentedDays: 0, progress: { percent: null } },
      { period: '2027-01', documentedDays: 2, progress: { completed: 4, failed: 2, skipped: 1, percent: 67 } },
    ])
  })
})

describe('phaseNotes', () => {
  it('liefert nur Notizen des Plans innerhalb der Phase bis heute, älteste zuerst', () => {
    const note = (date: string, planId = 'plan') => ({
      id: planId + date, planId, date, text: 'Notiz', createdAt: timestamp, updatedAt: timestamp,
    })
    const notes = [
      note('2027-01-03'), note('2027-01-02'), note('2026-12-31'), note('2027-01-08'), note('2027-01-02', 'anderer'),
    ]

    expect(phaseNotes(phase, notes, '2027-01-05').map((item) => item.date)).toEqual(['2027-01-02', '2027-01-03'])
  })
})

describe('timeProgress', () => {
  it.each([
    ['2026-12-31', 0, 0],
    ['2027-01-01', 1, 10],
    ['2027-01-10', 10, 100],
    ['2027-02-01', 10, 100],
  ])('liefert am %s Tag %i (%i %%)', (today, elapsed, percent) => {
    expect(timeProgress(phase, today)).toEqual({ day: elapsed, total: 10, percent })
  })
})

describe('rankGoals', () => {
  const item = (id: string, completed: number, failed: number) => ({
    goal: goal(id, 0, ''),
    progress: dayProgress([
      ...Array<TrackingStatus>(completed).fill('completed'),
      ...Array<TrackingStatus>(failed).fill('failed'),
    ]),
  })
  const ids = (items: { goal: DevelopmentGoal }[]) => items.map((entry) => entry.goal.id)

  it('trennt beste und schwächste Ziele ohne Überschneidung und ohne Ziele ohne Daten', () => {
    const ranking = rankGoals([item('mittel', 1, 1), item('leer', 0, 0), item('top', 2, 0), item('flop', 0, 2)])

    expect(ids(ranking.best)).toEqual(['top'])
    expect(ids(ranking.lowest)).toEqual(['flop'])
  })

  it('nennt gleichauf liegende Ziele nicht als schwach', () => {
    expect(rankGoals([item('a', 1, 0), item('b', 1, 0)]).lowest).toEqual([])
  })
})
