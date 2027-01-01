<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import StatTiles, { type StatTile } from '../components/statistics/StatTiles.vue'
import { useToday } from '../composables/useToday'
import { currentStreak, phaseStatistics, recentDays, timeProgress } from '../services/statisticsService'
import { usePlanStore } from '../stores/planStore'
import { useTrackingStore } from '../stores/trackingStore'
import { formatShortDate } from '../utils/date'
import { formatPercent } from '../utils/labels'

const BaseChart = defineAsyncComponent(() => import('../components/statistics/BaseChart.vue'))

const planStore = usePlanStore()
const trackingStore = useTrackingStore()
const today = useToday()

const plan = computed(() => planStore.activePlan)
const phase = computed(() => plan.value?.phases.find((candidate) => candidate.status === 'active') ?? null)

const tiles = computed<StatTile[]>(() => {
  if (!plan.value) return []
  const streak = currentStreak(plan.value, trackingStore.entries, today.value)
  const streakTile = {
    label: 'Aktuelle Erfolgsserie',
    value: `${streak} ${streak === 1 ? 'Tag' : 'Tage'}`,
    hint: 'Dokumentierte Tage mit 100 % in Folge',
  }
  if (!phase.value) return [streakTile]

  const time = timeProgress(phase.value, today.value)
  const statistics = phaseStatistics(phase.value, trackingStore.entries, today.value)
  return [
    {
      label: 'Fortschritt der Phase',
      value: formatPercent(time.percent),
      hint: `Tag ${time.day} von ${time.total}`,
    },
    {
      label: 'Vollständige Tage',
      value: String(statistics.completedDays),
      hint: `von ${statistics.documentedDays} dokumentierten`,
    },
    {
      label: 'Durchschnittliche Zielerreichung',
      value: formatPercent(statistics.progress.percent),
      hint: 'An dokumentierten Tagen dieser Phase',
    },
    streakTile,
  ]
})

const week = computed(() => (plan.value ? recentDays(plan.value, trackingStore.entries, today.value) : []))
const weekLabels = computed(() => week.value.map((day) => formatShortDate(day.date)))
const weekValues = computed(() => week.value.map((day) => (day.documented ? day.progress.percent : null)))
const weekDescription = computed(() => 'Zielerreichung der letzten sieben Tage: '
  + weekLabels.value.map((label, index) => `${label} ${formatPercent(weekValues.value[index] ?? null)}`).join(', '))

interface DashboardPlaceholder {
  title: string
  description: string
}

const placeholders: DashboardPlaceholder[] = [
  {
    title: 'Ziele für heute',
    description: 'Hier werden später die täglichen Ziele aufgelistet.',
  },
  {
    title: 'Letzte Aktivitäten',
    description: 'Hier findest du später deine jüngsten Fortschritte.',
  },
  {
    title: 'Kommende Meilensteine',
    description: 'Hier werden bevorstehende Phase-Meilensteine vorbereitet.',
  },
]
</script>

<template>
  <section class="dashboard" aria-labelledby="dashboard-title">
    <div class="dashboard-heading">
      <div>
        <p class="eyebrow">Dashboard</p>
        <h1 id="dashboard-title">Guten Tag</h1>
      </div>
      <button class="button button-primary" type="button" disabled>
        Neues Ziel
      </button>
    </div>

    <p v-if="!plan" class="hint">
      Noch kein aktiver Plan. <RouterLink :to="{ name: 'plans' }">Starte eine Phase</RouterLink>, um Statistiken zu sehen.
    </p>

    <template v-else>
      <p>
        Aktiver Plan: <strong>{{ plan.name }}</strong>
        · Phase: <strong>{{ phase?.name ?? 'Keine aktive Phase' }}</strong>
      </p>
      <StatTiles :tiles="tiles" />

      <div class="card stat-section">
        <div class="card-heading">
          <h2>Letzte 7 Tage</h2>
          <RouterLink :to="{ name: 'statistics' }">Alle Statistiken</RouterLink>
        </div>
        <BaseChart type="bar" :label="weekDescription" :labels="weekLabels" :values="weekValues" height="12rem" />
        <ul class="week-values">
          <li v-for="(day, index) in week" :key="day.date">
            <span class="hint">{{ weekLabels[index] }}</span>
            <strong>{{ formatPercent(weekValues[index] ?? null) }}</strong>
          </li>
        </ul>
        <p class="hint">„–“ bedeutet: nicht dokumentiert oder keine wertbaren Ziele.</p>
      </div>
    </template>

    <div class="dashboard-grid">
      <article
        v-for="placeholder in placeholders"
        :key="placeholder.title"
        class="card dashboard-card"
      >
        <h2>{{ placeholder.title }}</h2>
        <p>{{ placeholder.description }}</p>
      </article>
    </div>
  </section>
</template>
