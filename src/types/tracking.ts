export type TrackingStatus = 'completed' | 'failed' | 'skipped' | 'pending'

export interface DailyTracking {
  id: string
  planId: string
  phaseId: string
  goalId: string
  date: string
  status: TrackingStatus
  value?: number
  note?: string
  createdAt?: string
  updatedAt: string
}

/** Notiz zu einem Kalendertag, unabhängig von einzelnen Zielen. */
export interface DayNote {
  id: string
  planId: string
  date: string
  text: string
  createdAt: string
  updatedAt: string
}
