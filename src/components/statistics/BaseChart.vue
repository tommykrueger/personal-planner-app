<script setup lang="ts">
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js'
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'

Chart.register(
  BarController, BarElement, CategoryScale, LinearScale, LineController, LineElement, PointElement, Tooltip,
)

const COLOR = '#2f855a'

const props = defineProps<{
  type: 'bar' | 'line'
  /** Beschreibung für Screenreader. */
  label: string
  labels: string[]
  /** Prozentwerte; `null` erzeugt eine Lücke statt 0 %. */
  values: (number | null)[]
  horizontal?: boolean
  height?: string
}>()

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let chart: Chart | null = null

function data() {
  return {
    labels: [...props.labels],
    datasets: [{
      data: [...props.values], backgroundColor: COLOR, borderColor: COLOR, maxBarThickness: 40, clip: false as const,
    }],
  }
}

onMounted(() => {
  if (!canvas.value) return
  const percentAxis = { min: 0, max: 100, ticks: { callback: (value: string | number) => `${value} %` } }
  chart = new Chart(canvas.value, {
    type: props.type,
    data: data(),
    options: {
      animation: false,
      maintainAspectRatio: false,
      layout: { padding: { top: 6 } },
      indexAxis: props.horizontal ? 'y' : 'x',
      scales: props.horizontal ? { x: percentAxis } : { y: percentAxis },
    },
  })
})

watch(() => [props.labels, props.values], () => {
  if (!chart) return
  chart.data = data()
  chart.update()
})

onBeforeUnmount(() => chart?.destroy())
</script>

<template>
  <div class="chart" :style="{ height: height ?? '16rem' }">
    <canvas ref="canvas" role="img" :aria-label="label" />
  </div>
</template>
