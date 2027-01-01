<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EmptyState from '../components/common/EmptyState.vue'
import BaseChart from '../components/statistics/BaseChart.vue'
import ProgressTable from '../components/statistics/ProgressTable.vue'
import StatTiles, { type StatTile } from '../components/statistics/StatTiles.vue'
import TrendSection from '../components/statistics/TrendSection.vue'
import { useToday } from '../composables/useToday'
import { lastPhaseDate } from '../services/dayService'
import {
  phaseNotes,
  phaseStatistics,
  planDays,
  rankGoals,
  trend,
  type TrendPeriod,
} from '../services/statisticsService'
import { usePlanStore } from '../stores/planStore'
import { useTrackingStore } from '../stores/trackingStore'
import { daysBetween, formatDate, formatMonth } from '../utils/date'
import { formatPercent } from '../utils/labels'

const route = useRoute()
const router = useRouter()
const planStore = usePlanStore()
const trackingStore = useTrackingStore()
const today = useToday()

/** Gestartete Phasen aller Pläne, neueste zuerst. */
const options = computed(() => planStore.plans
  .flatMap((plan) => plan.phases
    .filter((phase) => phase.status === 'active' || phase.status === 'completed')
    .map((phase) => ({ plan, phase })))
  .sort((a, b) => (b.phase.startDate ?? '').localeCompare(a.phase.startDate ?? '')))

const selected = computed(() => options.value.find((option) => option.phase.id === route.query.phase)
  ?? options.value.find((option) => option.plan.id === planStore.activePlan?.id && option.phase.status === 'active')
  ?? options.value[0])

const statistics = computed(() => selected.value
  && phaseStatistics(selected.value.phase, trackingStore.entries, today.value))

const isCompleted = computed(() => selected.value?.phase.status === 'completed')

const tiles = computed<StatTile[]>(() => {
  const phase = selected.value?.phase
  const data = statistics.value
  if (!phase || !data) return []
  const last = lastPhaseDate(phase)
  const actualDays = phase.startDate && last ? Math.max(daysBetween(phase.startDate, last) + 1, 0) : 0
  const duration: StatTile = { label: 'Gesamtdauer', value: `${phase.durationDays} Tage` }
  if (isCompleted.value && actualDays < phase.durationDays) {
    duration.hint = `Vorzeitig beendet nach ${actualDays} Tagen`
  }
  return [
    duration,
    { label: 'Dokumentierte Tage', value: String(data.documentedDays), hint: `von ${data.days.length} bisherigen` },
    { label: 'Vollständige Tage', value: String(data.completedDays) },
    { label: 'Zielerreichung', value: formatPercent(data.progress.percent) },
  ]
})

const ranking = computed(() => rankGoals(statistics.value?.goals ?? []))
const goalRows = computed(() => (statistics.value?.goals ?? [])
  .map(({ goal, progress }) => ({ id: goal.id, name: goal.title, progress })))
const categoryRows = computed(() => (statistics.value?.categories ?? [])
  .map(({ category, progress }) => ({ id: category, name: category, progress })))

const timelineLabels = computed(() => (statistics.value?.days ?? []).map((day) => formatDate(day.date)))
const timelineValues = computed(() => (statistics.value?.days ?? [])
  .map((day) => (day.documented ? day.progress.percent : null)))

const notes = computed(() => (selected.value
  ? phaseNotes(selected.value.phase, trackingStore.dayNotes, today.value)
  : []))

const days = computed(() => (selected.value
  ? planDays(selected.value.plan, trackingStore.entries, today.value)
  : []))
const hasTrend = computed(() => days.value.some((day) => day.documented))

function trendRows(period: TrendPeriod) {
  return trend(days.value, period).map((point) => ({
    id: point.period,
    label: period === 'month' ? formatMonth(point.period) : `ab ${formatDate(point.period)}`,
    percent: point.progress.percent,
    documentedDays: point.documentedDays,
  }))
}
const weeklyRows = computed(() => trendRows('week'))
const monthlyRows = computed(() => trendRows('month'))

function selectPhase(event: Event): void {
  void router.replace({ query: { phase: (event.target as HTMLSelectElement).value } })
}
</script>

