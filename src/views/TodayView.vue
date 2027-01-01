<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EmptyState from '../components/common/EmptyState.vue'
import ProgressBar from '../components/common/ProgressBar.vue'
import DayGoalList from '../components/tracking/DayGoalList.vue'
import DayNoteField from '../components/tracking/DayNoteField.vue'
import { useAction } from '../composables/useAction'
import { useToday } from '../composables/useToday'
import { goalsForDay, phaseForDate } from '../services/dayService'
import { usePlanStore } from '../stores/planStore'
import { useTrackingStore } from '../stores/trackingStore'
import type { TrackingStatus } from '../types/tracking'
import { dayProgress } from '../utils/calculations'
import { addDays, formatDate, isCalendarDate } from '../utils/date'

const route = useRoute()
const router = useRouter()
const planStore = usePlanStore()
const trackingStore = useTrackingStore()
const { error, run } = useAction()
const today = useToday()
/** Das Datum steht in der URL, damit der Kalender direkt auf einen Tag verlinken kann. */
const date = computed({
  get: () => {
    const query = route.query.date
    return isCalendarDate(query) ? query : today.value
  },
  set: (value: string) => {
    void router.replace({ query: value === today.value ? {} : { date: value } })
  },
})

const plan = computed(() => planStore.activePlan)
const phase = computed(() => plan.value && phaseForDate(plan.value, date.value))
const entries = computed(() => (plan.value ? trackingStore.entriesByDate(date.value, plan.value.id) : []))
const items = computed(() => (phase.value ? goalsForDay(phase.value, entries.value, date.value) : []))
const progress = computed(() => dayProgress(items.value.map((item) => item.status)))
const isFuture = computed(() => date.value > today.value)
const isDocumented = computed(() => entries.value.some((entry) => entry.status !== 'pending'))

watch(date, () => {
  error.value = ''
})

function selectDate(event: Event): void {
  const input = event.target as HTMLInputElement
  if (isCalendarDate(input.value)) date.value = input.value
  else input.value = date.value
}

function changeStatus(goalId: string, status: TrackingStatus): void {
  const planId = plan.value?.id
  const phaseId = phase.value?.id
  if (!planId || !phaseId) return
  run(() => trackingStore.recordGoal({ planId, phaseId, goalId, date: date.value }, { status }), 'Status gespeichert.')
}
</script>

<template>
  <section aria-labelledby="today-title">
    <div class="page-heading">
      <div>
        <p class="eyebrow">Heute ist der {{ formatDate(today) }}</p>
        <h1 id="today-title">Tagesansicht</h1>
      </div>
    </div>

    <div class="date-picker">
      <button
        class="button button-secondary"
        type="button"
        aria-label="Vorheriger Tag"
        @click="date = addDays(date, -1)"
      >←</button>
      <input type="date" :value="date" aria-label="Datum auswählen" @change="selectDate">
      <button
        class="button button-secondary"
        type="button"
        aria-label="Nächster Tag"
        @click="date = addDays(date, 1)"
      >→</button>
      <button class="button button-secondary" type="button" :disabled="date === today" @click="date = today">
        Heute
      </button>
    </div>

    <EmptyState
      v-if="!plan"
      title="Kein aktiver Plan"
      description="Starte in einem Plan eine Phase, um deine Tagesziele zu dokumentieren."
    >
      <RouterLink class="button button-primary" :to="{ name: 'plans' }">Zu den Plänen</RouterLink>
    </EmptyState>

    <template v-else>
      <div class="day-context">
        <p><span class="hint">Aktiver Plan</span><strong>{{ plan.name }}</strong></p>
        <p><span class="hint">Phase</span><strong>{{ phase?.name ?? 'Keine Phase' }}</strong></p>
        <p><span class="hint">Ausgewählter Tag</span><strong>{{ formatDate(date) }}</strong></p>
      </div>

      <p v-if="isFuture" class="hint" role="status">
        Zukünftige Tage kannst du ansehen, aber noch nicht dokumentieren.
      </p>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <EmptyState
        v-if="!phase"
        title="Keine Phase an diesem Tag"
        description="Für dieses Datum wurde keine Phase gestartet, oder es liegt außerhalb ihrer Laufzeit."
      >
        <RouterLink class="button button-primary" :to="{ name: 'plan-detail', params: { planId: plan.id } }">
          Plan öffnen
        </RouterLink>
      </EmptyState>

      <EmptyState
        v-else-if="items.length === 0"
        title="Keine Ziele"
        description="Diese Phase hat noch keine Ziele."
      >
        <RouterLink class="button button-primary" :to="{ name: 'plan-detail', params: { planId: plan.id } }">
          Ziele hinzufügen
        </RouterLink>
      </EmptyState>

      <template v-else>
        <div class="card day-progress">
          <ProgressBar v-if="progress.percent !== null" label="Tagesfortschritt" :value="progress.percent" />
          <p v-else>Tagesfortschritt: – (alle Ziele übersprungen)</p>
          <dl class="day-counts">
            <div><dt>Erledigt</dt><dd>{{ progress.completed }}</dd></div>
            <div><dt>Offen</dt><dd>{{ progress.open }}</dd></div>
            <div><dt>Übersprungen</dt><dd>{{ progress.skipped }}</dd></div>
            <div><dt>Fehlgeschlagen</dt><dd>{{ progress.failed }}</dd></div>
          </dl>
          <p v-if="!isDocumented && !isFuture" class="hint">Für diesen Tag ist noch nichts dokumentiert.</p>
        </div>

        <div class="card day-goals">
          <h2>Ziele</h2>
          <DayGoalList :items="items" :readonly="isFuture" @change="changeStatus" />
        </div>
      </template>

      <DayNoteField
        :key="`${plan.id}:${date}`"
        :plan-id="plan.id"
        :date="date"
        :readonly="isFuture"
      />
    </template>
  </section>
</template>
