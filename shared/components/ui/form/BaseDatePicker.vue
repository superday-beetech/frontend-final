<script setup lang="ts">
import { computed, useId } from 'vue'

interface Props {
  /** v-model — string ISO 'yyyy-mm-dd' atau Date */
  modelValue?: string | Date | null
  label?: string
  placeholder?: string
  min?: string | Date | null
  max?: string | Date | null
  disabled?: boolean
  modelFormat?: 'iso' | 'date'
  /** tampilkan icon kalender */
  withIcon?: boolean
  /** error state */
  error?: string | null
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  label: '',
  placeholder: 'Pilih tanggal…',
  min: null,
  max: null,
  disabled: false,
  modelFormat: 'iso',
  withIcon: true,
  error: null,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | Date | null): void
  (e: 'change', value: string | Date | null): void
}>()

const uid = useId()

/** value yang dipakai native input (selalu ISO) */
const nativeValue = computed<string>({
  get() {
    if (!props.modelValue) return ''
    if (props.modelValue instanceof Date) {
      const y = props.modelValue.getFullYear()
      const m = String(props.modelValue.getMonth() + 1).padStart(2, '0')
      const d = String(props.modelValue.getDate()).padStart(2, '0')
      return `${y}-${m}-${d}`
    }
    return props.modelValue
  },
  set(val: string) {
    if (!val) {
      emit('update:modelValue', null)
      emit('change', null)
      return
    }
    if (props.modelFormat === 'date') {
      const [y, m, d] = val.split('-').map(Number)
      const dt = new Date(y, m - 1, d)
      emit('update:modelValue', dt)
      emit('change', dt)
    } else {
      emit('update:modelValue', val)
      emit('change', val)
    }
  },
})

const minAttr = computed(() => {
  if (!props.min) return undefined
  if (props.min instanceof Date) {
    return props.min.toISOString().split('T')[0]
  }
  return props.min
})

const maxAttr = computed(() => {
  if (!props.max) return undefined
  if (props.max instanceof Date) {
    return props.max.toISOString().split('T')[0]
  }
  return props.max
})
</script>

<template>
  <div>
    <label v-if="label" :for="`datepicker-${uid}`" class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
      {{ label }}
    </label>

    <div class="relative">
      <input
        :id="`datepicker-${uid}`"
        v-model="nativeValue"
        type="date"
        :min="minAttr"
        :max="maxAttr"
        :disabled="disabled"
        :aria-invalid="!!error"
        class="peer w-full appearance-none rounded-lg border bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-950 dark:text-slate-100 scheme-light dark:scheme-dark [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-datetime-edit]:text-slate-800 dark:[&::-webkit-datetime-edit]:text-slate-100"
        :class="[
          error
            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500'
            : 'border-slate-300 dark:border-slate-700',
          // saat kosong: teks placeholder abu-abu (trik: pakai :invalid + :not(:focus))
          !nativeValue && 'text-transparent',
        ]"
      />

      <!-- Placeholder overlay (native date selalu isi hari ini, jadi kita overlay teks) -->
      <span
        v-if="!nativeValue"
        class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-400 dark:text-slate-500"
      >
        {{ placeholder }}
      </span>

      <!-- Ikon custom -->
      <svg
        v-if="withIcon"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition peer-focus:text-primary-500 peer-disabled:opacity-50"
        aria-hidden="true"
      >
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    </div>

    <p v-if="error" class="mt-1 text-xs text-rose-500">
      {{ error }}
    </p>
  </div>
</template>
