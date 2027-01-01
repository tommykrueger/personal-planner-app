<script setup lang="ts">
import { computed } from 'vue'
import type { MoveOffset } from '../../services/phaseService'
import type { DevelopmentGoal } from '../../types/goal'
import { byOrder } from '../../utils/calculations'
import { FREQUENCY_LABELS, GOAL_TYPE_LABELS } from '../../utils/labels'

const props = defineProps<{ goals: DevelopmentGoal[] }>()
const emit = defineEmits<{
  edit: [goal: DevelopmentGoal]
  move: [goalId: string, offset: MoveOffset]
}>()

const sortedGoals = computed(() => byOrder(props.goals))

function summary(goal: DevelopmentGoal): string {
  const target = goal.type === 'numeric'
    ? `Ziel: ${goal.targetValue?.toLocaleString('de-DE') ?? '–'} ${goal.unit ?? ''}`.trim()
    : GOAL_TYPE_LABELS.boolean
  return [goal.category, target, FREQUENCY_LABELS[goal.frequency], goal.required ? 'Pflichtziel' : 'Optional']
    .filter(Boolean)
    .join(' · ')
}
</script>

<template>
  <p v-if="goals.length === 0" class="hint">Noch keine Ziele in dieser Phase.</p>
  <ol v-else class="goal-list">
    <li v-for="(goal, index) in sortedGoals" :key="goal.id">
      <div class="goal-text">
        <strong>{{ goal.title }}</strong>
        <span v-if="goal.description">{{ goal.description }}</span>
        <small>{{ summary(goal) }}</small>
      </div>
      <div class="actions">
        <button
          class="button button-secondary"
          type="button"
          :disabled="index === 0"
          :aria-label="`Ziel „${goal.title}“ nach oben`"
          @click="emit('move', goal.id, -1)"
        >↑</button>
        <button
          class="button button-secondary"
          type="button"
          :disabled="index === sortedGoals.length - 1"
          :aria-label="`Ziel „${goal.title}“ nach unten`"
          @click="emit('move', goal.id, 1)"
        >↓</button>
        <button
          class="button button-secondary"
          type="button"
          :aria-label="`Ziel „${goal.title}“ bearbeiten`"
          @click="emit('edit', goal)"
        >Bearbeiten</button>
      </div>
    </li>
  </ol>
</template>
