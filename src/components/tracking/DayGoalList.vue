<script setup lang="ts">
import type { DayGoal } from '../../services/dayService'
import type { DevelopmentGoal } from '../../types/goal'
import type { TrackingStatus } from '../../types/tracking'
import { FREQUENCY_LABELS, TRACKING_STATUS_LABELS } from '../../utils/labels'

defineProps<{ items: DayGoal[]; readonly: boolean }>()
const emit = defineEmits<{ change: [goalId: string, status: TrackingStatus] }>()

const statuses: TrackingStatus[] = ['pending', 'completed', 'failed', 'skipped']

function summary(goal: DevelopmentGoal): string {
  const target = goal.type === 'numeric' && goal.targetValue !== undefined
    ? `Ziel: ${goal.targetValue.toLocaleString('de-DE')} ${goal.unit ?? ''}`.trim()
    : ''
  const frequency = goal.frequency === 'daily' ? '' : FREQUENCY_LABELS[goal.frequency]
  return [goal.category, target, frequency, goal.required ? 'Pflichtziel' : 'Optional']
    .filter(Boolean)
    .join(' · ')
}
</script>

<template>
  <ul class="goal-list">
    <li v-for="{ goal, status } in items" :key="goal.id">
      <div class="goal-text">
        <strong>{{ goal.title }}</strong>
        <span v-if="goal.description">{{ goal.description }}</span>
        <small>{{ summary(goal) }}</small>
      </div>
      <div class="status-options" role="group" :aria-label="`Status für „${goal.title}“`">
        <button
          v-for="option in statuses"
          :key="option"
          class="status-option"
          :class="`status-${option}`"
          type="button"
          :disabled="readonly"
          :aria-pressed="status === option"
          @click="status !== option && emit('change', goal.id, option)"
        >{{ TRACKING_STATUS_LABELS[option] }}</button>
      </div>
    </li>
  </ul>
</template>
