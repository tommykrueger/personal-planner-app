<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import BaseModal from '../components/common/BaseModal.vue'
import { BackupError, type Backup } from '../services/backupFormat'
import { exportService } from '../services/exportService'
import { importService } from '../services/importService'
import { StorageError } from '../services/storage/StorageError'
import { usePlanStore } from '../stores/planStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useTrackingStore } from '../stores/trackingStore'

const planStore = usePlanStore()
const trackingStore = useTrackingStore()
const settingsStore = useSettingsStore()
const fileInput = ref<HTMLInputElement | null>(null)
const backup = ref<Backup | null>(null)
const filename = ref('')
const error = ref('')
const success = ref('')
const busy = ref(false)
const confirming = ref(false)
const summary = computed(() => backup.value ? importService.summarize(backup.value) : null)

function showError(cause: unknown): void {
  console.error('Datenverwaltung fehlgeschlagen:', cause)
  error.value = cause instanceof BackupError || cause instanceof StorageError
    ? cause.message
    : 'Ein unerwarteter Fehler ist aufgetreten. Bitte prüfe die Browser-Konsole.'
}

function clearSelection(): void {
  backup.value = null
  filename.value = ''
  if (fileInput.value) fileInput.value.value = ''
}

async function selectFile(event: Event): Promise<void> {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) return
  const file = input.files?.[0]
  clearSelection()
  error.value = ''
  success.value = ''
  if (!file) return
  filename.value = file.name
  busy.value = true
  try {
    backup.value = await importService.readFile(file)
  } catch (cause: unknown) {
    showError(cause)
  } finally {
    busy.value = false
  }
}

async function download(): Promise<void> {
  error.value = ''
  success.value = ''
  busy.value = true
  await nextTick()
  try {
    exportService.download()
    success.value = 'Der Backup-Download wurde gestartet.'
  } catch (cause: unknown) {
    showError(cause)
  } finally {
    busy.value = false
  }
}

async function confirmImport(): Promise<void> {
  if (!backup.value || busy.value) return
  error.value = ''
  success.value = ''
  busy.value = true
  await nextTick()
  try {
    const data = backup.value.data
    importService.import(backup.value)
    planStore.plans = data.plans
    planStore.isLoaded = true
    trackingStore.entries = data.tracking
    trackingStore.dayNotes = data.dayNotes
    trackingStore.isLoaded = true
    settingsStore.settings = data.settings
    settingsStore.isLoaded = true
    confirming.value = false
    clearSelection()
    success.value = 'Das Backup wurde vollständig importiert.'
  } catch (cause: unknown) {
    confirming.value = false
    showError(cause)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-labelledby="settings-title">
    <div class="page-heading"><h1 id="settings-title">Einstellungen</h1></div>
    <h2>Datenverwaltung</h2>
    <section class="card stat-section" aria-labelledby="export-title">
      <h3 id="export-title">Daten exportieren</h3>
      <p>Lade alle Pläne, Tracking-Einträge, Tagesnotizen und Einstellungen als JSON-Backup herunter.</p>
      <p class="hint">Bewahre die Datei sicher auf: Sie enthält deine persönlichen Daten.</p>
      <button class="button button-primary" type="button" :disabled="busy" @click="download">
        {{ busy ? 'Bitte warten …' : 'Backup herunterladen' }}
      </button>
    </section>

    <section class="card stat-section" aria-labelledby="import-title">
      <h3 id="import-title">Daten importieren</h3>
      <p>Wähle ein zuvor exportiertes JSON-Backup aus (maximal 10 MiB).</p>
      <div class="field">
        <label for="backup-file">Backup-Datei</label>
        <input id="backup-file" ref="fileInput" type="file" accept=".json,application/json" :disabled="busy" @change="selectFile">
      </div>
      <p v-if="filename" class="description">Ausgewählt: {{ filename }}</p>
      <div v-if="summary">
        <h3>Zusammenfassung</h3>
        <ul>
          <li>Pläne: {{ summary.plans }}</li>
          <li>Phasen: {{ summary.phases }}</li>
          <li>Ziele: {{ summary.goals }}</li>
          <li>Tracking-Einträge: {{ summary.tracking }}</li>
          <li>Tagesnotizen: {{ summary.dayNotes }}</li>
          <li>Exportdatum: {{ new Date(summary.exportedAt).toLocaleString('de-DE') }}</li>
        </ul>
        <p><strong>Achtung: Der Import ersetzt alle vorhandenen Anwendungsdaten vollständig.</strong></p>
        <p class="hint">Erstelle vorher ein eigenes Backup der aktuellen Daten.</p>
        <div class="actions">
          <button class="button button-danger" type="button" :disabled="busy" @click="confirming = true">Backup importieren</button>
          <button class="button button-secondary" type="button" :disabled="busy" @click="clearSelection">Abbrechen</button>
        </div>
      </div>
    </section>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    <p v-if="success" role="status">{{ success }}</p>
    <p v-if="busy" role="status">Bitte warten …</p>

    <BaseModal v-if="confirming" title="Backup importieren?" @close="!busy && (confirming = false)">
      <p>Alle vorhandenen Pläne, Tracking-Einträge, Tagesnotizen und Einstellungen werden vollständig ersetzt.</p>
      <div class="form-actions">
        <button class="button button-secondary" type="button" :disabled="busy" autofocus @click="confirming = false">Abbrechen</button>
        <button class="button button-danger" type="button" :disabled="busy" @click="confirmImport">
          {{ busy ? 'Import läuft …' : 'Endgültig importieren' }}
        </button>
      </div>
    </BaseModal>
  </section>
</template>
