<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import ConfirmDialog from '../components/common/ConfirmDialog.vue'
import EmptyState from '../components/common/EmptyState.vue'
import ProgressBar from '../components/common/ProgressBar.vue'
import StatusBadge from '../components/common/StatusBadge.vue'
import GoalFormDialog from '../components/goals/GoalFormDialog.vue'
import GoalList from '../components/goals/GoalList.vue'
import PhaseFormDialog from '../components/phases/PhaseFormDialog.vue'
import PhaseStartDialog from '../components/phases/PhaseStartDialog.vue'
import PlanFormDialog from '../components/plans/PlanFormDialog.vue'
import { useAction } from '../composables/useAction'
import type { MoveOffset } from '../services/phaseService'
import { usePlanStore } from '../stores/planStore'
import { useTrackingStore } from '../stores/trackingStore'
import type { DevelopmentGoal } from '../types/goal'
import type { DevelopmentPhase } from '../types/phase'
import { byOrder, planProgress } from '../utils/calculations'
import { formatDate } from '../utils/date'

type Dialog =
  | { kind: 'plan' }
  | { kind: 'phase'; phase: DevelopmentPhase | null }
  | { kind: 'start' | 'complete' | 'delete'; phase: DevelopmentPhase }
  | { kind: 'goal'; phaseId: string; goal: DevelopmentGoal | null }

const route = useRoute()
const planStore = usePlanStore()
const trackingStore = useTrackingStore()
const { error, run } = useAction()
const dialog = ref<Dialog | null>(null)

const plan = computed(() => planStore.planById(String(route.params.planId)))
const phases = computed(() => byOrder(plan.value?.phases ?? []))
const trackingCount = computed(() =>
  dialog.value?.kind === 'delete' ? trackingStore.entriesByPhase(dialog.value.phase.id).length : 0)

watch(() => route.params.planId, () => {
  dialog.value = null
  error.value = ''
})

function movePhase(phaseId: string, offset: MoveOffset): void {
  run(() => plan.value && planStore.movePhase(plan.value.id, phaseId, offset), 'Reihenfolge geändert.')
}

function moveGoal(phaseId: string, goalId: string, offset: MoveOffset): void {
  run(() => plan.value && planStore.moveGoal(plan.value.id, phaseId, goalId, offset), 'Reihenfolge geändert.')
}

function confirmPhaseAction(): void {
  const current = dialog.value
  if (!plan.value) return
  if (current?.kind === 'complete') planStore.completePhase(plan.value.id, current.phase.id)
  if (current?.kind === 'delete') planStore.deletePhase(plan.value.id, current.phase.id)
}
</script>

