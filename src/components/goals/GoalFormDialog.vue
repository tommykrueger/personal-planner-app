<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useAction } from '../../composables/useAction'
import { usePlanStore } from '../../stores/planStore'
import type { DevelopmentGoal } from '../../types/goal'
import { FREQUENCY_LABELS, GOAL_TYPE_LABELS } from '../../utils/labels'
import { validateGoal, type GoalInput } from '../../utils/validation'
import BaseModal from '../common/BaseModal.vue'
import FormField from '../common/FormField.vue'

const props = defineProps<{ planId: string; phaseId: string; goal: DevelopmentGoal | null }>()
const emit = defineEmits<{ close: [] }>()

const planStore = usePlanStore()
const { error, run } = useAction()
const form = reactive({
  title: props.goal?.title ?? '',
  description: props.goal?.description ?? '',
  category: props.goal?.category ?? '',
  type: props.goal?.type ?? 'boolean',
  frequency: props.goal?.frequency ?? 'daily',
  targetValue: (props.goal?.targetValue ?? '') as number | '',
  unit: props.goal?.unit ?? '',
  required: props.goal?.required ?? true,
})
const errors = ref<ReturnType<typeof validateGoal>>({})

function submit(): void {
  const { targetValue, ...fields } = form
  const input: GoalInput = typeof targetValue === 'number' ? { ...fields, targetValue } : { ...fields }
  errors.value = validateGoal(input)
  if (Object.keys(errors.value).length > 0) return

  const saved = run(() => {
    if (props.goal) planStore.updateGoal(props.planId, props.phaseId, props.goal.id, input)
    else planStore.createGoal(props.planId, props.phaseId, input)
  }, props.goal ? 'Ziel gespeichert.' : 'Ziel hinzugefügt.')
  if (saved) emit('close')
}
</script>

<template>
  <BaseModal :title="goal ? 'Ziel bearbeiten' : 'Neues Ziel'" @close="emit('close')">
    <form novalidate @submit.prevent="submit">
      <FormField v-slot="field" label="Titel *" :error="errors.title">
        <input
          :id="field.id"
          v-model="form.title"
          type="text"
          required
          autofocus
          :aria-invalid="field.invalid"
          :aria-describedby="field.describedby"
        >
      </FormField>
      <FormField v-slot="field" label="Beschreibung">
        <textarea :id="field.id" v-model="form.description" rows="2" />
      </FormField>
      <FormField v-slot="field" label="Kategorie">
        <input :id="field.id" v-model="form.category" type="text">
      </FormField>
      <FormField v-slot="field" label="Zieltyp">
        <select :id="field.id" v-model="form.type">
          <option v-for="(label, value) in GOAL_TYPE_LABELS" :key="value" :value="value">{{ label }}</option>
        </select>
      </FormField>
      <template v-if="form.type === 'numeric'">
        <FormField v-slot="field" label="Zielwert *" :error="errors.targetValue">
          <input
            :id="field.id"
            v-model.number="form.targetValue"
            type="number"
            min="0"
            step="any"
            required
            :aria-invalid="field.invalid"
            :aria-describedby="field.describedby"
          >
        </FormField>
        <FormField v-slot="field" label="Einheit">
          <input :id="field.id" v-model="form.unit" type="text" placeholder="z. B. Liter, Minuten">
        </FormField>
      </template>
      <FormField v-slot="field" label="Häufigkeit">
        <select :id="field.id" v-model="form.frequency">
          <option v-for="(label, value) in FREQUENCY_LABELS" :key="value" :value="value">{{ label }}</option>
        </select>
      </FormField>
      <label class="checkbox">
        <input v-model="form.required" type="checkbox">
        Pflichtziel
      </label>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <div class="form-actions">
        <button class="button button-secondary" type="button" @click="emit('close')">Abbrechen</button>
        <button class="button button-primary" type="submit">Speichern</button>
      </div>
    </form>
  </BaseModal>
</template>
