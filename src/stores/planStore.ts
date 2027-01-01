import { defineStore } from 'pinia'
import { phaseService, type MoveOffset } from '../services/phaseService'
import { findActivePlan, planService, type PlanChanges, type PlanInput } from '../services/planService'
import type { DevelopmentPlan } from '../types/plan'
import type { GoalInput, PhaseInput } from '../utils/validation'
import { useTrackingStore } from './trackingStore'

interface PlanState {
  plans: DevelopmentPlan[]
  isLoaded: boolean
}

export const usePlanStore = defineStore('plans', {
  state: (): PlanState => ({
    plans: [],
    isLoaded: false,
  }),
  getters: {
    activePlan: (state): DevelopmentPlan | null => findActivePlan(state.plans),
    planById: (state) => (id: string): DevelopmentPlan | null =>
      state.plans.find((plan) => plan.id === id) ?? null,
  },
  actions: {
    load(): void {
      if (this.isLoaded) return
      this.plans = planService.load()
      this.isLoaded = true
    },
    createPlan(input: PlanInput): DevelopmentPlan {
      const { plans, plan } = planService.create(input)
      this.plans = plans
      return plan
    },
    updatePlan(id: string, changes: PlanChanges): DevelopmentPlan {
      const { plans, plan } = planService.update(id, changes)
      this.plans = plans
      return plan
    },
    activatePlan(id: string): DevelopmentPlan {
      return this.updatePlan(id, { status: 'active' })
    },
    archivePlan(id: string): DevelopmentPlan {
      return this.updatePlan(id, { status: 'archived' })
    },
    duplicatePlan(id: string): DevelopmentPlan {
      const { plans, plan } = planService.duplicate(id)
      this.plans = plans
      return plan
    },
    /** Löscht auch Tracking und Tagesnotizen des Plans; die UI muss vorher bestätigen lassen. */
    deletePlan(id: string): void {
      const { plans, tracking, dayNotes } = planService.delete(id)
      this.plans = plans
      const trackingStore = useTrackingStore()
      if (trackingStore.isLoaded) {
        trackingStore.entries = tracking
        trackingStore.dayNotes = dayNotes
      }
    },
    createPhase(planId: string, input: PhaseInput): void {
      this.plans = phaseService.createPhase(planId, input)
    },
    updatePhase(planId: string, phaseId: string, input: PhaseInput): void {
      this.plans = phaseService.updatePhase(planId, phaseId, input)
    },
    movePhase(planId: string, phaseId: string, offset: MoveOffset): void {
      this.plans = phaseService.movePhase(planId, phaseId, offset)
    },
    startPhase(planId: string, phaseId: string, startDate: string): void {
      this.plans = phaseService.startPhase(planId, phaseId, startDate)
    },
    completePhase(planId: string, phaseId: string): void {
      this.plans = phaseService.completePhase(planId, phaseId)
    },
    /** Löscht auch das Tracking der Phase; die UI muss vorher bestätigen lassen. */
    deletePhase(planId: string, phaseId: string): void {
      const { plans, tracking } = phaseService.deletePhase(planId, phaseId)
      this.plans = plans
      const trackingStore = useTrackingStore()
      if (trackingStore.isLoaded) trackingStore.entries = tracking
    },
    createGoal(planId: string, phaseId: string, input: GoalInput): void {
      this.plans = phaseService.createGoal(planId, phaseId, input)
    },
    updateGoal(planId: string, phaseId: string, goalId: string, input: GoalInput): void {
      this.plans = phaseService.updateGoal(planId, phaseId, goalId, input)
    },
    moveGoal(planId: string, phaseId: string, goalId: string, offset: MoveOffset): void {
      this.plans = phaseService.moveGoal(planId, phaseId, goalId, offset)
    },
  },
})
