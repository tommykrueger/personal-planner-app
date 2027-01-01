export type GoalType = 'boolean' | 'numeric'
export type GoalFrequency = 'daily' | 'weekly' | 'custom'

export interface DevelopmentGoal {
  id: string
  createdAt?: string
  updatedAt?: string
  title: string
  description: string
  category: string
  type: GoalType
  frequency: GoalFrequency
  targetValue?: number
  unit?: string
  required: boolean
  order: number
  active: boolean
}
