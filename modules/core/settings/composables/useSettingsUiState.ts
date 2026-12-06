import { ref } from 'vue'
import { useToast } from '@/shared/composables/useToast' // 🟢 Import useToast

export function useSettingsUiState() {
  const toast = useToast() // 🟢 Inisialisasi di dalam composable

  const editingName = ref<string | null>(null)
  const editValue = ref('')
  const showCreateForm = ref(false)

  // State fallback jika masih butuh feedback lokal
  const errorMessage = ref('')
  const successMessage = ref('')

  function startEdit(name: string, currentValue: string | null) {
    errorMessage.value = ''
    successMessage.value = ''
    showCreateForm.value = false
    editingName.value = name
    editValue.value = currentValue ?? ''
  }

  function cancelEdit() {
    editingName.value = null
    editValue.value = ''
  }

  // 🟢 Lempar error ke Toast
  function setError(msg: string) {
    successMessage.value = ''
    errorMessage.value = msg

    // Tampilkan Toast Error
    toast.error('Terjadi Kesalahan', msg)
  }

  // 🟢 Lempar success ke Toast
  function setSuccess(msg: string) {
    errorMessage.value = ''
    successMessage.value = msg

    // Tampilkan Toast Success
    toast.success('Berhasil', msg)
  }

  // 🟢 Opsional: Buat helper khusus tanpa mengubah state lama
  function notifyError(title: string, msg: string) {
    toast.error(title, msg)
  }

  function notifySuccess(title: string, msg: string) {
    toast.success(title, msg)
  }

  return {
    editingName,
    editValue,
    showCreateForm,
    errorMessage,
    successMessage,
    startEdit,
    cancelEdit,
    setError,
    setSuccess,
    notifyError,
    notifySuccess,
  }
}
