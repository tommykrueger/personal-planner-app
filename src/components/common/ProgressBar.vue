<script setup lang="ts">
defineProps<{ value: number; label: string }>()
</script>

<template>
  <div class="progress">
    <span>{{ label }}: {{ value }} %</span>
    <progress max="100" :value="value" :aria-label="label" />
  </div>
</template>
