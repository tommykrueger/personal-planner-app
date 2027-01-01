<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useCalendar } from '../composables/useCalendar'
import { useToday } from '../composables/useToday'
import { summarizeDay, type DayLevel, type DaySummary } from '../services/calendarService'
import { lastPhaseDate } from '../services/dayService'
import { usePlanStore } from '../stores/planStore'
import { useTrackingStore } from '../stores/trackingStore'
import type { DailyTracking } from '../types/tracking'
import { formatDate, isCalendarMonth } from '../utils/date'

const WEEKDAYS = [
  ['Mo', 'Montag'], ['Di', 'Dienstag'], ['Mi', 'Mittwoch'], ['Do', 'Donnerstag'],
  ['Fr', 'Freitag'], ['Sa', 'Samstag'], ['So', 'Sonntag'],
] as const

const LEGEND: Record<DayLevel, string> = {
  complete: '100 %',
  high: 'ab 75 %',
  medium: 'ab 40 %',
  low: 'unter 40 %',
  none: 'keine Tracking-Daten',
}

const route = useRoute()
const router = useRouter()
const planStore = usePlanStore()
const trackingStore = useTrackingStore()
const today = useToday()

const month = computed(() => {
  const query = route.query.month
  return isCalendarMonth(query) ? query : today.value.slice(0, 7)
})
const { weeks, title, previousMonth, nextMonth } = useCalendar(month)
const plan = computed(() => planStore.activePlan)

const entriesByDate = computed(() => {
  const result = new Map<string, DailyTracking[]>()
  for (const entry of trackingStore.entries) {
    if (entry.planId !== plan.value?.id) continue
    const entries = result.get(entry.date)
    if (entries) entries.push(entry)
    else result.set(entry.date, [entry])
  }
  return result
})

const days = computed(() => weeks.value.map((week) => week.map((cell) => {
  const summary = plan.value
    ? summarizeDay(plan.value, cell.date, entriesByDate.value.get(cell.date) ?? [])
    : null
  return { ...cell, summary, level: summary?.level ?? 'none' }
})))

const monthPhases = computed(() => {
  const phases = days.value.flat()
    .filter((day) => day.inMonth)
    .flatMap((day) => (day.summary?.phase ? [day.summary.phase] : []))
  return [...new Map(phases.map((phase) => [phase.id, phase])).values()]
    .map((phase) => ({ id: phase.id, name: phase.name, start: phase.startDate, end: lastPhaseDate(phase) }))
})

function showMonth(value: string): void {
  void router.replace({ query: value === today.value.slice(0, 7) ? {} : { month: value } })
}

function label(date: string, summary: DaySummary | null): string {
  const parts = [formatDate(date)]
  if (date === today.value) parts.push('heute')
  parts.push(summary?.phase ? `Phase ${summary.phase.name}` : 'keine Phase')
  if (!summary?.documented) parts.push('keine Tracking-Daten')
  else if (summary.progress.percent === null) parts.push('alle Ziele übersprungen')
  else parts.push(`${summary.progress.percent} % erreicht`)
  return parts.join(', ')
}
</script>

<template>
  <section aria-labelledby="calendar-title">
    <div class="page-heading">
      <div>
        <p class="eyebrow">Heute ist der {{ formatDate(today) }}</p>
        <h1 id="calendar-title">Kalender</h1>
        <p v-if="plan" class="description">Aktiver Plan: <strong>{{ plan.name }}</strong></p>
        <p v-else class="description">
          Kein aktiver Plan. <RouterLink :to="{ name: 'plans' }">Zu den Plänen</RouterLink>
        </p>
      </div>
    </div>

    <div class="card calendar">
      <div class="month-navigation">
        <button
          class="button button-secondary"
          type="button"
          aria-label="Vorheriger Monat"
          @click="showMonth(previousMonth)"
        >←</button>
        <h2 aria-live="polite">{{ title }}</h2>
        <button
          class="button button-secondary"
          type="button"
          aria-label="Nächster Monat"
          @click="showMonth(nextMonth)"
        >→</button>
      </div>

      <table class="calendar-grid" :aria-label="title">
        <thead>
          <tr>
            <th v-for="[short, long] in WEEKDAYS" :key="short" scope="col" :abbr="long">{{ short }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(week, index) in days" :key="index">
            <td v-for="day in week" :key="day.date">
              <RouterLink
                class="calendar-day"
                :class="[`level-${day.level}`, { 'is-outside': !day.inMonth, 'is-today': day.date === today }]"
                :to="{ name: 'today', query: { date: day.date } }"
                :aria-label="label(day.date, day.summary)"
                :aria-current="day.date === today ? 'date' : undefined"
              >
                <span>{{ day.dayOfMonth }}</span>
                <small v-if="day.summary?.documented && day.summary.progress.percent !== null">
                  {{ day.summary.progress.percent }}%
                </small>
              </RouterLink>
            </td>
          </tr>
        </tbody>
      </table>

      <ul class="calendar-legend" aria-label="Legende">
        <li v-for="(text, level) in LEGEND" :key="level">
          <span class="legend-swatch" :class="`level-${level}`" />
          {{ text }}
        </li>
      </ul>
    </div>

    <div v-if="monthPhases.length > 0" class="card calendar-phases">
      <h2>Phasen in diesem Monat</h2>
      <ul>
        <li v-for="phase in monthPhases" :key="phase.id">
          <strong>{{ phase.name }}</strong>
          <span v-if="phase.start && phase.end" class="hint">
            {{ formatDate(phase.start) }} bis {{ formatDate(phase.end) }}
          </span>
        </li>
      </ul>
    </div>
  </section>
</template>
