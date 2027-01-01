<script setup lang="ts">
import { useId } from 'vue'

defineProps<{ label: string; error?: string | undefined }>()

const id = useId()
const errorId = `${id}-error`
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <slot :id="id" :invalid="Boolean(error)" :describedby="error ? errorId : undefined" />
    <p v-if="error" :id="errorId" class="form-error">{{ error }}</p>
  </div>
</template>
