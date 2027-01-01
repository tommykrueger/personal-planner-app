<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAction } from '../../composables/useAction'
import { usePlanStore } from '../../stores/planStore'
import type { DevelopmentPhase } from '../../types/phase'
import type { DevelopmentPlan } from '../../types/plan'
import { addDays, formatDate, isCalendarDate, todayLocal } from '../../utils/date'
import BaseModal from '../common/BaseModal.vue'
import FormField from '../common/FormField.vue'

const props = defineProps<{ plan: DevelopmentPlan; phase: DevelopmentPhase }>()
const emit = defineEmits<{ close: [] }>()

const planStore = usePlanStore()
const { error, run } = useAction()
const startDate = ref(props.phase.startDate ?? todayLocal())
const dateError = ref('')

const endDate = computed(() =>
  isCalendarDate(startDate.value) ? addDays(startDate.value, props.phase.durationDays - 1) : null)
const runningPhase = computed(() => props.plan.phases.find((phase) => phase.status === 'active'))
const otherPlan = computed(() =>
  planStore.activePlan && planStore.activePlan.id !== props.plan.id ? planStore.activePlan : null)

function submit(): void {
  dateError.value = isCalendarDate(startDate.value) ? '' : 'Bitte gib ein gültiges Startdatum ein.'
  if (dateError.value) return
  const started = run(() => planStore.startPhase(props.plan.id, props.phase.id, startDate.value), 'Phase gestartet.')
  if (started) emit('close')
}
</script>

<template>
  <BaseModal :title="`„${phase.name}“ starten`" @close="emit('close')">
    <form novalidate @submit.prevent="submit">
      <FormField v-slot="field" label="Startdatum *" :error="dateError">
        <input
          :id="field.id"
          v-model="startDate"
          type="date"
          required
          autofocus
          :aria-invalid="field.invalid"
          :aria-describedby="field.describedby"
        >
      </FormField>
      <p v-if="endDate" class="hint">Enddatum: {{ formatDate(endDate) }} ({{ phase.durationDays }} Tage)</p>
      <p v-if="runningPhase">
        Die aktive Phase „{{ runningPhase.name }}“ wird abgeschlossen. Ihr Tracking bleibt erhalten.
      </p>
      <p v-if="otherPlan">
        Dieser Plan wird aktiv. „{{ otherPlan.name }}“ wird auf Entwurf gesetzt.
      </p>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <div class="form-actions">
        <button class="button button-secondary" type="button" @click="emit('close')">Abbrechen</button>
        <button class="button button-primary" type="submit">Phase starten</button>
      </div>
    </form>
  </BaseModal>
</template>