<template>
  <EmptyState v-if="!plan" title="Plan nicht gefunden" description="Dieser Plan existiert nicht (mehr).">
    <RouterLink class="button button-primary" :to="{ name: 'plans' }">Zur Planübersicht</RouterLink>
  </EmptyState>

  <section v-else aria-labelledby="plan-title">
    <RouterLink class="back-link" :to="{ name: 'plans' }">← Alle Pläne</RouterLink>
    <div class="page-heading">
      <div>
        <StatusBadge :status="plan.status" />
        <h1 id="plan-title">{{ plan.name }}</h1>
        <p v-if="plan.description" class="description">{{ plan.description }}</p>
      </div>
      <div class="actions">
        <button class="button button-secondary" type="button" @click="dialog = { kind: 'plan' }">
          Plan bearbeiten
        </button>
        <button class="button button-primary" type="button" @click="dialog = { kind: 'phase', phase: null }">
          Neue Phase
        </button>
      </div>
    </div>

    <ProgressBar label="Abgeschlossene Phasen" :value="planProgress(plan)" />
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <EmptyState
      v-if="phases.length === 0"
      title="Noch keine Phasen"
      description="Lege eine Phase an, definiere ihre Dauer und füge Ziele hinzu."
    >
      <button class="button button-primary" type="button" @click="dialog = { kind: 'phase', phase: null }">
        Erste Phase erstellen
      </button>
    </EmptyState>

    <ol v-else class="phase-list">
      <li v-for="(phase, index) in phases" :key="phase.id" class="card phase-card">
        <div class="card-heading">
          <h2>{{ index + 1 }}. {{ phase.name }}</h2>
          <StatusBadge :status="phase.status" />
        </div>
        <p v-if="phase.description" class="description">{{ phase.description }}</p>
        <p class="hint">
          {{ phase.durationDays }} Tage ·
          <template v-if="phase.startDate && phase.endDate">
            {{ formatDate(phase.startDate) }} bis {{ formatDate(phase.endDate) }}
          </template>
          <template v-else>Kein Startdatum</template>
        </p>
        <div class="actions">
          <button
            v-if="(phase.status === 'draft' || phase.status === 'scheduled') && plan.status !== 'archived'"
            class="button button-primary"
            type="button"
            @click="dialog = { kind: 'start', phase }"
          >Starten</button>
          <button
            v-if="phase.status === 'active'"
            class="button button-primary"
            type="button"
            @click="dialog = { kind: 'complete', phase }"
          >Abschließen</button>
          <button
            class="button button-secondary"
            type="button"
            :disabled="index === 0"
            :aria-label="`Phase „${phase.name}“ nach oben`"
            @click="movePhase(phase.id, -1)"
          >↑</button>
          <button
            class="button button-secondary"
            type="button"
            :disabled="index === phases.length - 1"
            :aria-label="`Phase „${phase.name}“ nach unten`"
            @click="movePhase(phase.id, 1)"
          >↓</button>
          <button class="button button-secondary" type="button" @click="dialog = { kind: 'phase', phase }">
            Bearbeiten
          </button>
          <button class="button button-danger-outline" type="button" @click="dialog = { kind: 'delete', phase }">
            Löschen
          </button>
        </div>

        <h3>Ziele ({{ phase.goals.length }})</h3>
        <GoalList
          :goals="phase.goals"
          @edit="(goal) => dialog = { kind: 'goal', phaseId: phase.id, goal }"
          @move="(goalId, offset) => moveGoal(phase.id, goalId, offset)"
        />
        <button
          class="button button-secondary"
          type="button"
          @click="dialog = { kind: 'goal', phaseId: phase.id, goal: null }"
        >Ziel hinzufügen</button>
      </li>
    </ol>

    <PlanFormDialog v-if="dialog?.kind === 'plan'" :plan="plan" @close="dialog = null" />
    <PhaseFormDialog
      v-else-if="dialog?.kind === 'phase'"
      :plan-id="plan.id"
      :phase="dialog.phase"
      @close="dialog = null"
    />
    <PhaseStartDialog
      v-else-if="dialog?.kind === 'start'"
      :plan="plan"
      :phase="dialog.phase"
      @close="dialog = null"
    />
    <GoalFormDialog
      v-else-if="dialog?.kind === 'goal'"
      :plan-id="plan.id"
      :phase-id="dialog.phaseId"
      :goal="dialog.goal"
      @close="dialog = null"
    />
    <ConfirmDialog
      v-else-if="dialog?.kind === 'complete'"
      title="Phase abschließen?"
      confirm-label="Abschließen"
      success="Phase abgeschlossen."
      :action="confirmPhaseAction"
      @close="dialog = null"
    >
      <p>„{{ dialog.phase.name }}“ wird als abgeschlossen markiert. Das Tracking bleibt erhalten.</p>
    </ConfirmDialog>
    <ConfirmDialog
      v-else-if="dialog?.kind === 'delete'"
      title="Phase löschen?"
      confirm-label="Endgültig löschen"
      success="Phase gelöscht."
      danger
      :action="confirmPhaseAction"
      @close="dialog = null"
    >
      <p>
        „{{ dialog.phase.name }}“ wird mit {{ dialog.phase.goals.length }} Ziel(en) und
        {{ trackingCount }} Tracking-Eintrag/-Einträgen gelöscht. Das lässt sich nicht rückgängig machen.
      </p>
    </ConfirmDialog>
  </section>
</template>
