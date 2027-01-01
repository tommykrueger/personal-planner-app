import { describe, expect, it } from 'vitest'
import type { DevelopmentPlan } from '../types/plan'
import type { DailyTracking, TrackingStatus } from '../types/tracking'
import { dayProgress } from '../utils/calculations'
import { progressLevel, summarizeDay } from './calendarService'

const timestamp = '2027-01-01T10:00:00.000Z'

const plan: DevelopmentPlan = {
  id: 'plan', name: 'Plan', description: '', status: 'active', createdAt: timestamp, updatedAt: timestamp,
  phases: [{
    id: 'phase', planId: 'plan', name: 'Phase', description: '', order: 0, durationDays: 10,
    startDate: '2027-01-01', endDate: '2027-01-10', status: 'active',
    goals: ['a', 'b'].map((id, order) => ({
      id, title: id, description: '', category: '', type: 'boolean' as const,
      frequency: 'daily' as const, required: true, order, active: true,
    })),
  }],
}

function entry(goalId: string, status: TrackingStatus): DailyTracking {
  return { id: goalId, planId: 'plan', phaseId: 'phase', goalId, date: '2027-01-02', status, updatedAt: timestamp }
}

function levelFor(completed: number, failed: number) {
  return progressLevel(dayProgress([
    ...Array<TrackingStatus>(completed).fill('completed'),
    ...Array<TrackingStatus>(failed).fill('failed'),
  ]))
}

describe('progressLevel', () => {
  it.each([
    [4, 0, 'complete'],
    [199, 1, 'high'],
    [3, 1, 'high'],
    [149, 51, 'medium'],
    [2, 3, 'medium'],
    [39, 61, 'low'],
    [0, 2, 'low'],
    [0, 0, 'none'],
  ])('ordnet %i erledigte und %i fehlgeschlagene Ziele als %s ein', (completed, failed, level) => {
    expect(levelFor(completed, failed)).toBe(level)
  })
})

describe('summarizeDay', () => {
  it('wertet nur Einträge anwendbarer Ziele', () => {
    expect(summarizeDay(plan, '2027-01-02', [entry('a', 'completed'), entry('fremd', 'failed')]))
      .toMatchObject({ documented: true, level: 'medium', progress: { completed: 1, open: 1, failed: 0 } })
  })

  it('führt Tage ohne Dokumentation getrennt von schlechten Tagen', () => {
    expect(summarizeDay(plan, '2027-01-02', [])).toMatchObject({ documented: false, level: 'none' })
    expect(summarizeDay(plan, '2027-01-02', [entry('a', 'pending')]))
      .toMatchObject({ documented: false, level: 'none' })
    expect(summarizeDay(plan, '2027-01-02', [entry('a', 'skipped'), entry('b', 'skipped')]))
      .toMatchObject({ documented: true, level: 'none' })
  })

  it('wertet außerhalb der Phase keine Einträge', () => {
    expect(summarizeDay(plan, '2027-01-11', [entry('a', 'completed')]))
      .toMatchObject({ phase: null, documented: false, level: 'none' })
  })
})