<template>
  <section aria-labelledby="statistics-title">
    <div class="page-heading">
      <div>
        <p class="eyebrow">Auswertung</p>
        <h1 id="statistics-title">Statistiken</h1>
      </div>
    </div>

    <EmptyState
      v-if="!selected || !statistics"
      title="Noch keine Statistiken"
      description="Starte eine Phase und dokumentiere deine Ziele."
    >
      <RouterLink class="button button-primary" :to="{ name: 'plans' }">Zu den Plänen</RouterLink>
    </EmptyState>

    <template v-else>
      <div class="field phase-select">
        <label for="statistics-phase">Phase</label>
        <select id="statistics-phase" :value="selected.phase.id" @change="selectPhase">
          <option v-for="option in options" :key="option.phase.id" :value="option.phase.id">
            {{ option.plan.name }} – {{ option.phase.name }}
            ({{ option.phase.status === 'completed' ? 'abgeschlossen' : 'aktiv' }})
          </option>
        </select>
      </div>

      <h2>{{ isCompleted ? 'Phasenauswertung' : 'Zwischenstand der Phase' }}</h2>
      <p v-if="selected.phase.startDate" class="hint">
        {{ formatDate(selected.phase.startDate) }} bis {{ formatDate(lastPhaseDate(selected.phase) ?? today) }}.
        Gewertet werden nur dokumentierte Tage; offene Ziele zählen als noch nicht erreicht,
        übersprungene zählen nicht.
      </p>
      <StatTiles :tiles="tiles" />

      <p v-if="statistics.documentedDays === 0" class="card stat-section">
        Für diese Phase ist noch kein Tag dokumentiert.
      </p>

      <template v-else>
        <div class="ranking">
          <div class="card stat-section">
            <h3>Erfolgreichste Ziele</h3>
            <ol v-if="ranking.best.length">
              <li v-for="item in ranking.best" :key="item.goal.id">
                {{ item.goal.title }}: {{ formatPercent(item.progress.percent) }}
              </li>
            </ol>
            <p v-else class="hint">Keine wertbaren Ziele.</p>
          </div>
          <div class="card stat-section">
            <h3>Niedrigste Erreichung</h3>
            <ol v-if="ranking.lowest.length">
              <li v-for="item in ranking.lowest" :key="item.goal.id">
                {{ item.goal.title }}: {{ formatPercent(item.progress.percent) }}
              </li>
            </ol>
            <p v-else class="hint">Kein Ziel liegt hinter den übrigen zurück.</p>
          </div>
        </div>

        <div class="card stat-section">
          <h3>Fortschritt im Zeitverlauf</h3>
          <BaseChart
            type="line"
            :label="`Tägliche Zielerreichung, ${statistics.documentedDays} dokumentierte Tage`"
            :labels="timelineLabels"
            :values="timelineValues"
          />
          <p class="hint">Lücken sind nicht dokumentierte Tage.</p>
        </div>

        <div class="card stat-section">
          <h3>Vergleich der Ziele</h3>
          <BaseChart
            type="bar"
            horizontal
            label="Zielerreichung pro Ziel, Werte in der folgenden Tabelle"
            :labels="goalRows.map((row) => row.name)"
            :values="goalRows.map((row) => row.progress.percent)"
            :height="`${Math.max(goalRows.length * 2.5 + 3, 10)}rem`"
          />
          <ProgressTable caption="Zielerreichung pro Ziel" :rows="goalRows" />
        </div>

        <div class="card stat-section">
          <h3>Fortschritt pro Kategorie</h3>
          <BaseChart
            type="bar"
            label="Zielerreichung pro Kategorie, Werte in der folgenden Tabelle"
            :labels="categoryRows.map((row) => row.name)"
            :values="categoryRows.map((row) => row.progress.percent)"
          />
          <ProgressTable caption="Zielerreichung pro Kategorie" :rows="categoryRows" />
        </div>
      </template>

      <div class="card stat-section">
        <h3>Persönliche Notizen</h3>
        <dl v-if="notes.length" class="phase-notes">
          <div v-for="note in notes" :key="note.id">
            <dt>{{ formatDate(note.date) }}</dt>
            <dd class="description">{{ note.text }}</dd>
          </div>
        </dl>
        <p v-else class="hint">In dieser Phase wurden keine Tagesnotizen erfasst.</p>
      </div>

      <template v-if="hasTrend">
        <h2>Trends im Plan „{{ selected.plan.name }}“</h2>
        <p class="hint">Über alle gestarteten Phasen. Der erste und der laufende Zeitraum können unvollständig sein.</p>
        <TrendSection title="Wochentrend" period-label="Woche" :rows="weeklyRows" />
        <TrendSection title="Monatstrend" period-label="Monat" :rows="monthlyRows" />
      </template>
    </template>
  </section>
</template>
