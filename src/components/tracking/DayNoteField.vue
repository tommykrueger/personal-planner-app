<script setup lang="ts">
import { ref } from 'vue'
import { useAction } from '../../composables/useAction'
import { useTrackingStore } from '../../stores/trackingStore'
import FormField from '../common/FormField.vue'

// Der Aufrufer setzt pro Plan und Datum einen eigenen `key`, damit der Entwurf neu geladen wird.
const props = defineProps<{ planId: string; date: string; readonly: boolean }>()

const trackingStore = useTrackingStore()
const { error, run } = useAction()
const draft = ref(trackingStore.dayNoteText(props.planId, props.date))

function save(): void {
  run(() => trackingStore.saveDayNote(props.planId, props.date, draft.value))
}
</script>

<template>
  <div class="card day-note">
    <FormField v-slot="field" label="Tagesnotiz (optional)" :error="error">
      <textarea
        :id="field.id"
        v-model="draft"
        rows="4"
        :readonly="readonly"
        :aria-invalid="field.invalid"
        :aria-describedby="field.describedby"
        @input="save"
      />
    </FormField>
    <p v-if="!readonly" class="hint">Wird beim Tippen automatisch gespeichert.</p>
  </div>
</template>
