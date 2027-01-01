import { defineStore } from 'pinia'
import {
  filterByDate,
  filterByPhase,
  trackingService,
  type GoalReference,
  type TrackingChanges,
} from '../services/trackingService'
import type { DailyTracking, DayNote } from '../types/tracking'

interface TrackingState {
  entries: DailyTracking[]
  dayNotes: DayNote[]
  isLoaded: boolean
}

export const useTrackingStore = defineStore('tracking', {
  state: (): TrackingState => ({
    entries: [],
    dayNotes: [],
    isLoaded: false,
  }),
  getters: {
    entriesByDate: (state) => (date: string, planId?: string): DailyTracking[] =>
      filterByDate(state.entries, date, planId),
    entriesByPhase: (state) => (phaseId: string): DailyTracking[] =>
      filterByPhase(state.entries, phaseId),
    dayNoteText: (state) => (planId: string, date: string): string =>
      state.dayNotes.find((note) => note.planId === planId && note.date === date)?.text ?? '',
  },
  actions: {
    load(): void {
      if (this.isLoaded) return
      const entries = trackingService.load()
      this.dayNotes = trackingService.loadDayNotes()
      this.entries = entries
      this.isLoaded = true
    },
    saveDayNote(planId: string, date: string, text: string): void {
      this.dayNotes = trackingService.saveDayNote(planId, date, text)
    },
    recordGoal(reference: GoalReference, changes: TrackingChanges): DailyTracking {
      const { entries, entry } = trackingService.record(reference, changes)
      this.entries = entries
      return entry
    },
    updateEntry(id: string, changes: TrackingChanges): DailyTracking {
      const { entries, entry } = trackingService.update(id, changes)
      this.entries = entries
      return entry
    },
    saveNote(reference: GoalReference, note: string): DailyTracking | null {
      const { entries, entry } = trackingService.saveNote(reference, note)
      this.entries = entries
      return entry
    },
  },
})
