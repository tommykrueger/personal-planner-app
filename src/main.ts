import { createApp, h } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import { router } from './router'
import { StorageError } from './services/storage/StorageError'
import { initializeStores } from './stores/initializeStores'
import './styles/variables.css'
import './styles/global.css'
import './styles/components.css'

const pinia = createPinia()
let isReady = false
try {
  initializeStores(pinia)
  isReady = true
} catch (error: unknown) {
  console.error('Die Initialisierung des Speichers ist fehlgeschlagen.', error)
  createApp({
    render: () => h('main', { class: 'app-main', role: 'alert' }, [
      h('h1', 'Der Speicher konnte nicht initialisiert werden'),
      h('p', error instanceof StorageError ? error.message : 'Ein unerwarteter Fehler ist aufgetreten.'),
      h('p', 'Bitte prüfe die Browser-Konsole und sichere vorhandene Daten, bevor du Änderungen am lokalen Speicher vornimmst.'),
    ]),
  }).mount('#app')
}

if (isReady) {
  createApp(App).use(pinia).use(router).mount('#app')
}
