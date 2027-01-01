<script setup lang="ts">
import { computed, ref } from 'vue'
import ConfirmDialog from '../components/common/ConfirmDialog.vue'
import EmptyState from '../components/common/EmptyState.vue'
import ProgressBar from '../components/common/ProgressBar.vue'
import StatusBadge from '../components/common/StatusBadge.vue'
import PlanFormDialog from '../components/plans/PlanFormDialog.vue'
import { usePlanStore } from '../stores/planStore'
import { useTrackingStore } from '../stores/trackingStore'
import type { DevelopmentPlan } from '../types/plan'
import { planProgress } from '../utils/calculations'
import { formatTimestamp } from '../utils/date'

type Dialog =
  | { kind: 'form'; plan: DevelopmentPlan | null }
  | { kind: 'delete'; plan: DevelopmentPlan }

const planStore = usePlanStore()
const trackingStore = useTrackingStore()
const dialog = ref<Dialog | null>(null)

const trackingCount = computed(() => {
  const current = dialog.value
  if (current?.kind !== 'delete') return 0
  return trackingStore.entries.filter((entry) => entry.planId === current.plan.id).length
})
</script>

<template>
  <section aria-labelledby="plans-title">
    <div class="page-heading">
      <h1 id="plans-title">Meine Pläne</h1>
      <button class="button button-primary" type="button" @click="dialog = { kind: 'form', plan: null }">
        Neuer Plan
      </button>
    </div>

    <EmptyState
      v-if="planStore.plans.length === 0"
      title="Noch keine Pläne"
      description="Erstelle deinen ersten Entwicklungsplan und teile ihn anschließend in Phasen auf."
    >
      <button class="button button-primary" type="button" @click="dialog = { kind: 'form', plan: null }">
        Ersten Plan erstellen
      </button>
    </EmptyState>

    <ul v-else class="plan-grid">
      <li v-for="plan in planStore.plans" :key="plan.id" class="card plan-card">
        <div class="card-heading">
          <h2>
            <RouterLink :to="{ name: 'plan-detail', params: { planId: plan.id } }">{{ plan.name }}</RouterLink>
          </h2>
          <StatusBadge :status="plan.status" />
        </div>
        <p class="description">{{ plan.description || 'Keine Beschreibung' }}</p>
        <p class="hint">
          {{ plan.phases.length }} {{ plan.phases.length === 1 ? 'Phase' : 'Phasen' }} ·
          Erstellt am {{ formatTimestamp(plan.createdAt) }}
        </p>
        <ProgressBar label="Abgeschlossene Phasen" :value="planProgress(plan)" />
        <div class="actions">
          <RouterLink class="button button-primary" :to="{ name: 'plan-detail', params: { planId: plan.id } }">
            Öffnen
          </RouterLink>
          <button class="button button-secondary" type="button" @click="dialog = { kind: 'form', plan }">
            Bearbeiten
          </button>
          <button class="button button-danger-outline" type="button" @click="dialog = { kind: 'delete', plan }">
            Löschen
          </button>
        </div>
      </li>
    </ul>

    <PlanFormDialog v-if="dialog?.kind === 'form'" :plan="dialog.plan" @close="dialog = null" />
    <ConfirmDialog
      v-else-if="dialog?.kind === 'delete'"
      title="Plan löschen?"
      confirm-label="Endgültig löschen"
      success="Plan gelöscht."
      danger
      :action="() => dialog?.kind === 'delete' && planStore.deletePlan(dialog.plan.id)"
      @close="dialog = null"
    >
      <p>
        „{{ dialog.plan.name }}“ wird mit {{ dialog.plan.phases.length }} Phase(n), allen Zielen und
        {{ trackingCount }} Tracking-Eintrag/-Einträgen und seinen Tagesnotizen gelöscht. Das lässt sich nicht rückgängig machen.
      </p>
    </ConfirmDialog>
  </section>
</template>
