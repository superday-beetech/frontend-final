import { computed, ref } from 'vue'

export interface UseDatePickerOptions {
  /** format tampilan, default 'id-ID' */
  locale?: string
  /** format output v-model: 'iso' (yyyy-mm-dd) | 'date' (Date object) */
  modelFormat?: 'iso' | 'date'
  /** min date (ISO string atau Date) */
  min?: string | Date | null
  /** max date (ISO string atau Date) */
  max?: string | Date | null
  /** placeholder saat kosong */
  placeholder?: string
}

export function useDatePicker(options: UseDatePickerOptions = {}) {
  const { locale = 'id-ID', modelFormat = 'iso', min = null, max = null, placeholder = 'Pilih tanggal…' } = options

  const isOpen = ref(false)

  /** normalisasi apapun jadi Date | null */
  const toDate = (val: string | Date | null | undefined): Date | null => {
    if (!val) return null
    if (val instanceof Date) return isNaN(val.getTime()) ? null : val
    // handle 'yyyy-mm-dd' agar tidak kena timezone shift
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      const [y, m, d] = val.split('-').map(Number)
      return new Date(y, m - 1, d)
    }
    const dt = new Date(val)
    return isNaN(dt.getTime()) ? null : dt
  }

  /** konversi Date -> output sesuai modelFormat */
  const toModel = (date: Date | null): string | Date | null => {
    if (!date) return null
    if (modelFormat === 'date') return date
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const d = String(date.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }

  /** format untuk display */
  const formatDisplay = (val: string | Date | null | undefined): string => {
    const date = toDate(val)
    if (!date) return ''
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date)
  }

  const minDate = computed(() => toDate(min))
  const maxDate = computed(() => toDate(max))

  /** cek apakah tanggal disabled */
  const isDisabledDate = (date: Date): boolean => {
    if (minDate.value && date < startOfDay(minDate.value)) return true
    if (maxDate.value && date > endOfDay(maxDate.value)) return true
    return false
  }

  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59)

  const open = () => (isOpen.value = true)
  const close = () => (isOpen.value = false)
  const toggle = () => (isOpen.value = !isOpen.value)

  /** helper: hari ini */
  const today = () => startOfDay(new Date())

  return {
    isOpen,
    open,
    close,
    toggle,
    toDate,
    toModel,
    formatDisplay,
    isDisabledDate,
    minDate,
    maxDate,
    placeholder,
    today,
  }
}
