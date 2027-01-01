<script setup lang="ts">
import { formatPercent } from '../../utils/labels'
import BaseChart from './BaseChart.vue'

defineProps<{
  title: string
  periodLabel: string
  rows: { id: string; label: string; percent: number | null; documentedDays: number }[]
}>()
</script>

<template>
  <div class="card stat-section">
    <h3>{{ title }}</h3>
    <BaseChart
      type="bar"
      :label="`${title}, Werte in der folgenden Tabelle`"
      :labels="rows.map((row) => row.label)"
      :values="rows.map((row) => row.percent)"
    />
    <div class="table-scroll">
      <table class="stat-table">
        <caption class="visually-hidden">{{ title }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ periodLabel }}</th>
            <th scope="col">Erreicht</th>
            <th scope="col">Dokumentierte Tage</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id">
            <th scope="row">{{ row.label }}</th>
            <td>{{ formatPercent(row.percent) }}</td>
            <td>{{ row.documentedDays }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
