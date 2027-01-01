import type { Pinia } from 'pinia'
import { storageService } from '../services/storage'
import { usePlanStore } from './planStore'
import { useSettingsStore } from './settingsStore'
import { useTrackingStore } from './trackingStore'

const initialized = new WeakSet<Pinia>()

/** Läuft synchron und vor dem Mounten; weitere Aufrufe für dieselbe Pinia-Instanz tun nichts. */
export function initializeStores(pinia: Pinia): void {
  if (initialized.has(pinia)) return

  storageService.initialize()
  useSettingsStore(pinia).load()
  usePlanStore(pinia).load()
  useTrackingStore(pinia).load()
  initialized.add(pinia)
}
