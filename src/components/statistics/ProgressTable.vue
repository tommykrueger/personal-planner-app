<script setup lang="ts">
import type { DayProgress } from '../../utils/calculations'
import { formatPercent } from '../../utils/labels'

defineProps<{
  caption: string
  rows: { id: string; name: string; progress: DayProgress }[]
}>()
</script>

<template>
  <div class="table-scroll">
    <table class="stat-table">
      <caption class="visually-hidden">{{ caption }}</caption>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Erreicht</th>
          <th scope="col">Erledigt</th>
          <th scope="col">Fehlgeschlagen</th>
          <th scope="col">Offen</th>
          <th scope="col">Übersprungen</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.id">
          <th scope="row">{{ row.name }}</th>
          <td>{{ formatPercent(row.progress.percent) }}</td>
          <td>{{ row.progress.completed }}</td>
          <td>{{ row.progress.failed }}</td>
          <td>{{ row.progress.open }}</td>
          <td>{{ row.progress.skipped }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
