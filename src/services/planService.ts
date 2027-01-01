import type { DevelopmentPhase } from '../types/phase'
import type { DevelopmentPlan, PlanStatus } from '../types/plan'
import type { DailyTracking, DayNote } from '../types/tracking'
import { createId } from '../utils/id'
import { validatePlan } from '../utils/validation'
import { removeWithTracking } from './removeWithTracking'
import { ServiceError } from './ServiceError'
import { storageService } from './storage'
import type { StorageService } from './storage/StorageService'

export interface PlanInput {
  name: string
  description?: string
}

export interface PlanChanges {
  name?: string
  description?: string
  status?: PlanStatus
}

export interface PlanResult {
  plans: DevelopmentPlan[]
  plan: DevelopmentPlan
}

type PlanRepository = Pick<
  StorageService,
  'getPlans' | 'savePlans' | 'getTracking' | 'saveTracking' | 'getDayNotes' | 'saveDayNotes'
>

export function findActivePlan(plans: readonly DevelopmentPlan[]): DevelopmentPlan | null {
  return plans.find((plan) => plan.status === 'active') ?? null
}

function requireName(name: string): string {
  const error = validatePlan({ name }).name
  if (error) throw new ServiceError('validation', error)
  return name.trim()
}

/** Ersetzt den Plan; wird er neu aktiviert, geht der bisher aktive auf `draft`. */
export function replacePlan(plans: readonly DevelopmentPlan[], plan: DevelopmentPlan): DevelopmentPlan[] {
  const activates = plan.status === 'active'
    && plans.some((candidate) => candidate.id === plan.id && candidate.status !== 'active')
  return plans.map((candidate): DevelopmentPlan => {
    if (candidate.id === plan.id) return plan
    if (activates && candidate.status === 'active') {
      return { ...candidate, status: 'draft', updatedAt: plan.updatedAt }
    }
    return candidate
  })
}

export function requirePlan(plans: readonly DevelopmentPlan[], id: string): DevelopmentPlan {
  const plan = plans.find((candidate) => candidate.id === id)
  if (!plan) throw new ServiceError('not-found', 'Der Plan wurde nicht gefunden.')
  return plan
}

function copyPlan(source: DevelopmentPlan): DevelopmentPlan {
  const id = createId()
  const now = new Date().toISOString()
  const metadata = { createdAt: now, updatedAt: now }

  return {
    ...source,
    ...metadata,
    id,
    name: `${source.name} (Kopie)`,
    status: 'draft',
    phases: source.phases.map((phase) => {
      const phaseId = createId()
      const copy: DevelopmentPhase = {
        ...phase,
        ...metadata,
        id: phaseId,
        planId: id,
        status: 'draft',
        startDate: null,
        endDate: null,
        goals: phase.goals.map((goal) => ({ ...goal, ...metadata, id: createId() })),
      }
      delete copy.completedAt
      return copy
    }),
  }
}

export class PlanService {
  private readonly repository: PlanRepository

  constructor(repository: PlanRepository) {
    this.repository = repository
  }

  load(): DevelopmentPlan[] {
    return this.repository.getPlans()
  }

  create(input: PlanInput): PlanResult {
    const now = new Date().toISOString()
    const plan: DevelopmentPlan = {
      id: createId(),
      name: requireName(input.name),
      description: input.description ?? '',
      createdAt: now,
      updatedAt: now,
      status: 'draft',
      phases: [],
    }
    return this.append(this.repository.getPlans(), plan)
  }

  update(id: string, changes: PlanChanges): PlanResult {
    const plans = this.repository.getPlans()
    const current = requirePlan(plans, id)
    const name = changes.name === undefined ? current.name : requireName(changes.name)
    const description = changes.description ?? current.description
    const status = changes.status ?? current.status

    if (name === current.name && description === current.description && status === current.status) {
      return { plans, plan: current }
    }

    const updatedAt = new Date().toISOString()
    const plan: DevelopmentPlan = { ...current, name, description, status, updatedAt }
    const updated = replacePlan(plans, plan)
    this.repository.savePlans(updated)
    return { plans: updated, plan }
  }

  duplicate(id: string): PlanResult {
    const plans = this.repository.getPlans()
    return this.append(plans, copyPlan(requirePlan(plans, id)))
  }

  delete(id: string): { plans: DevelopmentPlan[]; tracking: DailyTracking[]; dayNotes: DayNote[] } {
    const plans = this.repository.getPlans()
    requirePlan(plans, id)
    const remaining = plans.filter((plan) => plan.id !== id)
    const notes = this.repository.getDayNotes()
    const dayNotes = notes.filter((note) => note.planId !== id)
    // Notizen zuerst: So lässt sich jeder spätere Schreibfehler vollständig zurücknehmen.
    if (dayNotes.length !== notes.length) this.repository.saveDayNotes(dayNotes)
    try {
      const tracking = removeWithTracking(this.repository, plans, remaining, (entry) => entry.planId === id)
      return { plans: remaining, tracking, dayNotes }
    } catch (error: unknown) {
      if (dayNotes.length !== notes.length) this.repository.saveDayNotes(notes)
      throw error
    }
  }

  private append(plans: DevelopmentPlan[], plan: DevelopmentPlan): PlanResult {
    const updated = [...plans, plan]
    this.repository.savePlans(updated)
    return { plans: updated, plan }
  }
}

export const planService = new PlanService(storageService)
