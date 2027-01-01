import type { DevelopmentGoal } from './goal'

export type PhaseStatus = 'draft' | 'scheduled' | 'active' | 'completed'

export interface DevelopmentPhase {
  id: string
  planId: string
  createdAt?: string
  updatedAt?: string
  name: string
  description: string
  order: number
  durationDays: number
  startDate: string | null
  endDate: string | null
  status: PhaseStatus
  /** Kalendertag des Abschlusses; fehlt bei älteren Daten. */
  completedAt?: string
  goals: DevelopmentGoal[]
}
