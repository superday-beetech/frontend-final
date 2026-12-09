<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { useCalendar } from '../../../composables/useMobileCalendar'

const props = withDefaults(
  defineProps<{
    /** ISO 'YYYY-MM-DD' */
    modelValue?: string
    label?: string
    placeholder?: string
    /** ISO 'YYYY-MM-DD' — batas bawah */
    min?: string
    /** ISO 'YYYY-MM-DD' — batas atas */
    max?: string
    /** disabled seluruh input */
    disabled?: boolean
    /** error message */
    error?: string | null
    /** tampilkan tombol "Besok" */
    showQuickTomorrow?: boolean
  }>(),
  {
    modelValue: undefined,
    label: '',
    placeholder: 'Pilih Tanggal',
    min: undefined,
    max: undefined,
    disabled: false,
    error: null,
    showQuickTomorrow: true,
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  change: [value: string]
}>()

const containerRef = ref<HTMLElement | null>(null)

const modelRef = computed(() => props.modelValue)

const {
  isOpen,
  formattedDisplay,
  currentMonthLabel,
  dayNames,
  calendarCells,
  prevMonth,
  nextMonth,
  goToToday,
  selectDate,
  setQuickDate,
  toggle,
  close,
} = useCalendar(modelRef, {
  min: computed(() => props.min),
  max: computed(() => props.max),
})

function onSelect(iso: string) {
  selectDate(iso)
  emit('update:modelValue', iso)
  emit('change', iso)
}

function onQuick(type: 'today' | 'tomorrow') {
  const before = modelRef.value
  setQuickDate(type)
  // setQuickDate mengubah selectedDate internal; emit manual
  const iso = computeQuickISO(type)
  if (iso && iso !== before) {
    emit('update:modelValue', iso)
    emit('change', iso)
  }
}

function computeQuickISO(type: 'today' | 'tomorrow'): string {
  const d = new Date()
  if (type === 'tomorrow') d.setDate(d.getDate() + 1)
  return toLocalISO(d)
}

// import util from composable for quick calc
import { toLocalISO } from '../../../composables/useMobileCalendar'

function handleClickOutside(e: MouseEvent) {
  if (containerRef.value && !containerRef.value.contains(e.target as Node)) {
    close()
  }
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && isOpen.value) close()
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  document.addEventListener('keydown', handleKeydown)
})
onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('keydown', handleKeydown)
})

const displayText = computed(() => formattedDisplay.value || props.placeholder)
</script>

<template>
  <div ref="containerRef" class="relative space-y-1.5">
    <label v-if="label" class="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
      {{ label }}
    </label>

    <!-- Trigger -->
    <button
      type="button"
      :disabled="disabled"
      :aria-expanded="isOpen"
      aria-haspopup="dialog"
      @click="!disabled && toggle()"
      class="w-full flex items-center justify-between rounded-xl border bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-medium transition-all shadow-2xs disabled:cursor-not-allowed disabled:opacity-50"
      :class="[
        error
          ? 'border-rose-400 dark:border-rose-500 hover:border-rose-500'
          : 'border-slate-200 dark:border-slate-700 hover:border-primary-500 dark:hover:border-primary-500',
        isOpen && 'border-primary-500 ring-2 ring-primary-500/20',
      ]"
    >
      <div class="flex items-center gap-2.5 min-w-0">
        <CalendarIcon class="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0" />
        <span class="truncate" :class="modelValue ? 'text-slate-800 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'">
          {{ displayText }}
        </span>
      </div>
      <span
        class="shrink-0 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md"
      >
        {{ isOpen ? 'Tutup' : 'Pilih' }}
      </span>
    </button>

    <p v-if="error" class="text-xs text-rose-500">{{ error }}</p>

    <!-- Dropdown -->
    <transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="transform scale-95 opacity-0 -translate-y-1"
      enter-to-class="transform scale-100 opacity-100 translate-y-0"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="transform scale-100 opacity-100 translate-y-0"
      leave-to-class="transform scale-95 opacity-0 -translate-y-1"
    >
      <div
        v-if="isOpen"
        role="dialog"
        class="absolute left-0 right-0 z-50 mt-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xl space-y-4"
      >
        <!-- Quick -->
        <div class="flex items-center gap-2">
          <button
            type="button"
            @click.stop="onQuick('today')"
            class="flex-1 rounded-xl bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-800 py-1.5 text-[11px] font-semibold text-primary-700 dark:text-primary-300 hover:bg-primary-100 dark:hover:bg-primary-950 cursor-pointer"
          >
            Hari Ini
          </button>
          <button
            v-if="showQuickTomorrow"
            type="button"
            @click.stop="onQuick('tomorrow')"
            class="flex-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            Besok
          </button>
        </div>

        <!-- Nav -->
        <div class="flex items-center justify-between">
          <button
            type="button"
            @click.stop="goToToday"
            class="text-xs font-bold text-slate-900 dark:text-white hover:text-primary-600 dark:hover:text-primary-400 transition cursor-pointer"
            title="Ke bulan ini"
          >
            {{ currentMonthLabel }}
          </button>
          <div class="flex items-center gap-1">
            <button
              type="button"
              @click.stop="prevMonth"
              aria-label="Bulan sebelumnya"
              class="h-7 w-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft class="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              @click.stop="nextMonth"
              aria-label="Bulan berikutnya"
              class="h-7 w-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronRight class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <!-- Grid -->
        <div>
          <div class="grid grid-cols-7 mb-1.5">
            <div v-for="day in dayNames" :key="day" class="text-center text-[10px] font-bold uppercase text-slate-400">
              {{ day }}
            </div>
          </div>
          <div class="grid grid-cols-7 gap-1">
            <button
              v-for="cell in calendarCells"
              :key="cell.date"
              type="button"
              :disabled="cell.isDisabled"
              @click.stop="!cell.isDisabled && onSelect(cell.date)"
              class="h-10 rounded-xl text-xs font-semibold flex items-center justify-center transition-all relative disabled:cursor-not-allowed"
              :class="[
                cell.isSelected
                  ? 'bg-primary-600 text-white shadow-md shadow-primary-600/30'
                  : cell.isDisabled
                    ? 'text-slate-300 dark:text-slate-700 cursor-not-allowed'
                    : cell.isCurrentMonth
                      ? 'bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                      : 'text-slate-300 dark:text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer',
              ]"
            >
              {{ cell.dayNumber }}
              <span v-if="cell.isToday && !cell.isSelected" class="absolute bottom-1 h-1 w-1 rounded-full bg-primary-500" />
            </button>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>
