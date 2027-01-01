import { onBeforeUnmount, ref } from 'vue'
import { todayLocal } from '../utils/date'

/** Aktuelles lokales Datum, das auch bei offener Seite über Mitternacht weiterläuft. */
export function useToday() {
  const today = ref(todayLocal())
  const refresh = () => {
    today.value = todayLocal()
  }
  const timer = setInterval(refresh, 30_000)
  document.addEventListener('visibilitychange', refresh)

  onBeforeUnmount(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', refresh)
  })

  return today
}
