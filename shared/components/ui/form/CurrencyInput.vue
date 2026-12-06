<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: number
    min?: number
    placeholder?: string
    size?: 'sm' | 'md'
    disabled?: boolean
    prefix?: string
    allowDecimal?: boolean
    maxDecimals?: number
  }>(),
  {
    min: 0,
    size: 'md',
    placeholder: '0',
    disabled: false,
    prefix: '',
    allowDecimal: false,
    maxDecimals: 2,
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: number]
}>()

const isFocused = ref(false)
const localValue = ref('')

const formatter = computed(
  () =>
    new Intl.NumberFormat('id-ID', {
      maximumFractionDigits: props.allowDecimal ? props.maxDecimals : 0,
    })
)

/** Format number → tampilan (dengan pemisah ribuan). */
function formatDisplay(value: number): string {
  if (!Number.isFinite(value) || value === 0) return ''
  return formatter.value.format(value)
}

/** Bersihkan input user → string angka mentah (desimal pakai titik). */
function normalizeRaw(value: string): string {
  let raw = value.replace(/[^\d,.-]/g, '').replace(/-/g, '')

  if (!props.allowDecimal) {
    return raw.replace(/[,.]/g, '')
  }

  const separatorIndex = raw.search(/[,.]/)
  if (separatorIndex < 0) return raw

  const integerPart = raw.slice(0, separatorIndex).replace(/[,.]/g, '')
  const decimalPart = raw
    .slice(separatorIndex + 1)
    .replace(/[,.]/g, '')
    .slice(0, Math.max(0, props.maxDecimals))

  return `${integerPart}.${decimalPart}`
}

function parseValue(raw: string): number {
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) return props.min
  return Math.max(props.min, parsed)
}

/** Format string angka mentah → tampilan berformat ribuan (tanpa menghilangkan trailing separator). */
function formatRaw(raw: string): string {
  if (!raw) return ''

  if (!props.allowDecimal) {
    // Hanya digit → format ribuan
    const num = Number(raw)
    return Number.isFinite(num) ? formatter.value.format(num) : ''
  }

  // Desimal: pisahkan integer & decimal
  const [intPart, decPart] = raw.split('.')
  const intNum = Number(intPart || '0')
  const formattedInt = Number.isFinite(intNum) ? formatter.value.format(intNum) : '0'

  if (decPart === undefined) return formattedInt
  return `${formattedInt},${decPart}`
}

watch(
  () => props.modelValue,
  (value) => {
    if (!isFocused.value) {
      localValue.value = formatDisplay(value)
    }
  },
  { immediate: true }
)

async function onInput(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const raw = normalizeRaw(input.value)

  // Tampilkan versi berformat saat mengetik
  const typingDecimal = (props.allowDecimal && input.value.endsWith(',')) || input.value.endsWith('.')
  localValue.value = typingDecimal ? formatRaw(raw) + ',' : formatRaw(raw)

  const value = raw === '' || raw === '.' ? 0 : parseValue(raw)
  emit('update:modelValue', value)

  // Kursor ke akhir setelah format
  await nextTick()
  input.value = localValue.value
  const len = input.value.length
  input.setSelectionRange(len, len)
}

function onFocus(): void {
  isFocused.value = true
  localValue.value = props.modelValue ? String(props.modelValue) : ''
}

function onBlur(): void {
  isFocused.value = false
  localValue.value = formatDisplay(props.modelValue)
}
</script>

<template>
  <div
    class="flex w-full items-stretch overflow-hidden rounded-lg border border-slate-300 bg-white transition focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900"
    :class="[disabled ? 'opacity-50' : '', size === 'sm' ? 'h-8 text-xs' : 'h-10 text-sm']"
  >
    <span
      v-if="prefix"
      class="inline-flex shrink-0 items-center border-r border-slate-200 bg-slate-50 px-2 font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
    >
      {{ prefix }}
    </span>

    <input
      :value="localValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :inputmode="allowDecimal ? 'decimal' : 'numeric'"
      class="w-full min-w-0 flex-1 border-0 bg-transparent px-2 text-right font-medium text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400 dark:text-slate-100"
      @input="onInput"
      @focus="onFocus"
      @blur="onBlur"
    />
  </div>
</template>
<!-- <script setup lang="ts">
import { nextTick, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: number
    min?: number
    placeholder?: string
    size?: 'sm' | 'md'
    disabled?: boolean
    prefix?: string
  }>(),
  {
    min: 0,
    size: 'md',
    placeholder: '0',
    disabled: false,
    prefix: '',
  }
)

const emit = defineEmits<{ 'update:modelValue': [value: number] }>()

const isFocused = ref(false)
const localValue = ref('')

function formatDisplay(val: number): string {
  return val ? new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(val) : ''
}

function parseRaw(val: string): string {
  return val.replace(/\D/g, '')
}

watch(
  () => props.modelValue,
  (newVal) => {
    if (!isFocused.value) {
      localValue.value = formatDisplay(newVal)
    } else {
      if (parseRaw(localValue.value) !== String(newVal || '')) {
        localValue.value = newVal ? String(newVal) : ''
      }
    }
  },
  { immediate: true }
)

// BLOKIR INPUT SELAIN ANGKA
function onKeypress(event: KeyboardEvent) {
  const charCode = event.which ? event.which : event.keyCode
  // Hanya izinkan angka (0-9) dan tombol kontrol (Backspace, Delete, Arrow, Tab, dll)
  if (
    charCode > 31 &&
    (charCode < 48 || charCode > 57) &&
    charCode !== 46 // Titik desimal (opsional, jika ingin)
  ) {
    event.preventDefault()
  }
}

// Bersihkan paste (hanya angka)
function onPaste(event: ClipboardEvent) {
  event.preventDefault()
  const pasted = event.clipboardData?.getData('text') || ''
  const digits = parseRaw(pasted)
  if (digits) {
    const numValue = Math.max(props.min, Number(digits))
    emit('update:modelValue', numValue)
    localValue.value = formatDisplay(numValue)
  }
}

async function onInput(event: Event) {
  const el = event.target as HTMLInputElement
  const rawDigits = parseRaw(el.value)
  const formatted = rawDigits ? new Intl.NumberFormat('id-ID').format(Number(rawDigits)) : ''
  localValue.value = formatted

  await nextTick()
  const len = el.value.length
  el.setSelectionRange(len, len)

  const numValue = Math.max(props.min, rawDigits ? Number(rawDigits) : 0)
  emit('update:modelValue', numValue)
}

function onFocus() {
  isFocused.value = true
  localValue.value = props.modelValue ? String(props.modelValue) : ''
}

function onBlur() {
  isFocused.value = false
  localValue.value = formatDisplay(props.modelValue)
}
</script>

<template>
  <div
    class="flex w-full items-stretch overflow-hidden rounded-lg border border-slate-300 bg-white transition focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900"
    :class="[disabled ? 'opacity-50' : '', size === 'sm' ? 'h-8 text-xs' : 'h-10 text-sm']"
  >
    <span
      v-if="prefix"
      class="inline-flex shrink-0 items-center border-r border-slate-200 bg-slate-50 px-2 font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
    >
      {{ prefix }}
    </span>

    <input
      :value="localValue"
      :placeholder="placeholder"
      :disabled="disabled"
      inputmode="numeric"
      class="w-full min-w-0 flex-1 border-0 bg-transparent px-2 text-right font-medium text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400 dark:text-slate-100"
      @keypress="onKeypress"
      @paste="onPaste"
      @input="onInput"
      @focus="onFocus"
      @blur="onBlur"
    />
  </div>
</template>
 -->
