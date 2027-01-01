import type { DevelopmentPhase } from './phase'

export type PlanStatus = 'draft' | 'active' | 'completed' | 'archived'

export interface DevelopmentPlan {
  id: string
  name: string
  description: string
  createdAt: string
  updatedAt: string
  status: PlanStatus
  phases: DevelopmentPhase[]
}
