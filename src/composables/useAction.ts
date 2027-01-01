import { ref } from 'vue'
import { ServiceError } from '../services/ServiceError'
import { StorageError } from '../services/storage/StorageError'
import { useNotice } from './useNotice'

/** Führt eine Store-Aktion aus und macht erwartete Fehler für die Oberfläche sichtbar. */
export function useAction() {
  const error = ref('')
  const { notify } = useNotice()

  /** Ohne `success` erscheint keine Meldung, etwa beim Speichern während des Tippens. */
  function run(action: () => void, success?: string): boolean {
    error.value = ''
    try {
      action()
    } catch (cause: unknown) {
      if (!(cause instanceof ServiceError || cause instanceof StorageError)) throw cause
      error.value = cause.message
      return false
    }
    if (success) notify(success)
    return true
  }

  return { error, run }
}
