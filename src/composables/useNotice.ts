import { readonly, ref } from 'vue'

const message = ref('')
let timeout: ReturnType<typeof setTimeout> | undefined

function notify(text: string): void {
  clearTimeout(timeout)
  message.value = text
  timeout = setTimeout(() => { message.value = '' }, 4000)
}

export function useNotice() {
  return { message: readonly(message), notify }
}
