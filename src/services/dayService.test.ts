import { describe, expect, it } from 'vitest'
import type { DevelopmentGoal } from '../types/goal'
import type { DevelopmentPhase } from '../types/phase'
import type { DevelopmentPlan } from '../types/plan'
import { dayProgress } from '../utils/calculations'
import { goalsForDay, phaseForDate } from './dayService'

const timestamp = '2027-01-01T10:00:00.000Z'

function goal(id: string, active = true): DevelopmentGoal {
  return {
    id, title: id, description: '', category: '', type: 'boolean',
    frequency: 'weekly', required: true, order: 0, active,
  }
}

function phase(id: string, status: DevelopmentPhase['status'], startDate: string, endDate: string): DevelopmentPhase {
  return {
    id, planId: 'plan', name: id, description: '', order: 0, durationDays: 10,
    startDate, endDate, status, goals: [],
  }
}

function plan(phases: DevelopmentPhase[]): DevelopmentPlan {
  return {
    id: 'plan', name: 'Plan', description: '', status: 'active',
    createdAt: timestamp, updatedAt: timestamp, phases,
  }
}

describe('dayProgress', () => {
  it('zählt übersprungene Ziele nicht in die Prozentbasis und offene nicht als fehlgeschlagen', () => {
    expect(dayProgress(['completed', 'completed', 'skipped', 'pending']))
      .toEqual({ completed: 2, open: 1, skipped: 1, failed: 0, percent: 67 })
    expect(dayProgress(['pending', 'pending'])).toMatchObject({ failed: 0, open: 2, percent: 0 })
    expect(dayProgress(['completed', 'failed'])).toMatchObject({ failed: 1, percent: 50 })
  })

  it('liefert ohne wertbare Ziele keinen Prozentwert', () => {
    expect(dayProgress([]).percent).toBeNull()
    expect(dayProgress(['skipped']).percent).toBeNull()
  })
})

describe('phaseForDate', () => {
  const phases = plan([
    phase('alt', 'completed', '2027-01-01', '2027-01-10'),
    phase('neu', 'active', '2027-01-05', '2027-01-14'),
    phase('geplant', 'scheduled', '2027-02-01', '2027-02-10'),
  ])

  it('wählt die an diesem Tag gestartete Phase, bei Überschneidung die neuere', () => {
    expect(phaseForDate(phases, '2027-01-01')?.id).toBe('alt')
    expect(phaseForDate(phases, '2027-01-05')?.id).toBe('neu')
    expect(phaseForDate(phases, '2027-01-14')?.id).toBe('neu')
  })

  it('beendet vorzeitig abgeschlossene Phasen am Abschlusstag', () => {
    const early = plan([{ ...phase('p', 'completed', '2027-01-01', '2027-01-10'), completedAt: '2027-01-03' }])

    expect(phaseForDate(early, '2027-01-03')?.id).toBe('p')
    expect(phaseForDate(early, '2027-01-04')).toBeNull()
  })

  it('liefert außerhalb der Laufzeit und für nicht gestartete Phasen nichts', () => {
    expect(phaseForDate(phases, '2026-12-31')).toBeNull()
    expect(phaseForDate(phases, '2027-01-15')).toBeNull()
    expect(phaseForDate(phases, '2027-02-01')).toBeNull()
  })
})

describe('goalsForDay', () => {
  it('zeigt inaktive Ziele nur mit vorhandenem Eintrag für den Tag', () => {
    const current = { ...phase('p', 'active', '2027-01-01', '2027-01-10'), goals: [goal('a'), goal('b', false)] }
    const entry = {
      id: 'e', planId: 'plan', phaseId: 'p', goalId: 'b', date: '2027-01-02',
      status: 'completed' as const, updatedAt: timestamp,
    }

    expect(goalsForDay(current, [entry], '2027-01-01').map((item) => [item.goal.id, item.status]))
      .toEqual([['a', 'pending']])
    expect(goalsForDay(current, [entry], '2027-01-02').map((item) => [item.goal.id, item.status]))
      .toEqual([['a', 'pending'], ['b', 'completed']])
  })
})
