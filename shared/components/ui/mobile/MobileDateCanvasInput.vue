<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Check, ChevronDown, AlertCircle } from '@lucide/vue'
import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'

const props = withDefaults(
  defineProps<{
    modelValue: string
    label?: string
    title?: string
    placeholder?: string
    min?: string
    max?: string
    disabled?: boolean
    error?: string | null
    position?: 'end' | 'start' | 'top' | 'bottom'
    /** Ukuran panel offcanvas. Default: 'auto' untuk top/bottom, '24rem' untuk start/end */
    size?: string | number
    required?: boolean
  }>(),
  {
    title: 'Pilih Tanggal',
    position: 'bottom',
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

// ==================================================
// State
// ==================================================
const isOpen = ref(false)
const isMonthDropdownOpen = ref(false)
const isYearDropdownOpen = ref(false)
const monthYearRef = ref<HTMLElement | null>(null)

function parseLocalISO(iso: string): Date {
  if (!iso) return new Date()
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function toLocalISO(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// ✅ Jepit tanggal ke rentang min/max agar picker kosong tidak terbuka di bulan yang semuanya disabled
function clampISO(iso: string): string {
  if (props.min && iso < props.min) return props.min
  if (props.max && iso > props.max) return props.max
  return iso
}

const tempDate = ref(clampISO(props.modelValue || toLocalISO(new Date())))
const activeDateObj = ref(parseLocalISO(tempDate.value))

function syncFromModel() {
  tempDate.value = clampISO(props.modelValue || toLocalISO(new Date()))
  activeDateObj.value = parseLocalISO(tempDate.value)
  isMonthDropdownOpen.value = false
  isYearDropdownOpen.value = false
}

watch(() => props.modelValue, syncFromModel)

// Reset pilihan sementara setiap panel dibuka (min/max bisa berubah sejak terakhir dibuka)
watch(isOpen, (open) => {
  if (open) syncFromModel()
})

const toggleMonthDropdown = () => {
  isMonthDropdownOpen.value = !isMonthDropdownOpen.value
  isYearDropdownOpen.value = false
}

const toggleYearDropdown = () => {
  isYearDropdownOpen.value = !isYearDropdownOpen.value
  isMonthDropdownOpen.value = false
}

// ==================================================
// Ukuran offcanvas
// ==================================================
const isVertical = computed(() => props.position === 'top' || props.position === 'bottom')
const resolvedSize = computed(() => props.size ?? (isVertical.value ? 'auto' : '24rem'))
const resolvedPanelClass = computed(() => (isVertical.value ? 'sm:max-w-lg sm:mx-auto' : ''))

// ==================================================
// Display Format
// ==================================================
// Format pendek untuk tombol pemicu (muat di setengah lebar layar HP)
const formattedDisplay = computed(() => {
  if (!props.modelValue) return props.placeholder || 'Pilih Tanggal'
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parseLocalISO(props.modelValue))
})

const formattedTempDate = computed(() => {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parseLocalISO(tempDate.value))
})

// ==================================================
// Data Kalender
// ==================================================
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
const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

const yearsList = computed(() => {
  const base = new Date().getFullYear()
  const start = props.min ? Number(props.min.slice(0, 4)) : base - 7
  const end = props.max ? Number(props.max.slice(0, 4)) : base + 7
  const lo = Math.min(start, end)
  const hi = Math.max(start, end)
  return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
})

const isDateDisabled = (iso: string) => {
  if (props.min && iso < props.min) return true
  if (props.max && iso > props.max) return true
  return false
}

const todayISO = computed(() => toLocalISO(new Date()))

const calendarCells = computed(() => {
  const year = activeDateObj.value.getFullYear()
  const month = activeDateObj.value.getMonth()

  const firstDayOfMonth = new Date(year, month, 1)
  const lastDayOfMonth = new Date(year, month + 1, 0)

  const startDayOfWeek = firstDayOfMonth.getDay()
  const totalDaysInMonth = lastDayOfMonth.getDate()

  const cells: { date: string; dayNumber: number; isCurrentMonth: boolean; isDisabled: boolean }[] = []

  const prevMonthLastDay = new Date(year, month, 0).getDate()
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    const d = new Date(year, month - 1, prevMonthLastDay - i)
    const iso = toLocalISO(d)
    cells.push({ date: iso, dayNumber: d.getDate(), isCurrentMonth: false, isDisabled: isDateDisabled(iso) })
  }

  for (let day = 1; day <= totalDaysInMonth; day++) {
    const iso = toLocalISO(new Date(year, month, day))
    cells.push({ date: iso, dayNumber: day, isCurrentMonth: true, isDisabled: isDateDisabled(iso) })
  }

  const remaining = 7 - (cells.length % 7)
  if (remaining < 7) {
    for (let day = 1; day <= remaining; day++) {
      const iso = toLocalISO(new Date(year, month + 1, day))
      cells.push({ date: iso, dayNumber: day, isCurrentMonth: false, isDisabled: isDateDisabled(iso) })
    }
  }

  return cells
})

// ==================================================
// Actions & Handlers
// ==================================================
const prevMonth = () => {
  activeDateObj.value = new Date(activeDateObj.value.getFullYear(), activeDateObj.value.getMonth() - 1, 1)
}

const nextMonth = () => {
  activeDateObj.value = new Date(activeDateObj.value.getFullYear(), activeDateObj.value.getMonth() + 1, 1)
}

const setMonth = (mIndex: number) => {
  activeDateObj.value = new Date(activeDateObj.value.getFullYear(), mIndex, 1)
  isMonthDropdownOpen.value = false
}

const setYear = (yNum: number) => {
  activeDateObj.value = new Date(yNum, activeDateObj.value.getMonth(), 1)
  isYearDropdownOpen.value = false
}

const selectGridDate = (iso: string) => {
  if (isDateDisabled(iso)) return
  tempDate.value = iso
  activeDateObj.value = parseLocalISO(iso)
}

const setToday = () => {
  if (isDateDisabled(todayISO.value)) return
  tempDate.value = todayISO.value
  activeDateObj.value = new Date()
}

const confirmDate = () => {
  if (isDateDisabled(tempDate.value)) return
  emit('update:modelValue', tempDate.value)
  isOpen.value = false
}

// Capture phase: panel offcanvas memakai @click.stop, jadi listener biasa tidak menerima klik dari dalam panel
const handleClickOutside = (event: MouseEvent) => {
  if (monthYearRef.value && !monthYearRef.value.contains(event.target as Node)) {
    isMonthDropdownOpen.value = false
    isYearDropdownOpen.value = false
  }
}

// ESC menutup dropdown dulu, baru panel
const handleEsc = (e: KeyboardEvent) => {
  if (isMonthDropdownOpen.value || isYearDropdownOpen.value) {
    e.stopPropagation()
    isMonthDropdownOpen.value = false
    isYearDropdownOpen.value = false
  }
}

onMounted(() => document.addEventListener('click', handleClickOutside, true))
onUnmounted(() => document.removeEventListener('click', handleClickOutside, true))
</script>

<template>
  <!-- min-w-0: agar bisa menyusut di dalam grid/flex parent dan truncate bekerja -->
  <div class="w-full min-w-0 space-y-1.5">
    <label v-if="label" class="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
      {{ label }}
      <span v-if="required" class="text-rose-500">*</span>
    </label>

    <!-- Tombol Input Pemicu -->
    <button
      type="button"
      @click="isOpen = true"
      :disabled="disabled"
      class="w-full flex items-center justify-between gap-2 rounded-xl border bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 hover:border-primary-500 transition-all cursor-pointer shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
      :class="error ? 'border-rose-400 dark:border-rose-500' : 'border-slate-300 dark:border-slate-700'"
    >
      <div class="flex items-center gap-2.5 min-w-0">
        <CalendarIcon class="w-4 h-4 shrink-0" :class="error ? 'text-rose-500' : 'text-slate-400 group-focus-within:text-primary-500'" />
        <span class="truncate" :class="{ 'text-slate-400 dark:text-slate-500': !modelValue }">{{ formattedDisplay }}</span>
      </div>
      <span
        class="hidden sm:inline-block shrink-0 text-[10px] font-semibold px-2.5 py-1 rounded-lg"
        :class="
          error
            ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/50'
            : 'text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-950/60'
        "
      >
        Pilih Tanggal
      </span>
    </button>

    <p v-if="error" class="mt-1.5 flex items-start gap-1 text-xs font-medium text-rose-600">
      <AlertCircle class="w-3.5 h-3.5 shrink-0 mt-px" />
      <span>{{ error }}</span>
    </p>

    <!-- Offcanvas: header & footer fixed, hanya body yang scroll -->
    <BaseOffcanvas
      v-model="isOpen"
      :title="title"
      :position="position"
      :size="resolvedSize"
      :panel-class="resolvedPanelClass"
      teleport-to="body"
      :z-index="1000"
      scroll="body"
    >
      <div class="space-y-5" @keydown.esc="handleEsc">
        <!-- Info Tanggal Terpilih -->
        <div
          class="rounded-2xl bg-primary-50 dark:bg-primary-950/40 border border-primary-200 dark:border-primary-800/60 p-4 text-center space-y-1"
        >
          <div class="text-[11px] font-semibold uppercase tracking-wider text-primary-600 dark:text-primary-400">Tanggal Terpilih</div>
          <div class="text-base font-bold text-slate-900 dark:text-white">
            {{ formattedTempDate }}
          </div>
        </div>

        <!-- Dropdown Bulan & Tahun -->
        <div ref="monthYearRef" class="grid grid-cols-2 gap-3 relative z-20">
          <!-- Bulan -->
          <div class="relative">
            <button
              type="button"
              @click="toggleMonthDropdown"
              :aria-expanded="isMonthDropdownOpen"
              class="w-full flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-primary-500 hover:bg-white dark:hover:bg-slate-800 transition-all cursor-pointer shadow-sm group"
              :class="{ 'border-primary-500 ring-2 ring-primary-500/20 bg-white dark:bg-slate-800': isMonthDropdownOpen }"
            >
              {{ monthNames[activeDateObj.getMonth()] }}
              <ChevronDown
                class="w-4 h-4 text-slate-400 group-hover:text-primary-500 transition-transform duration-300"
                :class="{ 'rotate-180 text-primary-500': isMonthDropdownOpen }"
              />
            </button>
            <Transition
              enter-active-class="transition duration-200 ease-out"
              enter-from-class="transform scale-95 opacity-0 -translate-y-2"
              enter-to-class="transform scale-100 opacity-100 translate-y-0"
              leave-active-class="transition duration-150 ease-in"
              leave-from-class="transform scale-100 opacity-100 translate-y-0"
              leave-to-class="transform scale-95 opacity-0 -translate-y-2"
            >
              <div
                v-if="isMonthDropdownOpen"
                class="absolute top-full left-0 mt-2 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl shadow-slate-900/10 z-30 p-2"
              >
                <div class="grid grid-cols-3 gap-1.5">
                  <button
                    v-for="(mName, idx) in monthNames"
                    :key="mName"
                    type="button"
                    @click="setMonth(idx)"
                    class="py-2.5 text-[11px] font-semibold rounded-lg transition-all cursor-pointer text-center"
                    :class="
                      activeDateObj.getMonth() === idx
                        ? 'bg-primary-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    "
                  >
                    {{ mName.substring(0, 3) }}
                  </button>
                </div>
              </div>
            </Transition>
          </div>

          <!-- Tahun -->
          <div class="relative">
            <button
              type="button"
              @click="toggleYearDropdown"
              :aria-expanded="isYearDropdownOpen"
              class="w-full flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-primary-500 hover:bg-white dark:hover:bg-slate-800 transition-all cursor-pointer shadow-sm group"
              :class="{ 'border-primary-500 ring-2 ring-primary-500/20 bg-white dark:bg-slate-800': isYearDropdownOpen }"
            >
              {{ activeDateObj.getFullYear() }}
              <ChevronDown
                class="w-4 h-4 text-slate-400 group-hover:text-primary-500 transition-transform duration-300"
                :class="{ 'rotate-180 text-primary-500': isYearDropdownOpen }"
              />
            </button>
            <Transition
              enter-active-class="transition duration-200 ease-out"
              enter-from-class="transform scale-95 opacity-0 -translate-y-2"
              enter-to-class="transform scale-100 opacity-100 translate-y-0"
              leave-active-class="transition duration-150 ease-in"
              leave-from-class="transform scale-100 opacity-100 translate-y-0"
              leave-to-class="transform scale-95 opacity-0 -translate-y-2"
            >
              <div
                v-if="isYearDropdownOpen"
                class="absolute top-full left-0 mt-2 w-full max-h-56 overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl shadow-slate-900/10 z-30 p-1.5 scrollbar-thin"
              >
                <button
                  v-for="yr in yearsList"
                  :key="yr"
                  type="button"
                  @click="setYear(yr)"
                  class="w-full text-left px-3.5 py-2.5 my-0.5 text-xs font-semibold rounded-xl transition-all cursor-pointer flex items-center justify-between"
                  :class="
                    activeDateObj.getFullYear() === yr
                      ? 'bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  "
                >
                  {{ yr }}
                  <Check v-if="activeDateObj.getFullYear() === yr" class="w-3.5 h-3.5" />
                </button>
              </div>
            </Transition>
          </div>
        </div>

        <!-- Grid Kalender -->
        <div
          class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-2xs relative z-10"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-slate-800 dark:text-slate-200">
              {{ monthNames[activeDateObj.getMonth()] }} {{ activeDateObj.getFullYear() }}
            </span>
            <div class="flex items-center gap-1">
              <button
                type="button"
                aria-label="Bulan sebelumnya"
                @click="prevMonth"
                class="h-7 w-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft class="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Bulan berikutnya"
                @click="nextMonth"
                class="h-7 w-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <div class="grid grid-cols-7 mb-1.5">
              <div v-for="d in dayNames" :key="d" class="text-center text-[10px] font-bold uppercase text-slate-400">{{ d }}</div>
            </div>
            <div class="grid grid-cols-7 gap-1">
              <button
                v-for="cell in calendarCells"
                :key="cell.date"
                type="button"
                :disabled="cell.isDisabled"
                :aria-pressed="tempDate === cell.date"
                @click="selectGridDate(cell.date)"
                class="h-10 rounded-xl text-xs font-semibold flex items-center justify-center transition-all"
                :class="[
                  cell.isDisabled ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer',
                  tempDate === cell.date
                    ? 'bg-primary-600 text-white shadow-md shadow-primary-600/30 font-bold'
                    : cell.isCurrentMonth
                      ? 'bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      : 'text-slate-300 dark:text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800/50',
                ]"
              >
                {{ cell.dayNumber }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Tombol aksi: fixed di bawah, tidak ikut scroll -->
      <template #footer>
        <div class="flex items-center gap-2">
          <button
            type="button"
            @click="setToday"
            :disabled="isDateDisabled(todayISO)"
            class="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Hari Ini
          </button>
          <button
            type="button"
            @click="confirmDate"
            :disabled="isDateDisabled(tempDate)"
            class="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary-600 py-2.5 text-xs font-semibold text-white shadow-md shadow-primary-600/25 hover:bg-primary-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Check class="w-4 h-4" />
            <span>Terapkan Tanggal</span>
          </button>
        </div>
      </template>
    </BaseOffcanvas>
  </div>
</template>
