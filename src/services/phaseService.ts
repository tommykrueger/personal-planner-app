import type { DevelopmentGoal } from '../types/goal'
import type { DevelopmentPhase } from '../types/phase'
import type { DevelopmentPlan } from '../types/plan'
import type { DailyTracking } from '../types/tracking'
import { byOrder } from '../utils/calculations'
import { addDays, isCalendarDate, todayLocal } from '../utils/date'
import { createId } from '../utils/id'
import { validateGoal, validatePhase, type GoalInput, type PhaseInput } from '../utils/validation'
import { replacePlan, requirePlan } from './planService'
import { removeWithTracking } from './removeWithTracking'
import { ServiceError } from './ServiceError'
import { storageService } from './storage'
import type { StorageService } from './storage/StorageService'

type PhaseRepository = Pick<StorageService, 'getPlans' | 'savePlans' | 'getTracking' | 'saveTracking'>

export type MoveOffset = -1 | 1

function assertValid(errors: object): void {
  const [message] = Object.values(errors) as string[]
  if (message) throw new ServiceError('validation', message)
}

function endDateFor(startDate: string | null, durationDays: number): string | null {
  return startDate === null ? null : addDays(startDate, durationDays - 1)
}

function requirePhase(plan: DevelopmentPlan, phaseId: string): DevelopmentPhase {
  const phase = plan.phases.find((candidate) => candidate.id === phaseId)
  if (!phase) throw new ServiceError('not-found', 'Die Phase wurde nicht gefunden.')
  return phase
}

function replacePhase(plan: DevelopmentPlan, phase: DevelopmentPhase): DevelopmentPhase[] {
  return plan.phases.map((candidate) => (candidate.id === phase.id ? phase : candidate))
}

function renumber<T extends { order: number }>(items: readonly T[]): T[] {
  return items.map((item, order) => ({ ...item, order }))
}

/** Gibt `null` zurück, wenn das Element bereits am Rand steht. */
function move<T extends { id: string; order: number }>(items: readonly T[], id: string, offset: MoveOffset): T[] | null {
  const sorted = byOrder(items)
  const index = sorted.findIndex((item) => item.id === id)
  const current = sorted[index]
  const neighbour = sorted[index + offset]
  if (!current || !neighbour) return null
  sorted[index] = neighbour
  sorted[index + offset] = current
  return renumber(sorted)
}

function goalFields(input: GoalInput): GoalInput {
  assertValid(validateGoal(input))
  const fields: GoalInput = {
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category.trim(),
    type: input.type,
    frequency: input.frequency,
    required: input.required,
  }
  if (input.type === 'numeric' && input.targetValue !== undefined) {
    fields.targetValue = input.targetValue
    const unit = input.unit?.trim()
    if (unit) fields.unit = unit
  }
  return fields
}

export class PhaseService {
  private readonly repository: PhaseRepository

  constructor(repository: PhaseRepository) {
    this.repository = repository
  }

  createPhase(planId: string, input: PhaseInput): DevelopmentPlan[] {
    assertValid(validatePhase(input))
    return this.changePlan(planId, (plan, now) => ({
      phases: [...plan.phases, {
        id: createId(),
        planId,
        name: input.name.trim(),
        description: input.description.trim(),
        order: plan.phases.reduce((next, phase) => Math.max(next, phase.order + 1), 0),
        durationDays: input.durationDays,
        startDate: input.startDate,
        endDate: endDateFor(input.startDate, input.durationDays),
        status: input.startDate ? 'scheduled' : 'draft',
        goals: [],
        createdAt: now,
        updatedAt: now,
      }],
    }))
  }

  updatePhase(planId: string, phaseId: string, input: PhaseInput): DevelopmentPlan[] {
    assertValid(validatePhase(input))
    return this.changePlan(planId, (plan, now) => {
      const current = requirePhase(plan, phaseId)
      if (current.status === 'active' && input.startDate === null) {
        throw new ServiceError('validation', 'Eine aktive Phase benötigt ein Startdatum.')
      }
      const name = input.name.trim()
      const description = input.description.trim()
      const { durationDays, startDate } = input
      if (name === current.name && description === current.description
        && durationDays === current.durationDays && startDate === current.startDate) return null

      let { status } = current
      if (status === 'draft' || status === 'scheduled') status = startDate ? 'scheduled' : 'draft'
      return {
        phases: replacePhase(plan, {
          ...current,
          name,
          description,
          durationDays,
          startDate,
          endDate: endDateFor(startDate, durationDays),
          status,
          updatedAt: now,
        }),
      }
    })
  }

  movePhase(planId: string, phaseId: string, offset: MoveOffset): DevelopmentPlan[] {
    return this.changePlan(planId, (plan) => {
      requirePhase(plan, phaseId)
      const phases = move(plan.phases, phaseId, offset)
      return phases && { phases }
    })
  }

