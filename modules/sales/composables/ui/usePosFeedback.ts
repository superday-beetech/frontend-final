import { onBeforeUnmount, ref } from 'vue'
import { getApiErrorMessage, isCancelledError } from '@/core/api/errors'
import { useToast } from '@/shared/composables/useToast'

const toast = useToast()

export function usePosFeedback() {
  const message = ref('')
  const errorMessage = ref('')
  let messageTimer: ReturnType<typeof setTimeout> | undefined

  function clearMessages(): void {
    if (messageTimer !== undefined) clearTimeout(messageTimer)
    messageTimer = undefined
    message.value = ''
    errorMessage.value = ''
  }

  function showError(error: unknown, duration = 0): void {
    if (isCancelledError(error)) return

    if (messageTimer !== undefined) clearTimeout(messageTimer)
    messageTimer = undefined

    const text = getApiErrorMessage(error, 'Terjadi kesalahan.')
    toast.error(text, undefined, { duration })
    errorMessage.value = text
    message.value = ''
  }

  function showSuccess(text: string): void {
    if (messageTimer !== undefined) clearTimeout(messageTimer)

    message.value = text
    errorMessage.value = ''
    toast.success(text)
    messageTimer = setTimeout(() => {
      message.value = ''
      messageTimer = undefined
    }, 5000)
  }

  onBeforeUnmount(clearMessages)

  return { message, errorMessage, clearMessages, showError, showSuccess }
}
