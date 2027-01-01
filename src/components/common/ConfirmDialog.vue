<script setup lang="ts">
import { useAction } from '../../composables/useAction'
import BaseModal from './BaseModal.vue'

const props = defineProps<{
  title: string
  confirmLabel: string
  success: string
  action: () => void
  danger?: boolean
}>()
const emit = defineEmits<{ close: [] }>()

const { error, run } = useAction()

function confirm(): void {
  if (run(props.action, props.success)) emit('close')
}
</script>

<template>
  <BaseModal :title="title" @close="emit('close')">
    <slot />
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    <div class="form-actions">
      <button class="button button-secondary" type="button" autofocus @click="emit('close')">Abbrechen</button>
      <button class="button" :class="danger ? 'button-danger' : 'button-primary'" type="button" @click="confirm">
        {{ confirmLabel }}
      </button>
    </div>
  </BaseModal>
</template>