  /** Schließt eine andere aktive Phase ab und aktiviert den Plan. Tracking bleibt unberührt. */
  startPhase(planId: string, phaseId: string, startDate: string): DevelopmentPlan[] {
    if (!isCalendarDate(startDate)) {
      throw new ServiceError('validation', 'Bitte gib ein gültiges Startdatum ein.')
    }
    return this.changePlan(planId, (plan, now) => {
      const target = requirePhase(plan, phaseId)
      if (plan.status === 'archived') {
        throw new ServiceError('validation', 'In einem archivierten Plan kann keine Phase gestartet werden.')
      }
      if (target.status === 'active' || target.status === 'completed') {
        throw new ServiceError('validation', 'Diese Phase wurde bereits gestartet.')
      }
      return {
        status: 'active',
        phases: plan.phases.map((phase): DevelopmentPhase => {
          if (phase.id === phaseId) {
            const endDate = endDateFor(startDate, phase.durationDays)
            return { ...phase, startDate, endDate, status: 'active', updatedAt: now }
          }
          if (phase.status === 'active') {
            return { ...phase, status: 'completed', completedAt: todayLocal(), updatedAt: now }
          }
          return phase
        }),
      }
    })
  }

  completePhase(planId: string, phaseId: string): DevelopmentPlan[] {
    return this.changePlan(planId, (plan, now) => {
      const phase = requirePhase(plan, phaseId)
      if (phase.status !== 'active') {
        throw new ServiceError('validation', 'Nur eine aktive Phase kann abgeschlossen werden.')
      }
      return {
        phases: replacePhase(plan, { ...phase, status: 'completed', completedAt: todayLocal(), updatedAt: now }),
      }
    })
  }

  deletePhase(planId: string, phaseId: string): { plans: DevelopmentPlan[]; tracking: DailyTracking[] } {
    const plans = this.repository.getPlans()
    const plan = requirePlan(plans, planId)
    requirePhase(plan, phaseId)
    const phases = renumber(byOrder(plan.phases.filter((phase) => phase.id !== phaseId)))
    const next = replacePlan(plans, { ...plan, phases, updatedAt: new Date().toISOString() })
    const tracking = removeWithTracking(this.repository, plans, next, (entry) => entry.phaseId === phaseId)
    return { plans: next, tracking }
  }

  createGoal(planId: string, phaseId: string, input: GoalInput): DevelopmentPlan[] {
    const fields = goalFields(input)
    return this.changeGoals(planId, phaseId, (goals, now) => [...goals, {
      ...fields,
      id: createId(),
      order: goals.reduce((next, goal) => Math.max(next, goal.order + 1), 0),
      active: true,
      createdAt: now,
      updatedAt: now,
    }])
  }

  updateGoal(planId: string, phaseId: string, goalId: string, input: GoalInput): DevelopmentPlan[] {
    const fields = goalFields(input)
    return this.changeGoals(planId, phaseId, (goals, now) => {
      const current = goals.find((goal) => goal.id === goalId)
      if (!current) throw new ServiceError('not-found', 'Das Ziel wurde nicht gefunden.')

      const next: DevelopmentGoal = { ...current, ...fields }
      if (fields.targetValue === undefined) delete next.targetValue
      if (fields.unit === undefined) delete next.unit
      const keys = ['title', 'description', 'category', 'type', 'frequency', 'required', 'targetValue', 'unit'] as const
      if (keys.every((key) => next[key] === current[key])) return null

      next.updatedAt = now
      return goals.map((goal) => (goal.id === goalId ? next : goal))
    })
  }

  moveGoal(planId: string, phaseId: string, goalId: string, offset: MoveOffset): DevelopmentPlan[] {
    return this.changeGoals(planId, phaseId, (goals) => move(goals, goalId, offset))
  }

  private changeGoals(
    planId: string,
    phaseId: string,
    change: (goals: DevelopmentGoal[], now: string) => DevelopmentGoal[] | null,
  ): DevelopmentPlan[] {
    return this.changePlan(planId, (plan, now) => {
      const phase = requirePhase(plan, phaseId)
      const goals = change(phase.goals, now)
      return goals && { phases: replacePhase(plan, { ...phase, goals, updatedAt: now }) }
    })
  }

  /** `change` liefert `null`, wenn nichts zu speichern ist. */
  private changePlan(
    planId: string,
    change: (plan: DevelopmentPlan, now: string) => Partial<Pick<DevelopmentPlan, 'phases' | 'status'>> | null,
  ): DevelopmentPlan[] {
    const plans = this.repository.getPlans()
    const plan = requirePlan(plans, planId)
    const now = new Date().toISOString()
    const changes = change(plan, now)
    if (!changes) return plans

    const next = replacePlan(plans, { ...plan, ...changes, updatedAt: now })
    this.repository.savePlans(next)
    return next
  }
}

export const phaseService = new PhaseService(storageService)
