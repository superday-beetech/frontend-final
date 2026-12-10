import { computed, ref, watch, type Ref } from 'vue'

export interface UseCalendarOptions {
  /** ISO 'YYYY-MM-DD' — batas bawah (inklusif) */
  min?: Ref<string | null | undefined> | string | null
  /** ISO 'YYYY-MM-DD' — batas atas (inklusif) */
  max?: Ref<string | null | undefined> | string | null
  /** locale untuk format tampilan */
  locale?: string
}

/** format Date -> 'YYYY-MM-DD' pakai waktu LOKAL (hindari bug toISOString) */
export function toLocalISO(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** parse 'YYYY-MM-DD' -> Date lokal (tanpa shift timezone) */
export function parseLocalISO(iso: string): Date | null {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d)
}

export function useCalendar(modelValue: Ref<string | undefined>, options: UseCalendarOptions = {}) {
  const { locale = 'id-ID' } = options

  const unwrap = <T>(v: Ref<T> | T): T => (typeof v === 'object' && v !== null && 'value' in (v as any) ? (v as Ref<T>).value : (v as T))

  const minISO = computed(() => unwrap(options.min ?? null))
  const maxISO = computed(() => unwrap(options.max ?? null))

  // --- state ---
  const isOpen = ref(false)
  const currentDate = ref<Date>(parseLocalISO(modelValue.value || '') ?? new Date())
  const selectedDate = ref<string | undefined>(modelValue.value)

  // sinkron dari parent
  watch(modelValue, (val) => {
    selectedDate.value = val
    if (val) {
      const d = parseLocalISO(val)
      if (d) currentDate.value = d
    }
  })

  // --- helpers ---
  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
  const monthNames = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ]

  const isDisabled = (iso: string): boolean => {
    if (minISO.value && iso < minISO.value) return true
    if (maxISO.value && iso > maxISO.value) return true
    return false
  }

  const isSameDay = (a: string, b: string) => a === b
  const todayISO = () => toLocalISO(new Date())

  // --- display ---
  const formattedDisplay = computed(() => {
    if (!selectedDate.value) return ''
    const d = parseLocalISO(selectedDate.value)
    if (!d) return selectedDate.value
    return new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d)
  })

  const currentMonthLabel = computed(() => `${monthNames[currentDate.value.getMonth()]} ${currentDate.value.getFullYear()}`)

  // --- grid ---
  const calendarCells = computed(() => {
    const year = currentDate.value.getFullYear()
    const month = currentDate.value.getMonth()
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const startDayOfWeek = firstDay.getDay()
    const totalDays = lastDay.getDate()

    type Cell = {
      date: string
      dayNumber: number
      isCurrentMonth: boolean
      isToday: boolean
      isSelected: boolean
      isDisabled: boolean
    }
    const cells: Cell[] = []
    const push = (d: Date, isCurrentMonth: boolean) => {
      const iso = toLocalISO(d)
      cells.push({
        date: iso,
        dayNumber: d.getDate(),
        isCurrentMonth,
        isToday: iso === todayISO(),
        isSelected: iso === selectedDate.value,
        isDisabled: isDisabled(iso),
      })
    }

    // padding bulan sebelumnya
    const prevMonthLastDay = new Date(year, month, 0).getDate()
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      push(new Date(year, month - 1, prevMonthLastDay - i), false)
    }
    // bulan aktif
    for (let day = 1; day <= totalDays; day++) {
      push(new Date(year, month, day), true)
    }
    // padding bulan berikutnya
    const remaining = 7 - (cells.length % 7)
    if (remaining < 7) {
      for (let day = 1; day <= remaining; day++) {
        push(new Date(year, month + 1, day), false)
      }
    }
    return cells
  })

  // --- navigasi ---
  const prevMonth = () => {
    currentDate.value = new Date(currentDate.value.getFullYear(), currentDate.value.getMonth() - 1, 1)
  }
  const nextMonth = () => {
    currentDate.value = new Date(currentDate.value.getFullYear(), currentDate.value.getMonth() + 1, 1)
  }
  const goToToday = () => {
    currentDate.value = new Date()
  }

  // --- selection ---
  const selectDate = (iso: string) => {
    if (isDisabled(iso)) return
    selectedDate.value = iso
    isOpen.value = false
  }

  const setQuickDate = (type: 'today' | 'tomorrow' | 'yesterday') => {
    const d = new Date()
    if (type === 'tomorrow') d.setDate(d.getDate() + 1)
    if (type === 'yesterday') d.setDate(d.getDate() - 1)
    const iso = toLocalISO(d)
    if (isDisabled(iso)) return
    selectDate(iso)
  }

  // --- open/close ---
  const open = () => (isOpen.value = true)
  const close = () => (isOpen.value = false)
  const toggle = () => (isOpen.value = !isOpen.value)

  return {
    // state
    isOpen,
    currentDate,
    selectedDate,
    // display
    formattedDisplay,
    currentMonthLabel,
    dayNames,
    monthNames,
    // grid
    calendarCells,
    // nav
    prevMonth,
    nextMonth,
    goToToday,
    // actions
    selectDate,
    setQuickDate,
    open,
    close,
    toggle,
    // utils
    isDisabled,
    isSameDay,
    todayISO,
    toLocalISO,
    parseLocalISO,
  }
}
