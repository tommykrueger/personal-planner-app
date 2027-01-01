<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useAction } from '../../composables/useAction'
import { usePlanStore } from '../../stores/planStore'
import type { DevelopmentPhase } from '../../types/phase'
import { addDays, formatDate, isCalendarDate } from '../../utils/date'
import { MAX_DURATION_DAYS, validatePhase, type PhaseInput } from '../../utils/validation'
import BaseModal from '../common/BaseModal.vue'
import FormField from '../common/FormField.vue'

const props = defineProps<{ planId: string; phase: DevelopmentPhase | null }>()
const emit = defineEmits<{ close: [] }>()

const planStore = usePlanStore()
const { error, run } = useAction()
const form = reactive({
  name: props.phase?.name ?? '',
  description: props.phase?.description ?? '',
  durationDays: (props.phase?.durationDays ?? 30) as number | '',
  startDate: props.phase?.startDate ?? '',
})
const errors = ref<ReturnType<typeof validatePhase>>({})

const endDate = computed(() => {
  const days = form.durationDays
  if (!isCalendarDate(form.startDate) || typeof days !== 'number') return null
  return Number.isInteger(days) && days >= 1 && days <= MAX_DURATION_DAYS ? addDays(form.startDate, days - 1) : null
})

function submit(): void {
  const input: PhaseInput = {
    name: form.name,
    description: form.description,
    durationDays: typeof form.durationDays === 'number' ? form.durationDays : Number.NaN,
    startDate: form.startDate || null,
  }
  errors.value = validatePhase(input)
  if (Object.keys(errors.value).length > 0) return

  const saved = run(() => {
    if (props.phase) planStore.updatePhase(props.planId, props.phase.id, input)
    else planStore.createPhase(props.planId, input)
  }, props.phase ? 'Phase gespeichert.' : 'Phase erstellt.')
  if (saved) emit('close')
}
</script>

<template>
  <BaseModal :title="phase ? 'Phase bearbeiten' : 'Neue Phase'" @close="emit('close')">
    <form novalidate @submit.prevent="submit">
      <FormField v-slot="field" label="Name *" :error="errors.name">
        <input
          :id="field.id"
          v-model="form.name"
          type="text"
          required
          autofocus
          :aria-invalid="field.invalid"
          :aria-describedby="field.describedby"
        >
      </FormField>
      <FormField v-slot="field" label="Beschreibung">
        <textarea :id="field.id" v-model="form.description" rows="3" />
      </FormField>
      <FormField v-slot="field" label="Dauer in Tagen *" :error="errors.durationDays">
        <input
          :id="field.id"
          v-model.number="form.durationDays"
          type="number"
          min="1"
          :max="MAX_DURATION_DAYS"
          step="1"
          required
          :aria-invalid="field.invalid"
          :aria-describedby="field.describedby"
        >
      </FormField>
      <FormField v-slot="field" label="Startdatum" :error="errors.startDate">
        <input
          :id="field.id"
          v-model="form.startDate"
          type="date"
          :aria-invalid="field.invalid"
          :aria-describedby="field.describedby"
        >
      </FormField>
      <p v-if="endDate" class="hint">Enddatum: {{ formatDate(endDate) }}</p>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <div class="form-actions">
        <button class="button button-secondary" type="button" @click="emit('close')">Abbrechen</button>
        <button class="button button-primary" type="submit">Speichern</button>
      </div>
    </form>
  </BaseModal>
</template>
