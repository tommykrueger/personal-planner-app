import { computed, type Ref } from 'vue'
import { addMonths, formatMonth, monthGrid } from '../utils/date'

export interface CalendarCell {
  date: string
  dayOfMonth: number
  inMonth: boolean
}

/** Monatsraster (Wochenbeginn Montag) und Nachbarmonate für einen Monat im Format JJJJ-MM. */
export function useCalendar(month: Readonly<Ref<string>>) {
  const weeks = computed(() => monthGrid(month.value).map((week) => week.map((date): CalendarCell => ({
    date,
    dayOfMonth: Number(date.slice(8)),
    inMonth: date.startsWith(month.value),
  }))))
  const title = computed(() => formatMonth(month.value))
  const previousMonth = computed(() => addMonths(month.value, -1))
  const nextMonth = computed(() => addMonths(month.value, 1))

  return { weeks, title, previousMonth, nextMonth }
}
