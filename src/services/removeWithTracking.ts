import type { DevelopmentPlan } from '../types/plan'
import type { DailyTracking } from '../types/tracking'
import type { StorageService } from './storage/StorageService'

type Repository = Pick<StorageService, 'savePlans' | 'getTracking' | 'saveTracking'>

/** Speichert beide Datensätze; scheitert das Tracking, werden die Pläne wiederhergestellt. */
export function removeWithTracking(
  repository: Repository,
  previousPlans: DevelopmentPlan[],
  nextPlans: DevelopmentPlan[],
  isRemoved: (entry: DailyTracking) => boolean,
): DailyTracking[] {
  const tracking = repository.getTracking()
  const remaining = tracking.filter((entry) => !isRemoved(entry))

  repository.savePlans(nextPlans)
  if (remaining.length !== tracking.length) {
    try {
      repository.saveTracking(remaining)
    } catch (error: unknown) {
      repository.savePlans(previousPlans)
      throw error
    }
  }
  return remaining
}
