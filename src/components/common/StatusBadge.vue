<script setup lang="ts">
import type { PhaseStatus } from '../../types/phase'
import type { PlanStatus } from '../../types/plan'
import { STATUS_LABELS } from '../../utils/labels'

defineProps<{ status: PlanStatus | PhaseStatus }>()
</script>

<template>
  <span class="badge" :class="`badge-${status}`">{{ STATUS_LABELS[status] }}</span>
</template>
