<script setup lang="ts">
export interface StatTile {
  label: string
  value: string
  hint?: string
}

defineProps<{ tiles: StatTile[] }>()
</script>

<template>
  <dl class="stat-tiles">
    <div v-for="tile in tiles" :key="tile.label" class="card stat-tile">
      <dt>{{ tile.label }}</dt>
      <dd>{{ tile.value }}</dd>
      <dd v-if="tile.hint" class="hint">{{ tile.hint }}</dd>
    </div>
  </dl>
</template>
