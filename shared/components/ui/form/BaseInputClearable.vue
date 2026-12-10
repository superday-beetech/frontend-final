<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { X } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    modelValue: string | number | null
    type?: 'number' | 'text'
    min?: number
    max?: number
    placeholder?: string
    size?: 'sm' | 'md'
    disabled?: boolean
    prefix?: string
    allowDecimal?: boolean
    maxDecimals?: number
    /** Pemisah desimal: 'dot' (1.500.000.5) atau 'comma' (1.500.000,5) */
    decimalSeparator?: 'dot' | 'comma'
    /** Pemisah ribuan: 'dot' atau 'comma' */
    thousandSeparator?: 'dot' | 'comma'
  }>(),
  {
    min: 0,
    size: 'md',
    placeholder: '0',
    disabled: false,
    prefix: '',
    allowDecimal: false,
    maxDecimals: 2,
    decimalSeparator: 'comma',
    thousandSeparator: 'dot',
  }
)

const emit = defineEmits<{ 'update:modelValue': [value: number | string | null] }>()

const isFocused = ref(false)
const localValue = ref('')

const decSep = computed(() => (props.decimalSeparator === 'dot' ? '.' : ','))
const thouSep = computed(() => (props.thousandSeparator === 'dot' ? '.' : ','))

/** Konversi nilai masuk ke number | null secara aman. */
function toNullableNumber(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined || val === '') return null
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null
  }

  const normalized = props.allowDecimal ? parseRaw(val) : val.replace(/\D/g, '')

  if (!normalized) return null
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

/** Format angka → tampilan dengan pemisah ribuan & desimal. */
function formatDisplay(val: number | null): string {
  if (val === null || val === undefined || !Number.isFinite(val) || val === 0) return ''

  const maxFrac = props.allowDecimal ? props.maxDecimals : 0
  const [intPart, fracPart] = val.toFixed(maxFrac).split('.')

  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thouSep.value)

  if (!props.allowDecimal) return formattedInt

  const trimmedFrac = (fracPart ?? '').replace(/0+$/, '')
  return trimmedFrac ? `${formattedInt}${decSep.value}${trimmedFrac}` : formattedInt
}

/** Ambil digit mentah dari string. */
function parseRaw(val: string): string {
  if (!val.trim()) return ''

  if (!props.allowDecimal) {
    return val.replace(/\D/g, '')
  }

  let cleaned = val.replace(/[^\d.,]/g, '')
  cleaned = cleaned.replace(/,/g, '.')

  const lastDot = cleaned.lastIndexOf('.')
  if (lastDot === -1) {
    return cleaned.replace(/\./g, '')
  }

  const intPart = cleaned.slice(0, lastDot).replace(/\./g, '')
  const fracPart = cleaned
    .slice(lastDot + 1)
    .replace(/\./g, '')
    .slice(0, props.maxDecimals)
  return fracPart ? `${intPart}.${fracPart}` : intPart
}

/** Terapkan min/max. */
function clampValue(num: number | null): number | null {
  if (num === null || !Number.isFinite(num)) return null
  let result = num
  if (props.min !== undefined && result < props.min) result = props.min
  if (props.max !== undefined && result > props.max) result = props.max
  return result
}

// Sinkronisasi modelValue → localValue
watch(
  () => props.modelValue,
  (newVal) => {
    if (props.type === 'text') {
      localValue.value = newVal == null ? '' : String(newVal)
      return
    }

    const numericVal = toNullableNumber(newVal)

    if (!isFocused.value) {
      localValue.value = formatDisplay(numericVal)
    } else {
      const raw = parseRaw(localValue.value)
      const currentNum = raw ? Number(raw) : null
      if (currentNum !== numericVal) {
        localValue.value = numericVal === null || numericVal === 0 ? '' : formatDisplay(numericVal)
      }
    }
  },
  { immediate: true }
)

// Blokir karakter selain angka & pemisah desimal
function onKeypress(event: KeyboardEvent) {
  if (props.type === 'text') return

  const char = event.key
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (char.length > 1) return

  if (props.allowDecimal) {
    if (!/[\d.,]/.test(char)) event.preventDefault()
  } else {
    if (!/\d/.test(char)) event.preventDefault()
  }
}

// Bersihkan paste
function onPaste(event: ClipboardEvent) {
  event.preventDefault()
  if (props.type === 'text') return
  const pasted = event.clipboardData?.getData('text') || ''
  const raw = parseRaw(pasted)
  if (!raw) return

  const num = clampValue(Number(raw))
  emit('update:modelValue', num)
  localValue.value = formatDisplay(num)

  nextTick(() => {
    const el = event.target as HTMLInputElement
    const len = el.value.length
    el.setSelectionRange(len, len)
  })
}

async function onInput(event: Event) {
  const el = event.target as HTMLInputElement

  if (props.type === 'text') {
    localValue.value = el.value
    emit('update:modelValue', el.value === '' ? null : el.value)
    return
  }

  const raw = parseRaw(el.value)
  const num = clampValue(raw ? Number(raw) : null)

  emit('update:modelValue', raw === '' ? null : num)

  const typingDecimal = props.allowDecimal && el.value.endsWith(decSep.value)

  const formatted = formatDisplay(num)
  localValue.value = typingDecimal ? formatted + decSep.value : formatted

  await nextTick()
  el.value = localValue.value
  const len = el.value.length
  el.setSelectionRange(len, len)
}

function onFocus() {
  isFocused.value = true
  if (props.type === 'text') return
  const numericVal = toNullableNumber(props.modelValue)

  if (numericVal === null || numericVal === 0) {
    localValue.value = ''
  } else if (props.allowDecimal) {
    const [intPart, fracPart] = String(numericVal).split('.')
    const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thouSep.value)
    localValue.value = fracPart ? `${formattedInt}${decSep.value}${fracPart}` : formattedInt
  } else {
    localValue.value = String(numericVal)
  }
}

function onBlur() {
  isFocused.value = false
  if (props.type === 'text') return
  localValue.value = formatDisplay(toNullableNumber(props.modelValue))
}

/** Clear: emit null + kosongkan tampilan. */
function onClear() {
  emit('update:modelValue', null)
  localValue.value = ''
}
</script>

<template>
  <div
    class="flex w-full items-stretch overflow-hidden rounded-lg border border-slate-300 bg-white transition focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900"
    :class="[disabled ? 'opacity-50' : '', size === 'sm' ? 'h-8 text-xs' : 'h-10 text-sm']"
  >
    <!-- Prefix (Rp) -->
    <span
      v-if="prefix"
      class="inline-flex shrink-0 items-center border-r border-slate-200 bg-slate-50 px-2 font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
    >
      {{ prefix }}
    </span>

    <!-- Input -->
    <input
      :value="localValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :inputmode="type === 'text' ? 'text' : allowDecimal ? 'decimal' : 'numeric'"
      class="w-full min-w-0 flex-1 border-0 bg-transparent px-2 font-medium text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400 dark:text-slate-100"
      :class="type === 'text' ? 'text-left' : 'text-right'"
      @keypress="onKeypress"
      @paste="onPaste"
      @input="onInput"
      @focus="onFocus"
      @blur="onBlur"
    />

    <!-- Tombol Clear (X) — hanya muncul jika ada nilai -->
    <button
      v-if="modelValue !== null && modelValue !== undefined && !disabled"
      type="button"
      aria-label="Hapus nilai"
      class="flex shrink-0 items-center justify-center px-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
      @click="onClear"
    >
      <X class="h-3.5 w-3.5" />
    </button>
  </div>
</template>
