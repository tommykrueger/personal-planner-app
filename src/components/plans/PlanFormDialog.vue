<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useAction } from '../../composables/useAction'
import { usePlanStore } from '../../stores/planStore'
import type { DevelopmentPlan } from '../../types/plan'
import { validatePlan } from '../../utils/validation'
import BaseModal from '../common/BaseModal.vue'
import FormField from '../common/FormField.vue'

const props = defineProps<{ plan: DevelopmentPlan | null }>()
const emit = defineEmits<{ close: [] }>()

const planStore = usePlanStore()
const { error, run } = useAction()
const form = reactive({ name: props.plan?.name ?? '', description: props.plan?.description ?? '' })
const errors = ref<ReturnType<typeof validatePlan>>({})

function submit(): void {
  errors.value = validatePlan(form)
  if (Object.keys(errors.value).length > 0) return

  const input = { name: form.name, description: form.description.trim() }
  const saved = run(() => {
    if (props.plan) planStore.updatePlan(props.plan.id, input)
    else planStore.createPlan(input)
  }, props.plan ? 'Plan gespeichert.' : 'Plan erstellt.')
  if (saved) emit('close')
}
</script>

<template>
  <BaseModal :title="plan ? 'Plan bearbeiten' : 'Neuer Plan'" @close="emit('close')">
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
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <div class="form-actions">
        <button class="button button-secondary" type="button" @click="emit('close')">Abbrechen</button>
        <button class="button button-primary" type="submit">Speichern</button>
      </div>
    </form>
  </BaseModal>
</template>
