import { onBeforeUnmount, ref } from 'vue'
import { useToast } from '@/shared/composables/useToast'

const toast = useToast()
function getErrorMessage(error: unknown): string {
  const err = error as {
    response?: {
      data?: {
        detail?: string // <-- untuk RFC 9457
        message?: string | string[]
        errors?: Record<string, string[]> // <-- untuk validasi Laravel
      }
    }
    message?: string
  }

  const data = err?.response?.data

  // 1. Prioritas utama: RFC 9457 `detail`
  if (data?.detail && typeof data.detail === 'string') {
    return data.detail
  }

  // 2. Fallback: Laravel validation `errors`
  if (data?.errors && typeof data.errors === 'object') {
    const firstError = Object.values(data.errors)[0]
    if (Array.isArray(firstError) && firstError[0]) {
      return firstError[0]
    }
  }

  // 3. Fallback: `message` (string atau array)
  const message = data?.message
  if (Array.isArray(message)) {
    return message.join(', ')
  }
  if (typeof message === 'string' && message) {
    return message
  }

  // 4. Fallback terakhir: error.message dari Axios
  return err?.message || 'Terjadi kesalahan.'
}

export function usePosFeedback() {
  const message = ref('')
  const errorMessage = ref('')

  let messageTimer: ReturnType<typeof setTimeout> | undefined

  function clearMessages(): void {
    clearTimeout(messageTimer)
    messageTimer = undefined

    message.value = ''
    errorMessage.value = ''
  }

  function showError(error: unknown, duration = 0): void {
    clearTimeout(messageTimer)
    messageTimer = undefined

    const text = getErrorMessage(error)

    toast.error(text, undefined, { duration })
    errorMessage.value = text
    message.value = ''
  }

  function showSuccess(text: string): void {
    clearTimeout(messageTimer)

    message.value = text
    errorMessage.value = ''
    toast.success(text)
    messageTimer = setTimeout(() => {
      message.value = ''
      messageTimer = undefined
    }, 5000)
  }

  onBeforeUnmount(() => {
    clearTimeout(messageTimer)
    messageTimer = undefined
  })

  return {
    message,
    errorMessage,
    clearMessages,
    showError,
    showSuccess,
  }
}
