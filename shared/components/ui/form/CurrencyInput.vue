<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'

/** Maksimal digit bagian bulat. Selaras dengan validasi backend (\d{1,12}). */
const MAX_INTEGER_DIGITS = 12

const props = withDefaults(
  defineProps<{
    modelValue: number
    label?: string
    min?: number
    max?: number
    placeholder?: string
    size?: 'sm' | 'md'
    disabled?: boolean
    prefix?: string
    allowDecimal?: boolean
    maxDecimals?: number
    floating?: boolean
    error?: string | null
    required?: boolean
    id?: string
  }>(),
  {
    min: 0,
    max: 999_999_999_999,
    size: 'md',
    placeholder: '0',
    disabled: false,
    prefix: '',
    allowDecimal: false,
    maxDecimals: 2,
    floating: false,
    error: null,
    required: false,
    id: undefined,
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: number]
}>()

const uid = useId()
const inputId = computed(() => props.id ?? `currency-input-${uid}`)

const isFocused = ref(false)
const localValue = ref('')

// Cek apakah ada nilai untuk keperluan floating label
const hasValue = computed(() => Number(props.modelValue) > 0 || localValue.value !== '')

const formatter = computed(
  () =>
    new Intl.NumberFormat('id-ID', {
      maximumFractionDigits: props.allowDecimal ? props.maxDecimals : 0,
    })
)

/** Angka -> tampilan berformat (titik ribuan, koma desimal). Nol ditampilkan kosong. */
function formatDisplay(value: number): string {
  if (!Number.isFinite(value) || value === 0) return ''
  return formatter.value.format(value)
}

/**
 * Teks input -> string angka mentah dengan titik sebagai pemisah desimal.
 */
function normalizeRaw(value: string): string {
  if (!props.allowDecimal) {
    return value.replace(/\D/g, '').slice(0, MAX_INTEGER_DIGITS)
  }

  const cleaned = value.replace(/[^\d,]/g, '')
  const commaIndex = cleaned.indexOf(',')

  if (commaIndex < 0) return cleaned.slice(0, MAX_INTEGER_DIGITS)

  const integerPart = cleaned.slice(0, commaIndex).slice(0, MAX_INTEGER_DIGITS) || '0'
  const decimalPart = cleaned
    .slice(commaIndex + 1)
    .replace(/,/g, '')
    .slice(0, Math.max(0, props.maxDecimals))

  return `${integerPart}.${decimalPart}`
}

function parseValue(raw: string): number {
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) return props.min
  return Math.min(props.max, Math.max(props.min, parsed))
}

/** String angka mentah -> tampilan berformat saat mengetik. */
function formatRaw(raw: string): string {
  if (!raw) return ''

  if (!props.allowDecimal) {
    const num = Number(raw)
    return Number.isFinite(num) ? formatter.value.format(num) : ''
  }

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
  const isEmpty = raw === '' || raw === '.'

  const value = isEmpty ? 0 : parseValue(raw)
  const wasClamped = !isEmpty && value !== Number(raw)

  localValue.value = wasClamped ? formatDisplay(value) : formatRaw(raw)
  emit('update:modelValue', value)

  // Kursor ke akhir setelah format
  await nextTick()
  input.value = localValue.value
  const len = input.value.length
  input.setSelectionRange(len, len)
}

function onFocus(): void {
  isFocused.value = true
  localValue.value = formatDisplay(props.modelValue)
}

function onBlur(): void {
  isFocused.value = false
  localValue.value = formatDisplay(props.modelValue)
}

// ==================================================
// Dynamic Classes
// ==================================================
const borderClass = computed(() => {
  if (props.error) return 'border-rose-400 focus-within:border-rose-500 focus-within:ring-rose-500/20 dark:border-rose-500'
  return 'border-slate-300 focus-within:border-primary-500 focus-within:ring-primary-500/20 dark:border-slate-700'
})

const sizeClass = computed(() => {
  if (props.size === 'sm') {
    return props.floating ? 'h-11 text-xs' : 'h-[38px] text-xs'
  }
  return props.floating ? 'h-12 text-sm' : 'h-[42px] text-sm'
})

// Class untuk label saat floating (melayang)
const floatingLabelClass = computed(() => {
  if (!props.floating) return ''

  const base = 'absolute origin-left transition-all duration-200 pointer-events-none z-10'
  const leftPos = props.prefix ? 'left-12' : 'left-3'

  if (isFocused.value || hasValue.value) {
    return `${base} ${leftPos} -top-2.5 scale-90 font-semibold rounded-xl px-1 ${
      props.error
        ? 'text-rose-600 bg-white dark:bg-slate-900 dark:text-rose-400'
        : 'text-primary-600 bg-white dark:bg-slate-900 dark:text-primary-400'
    }`
  }

  return `${base} ${leftPos} top-1/2 -translate-y-1/2 text-sm font-normal text-slate-500 dark:text-slate-400`
})
</script>

<template>
  <div class="w-full space-y-1.5">
    <!-- ✅ Label Statis (Hanya muncul jika BUKAN floating) -->
    <label v-if="label && !floating" :for="inputId" class="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
      {{ label }}
      <span v-if="required" class="text-rose-500">*</span>
    </label>

    <div class="relative w-full">
      <!-- ✅ Label Floating (Hanya muncul jika floating) -->
      <label v-if="floating && label" :for="inputId" :class="floatingLabelClass">
        {{ label }}
        <!-- Tanda Bintang di Label Floating -->
        <span v-if="required" class="text-rose-500 ml-0.5">*</span>
      </label>

      <div
        class="flex w-full items-stretch overflow-hidden rounded-xl border bg-white transition focus-within:ring-2 dark:bg-slate-900"
        :class="[sizeClass, borderClass, disabled ? 'opacity-50' : '']"
      >
        <!-- Prefix (Rp, $, dll) -->
        <span
          v-if="prefix"
          class="inline-flex shrink-0 items-center border-r border-slate-200 bg-slate-50 px-3 font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
        >
          {{ prefix }}
        </span>

        <!-- Input -->
        <input
          :id="inputId"
          ref="inputRef"
          :value="localValue"
          :placeholder="placeholder"
          :disabled="disabled"
          :inputmode="allowDecimal ? 'decimal' : 'numeric'"
          class="w-full min-w-0 flex-1 border-0 bg-transparent px-2 text-right font-medium text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400 dark:text-slate-100"
          :class="floating ? 'pt-2' : 'py-2.5'"
          @input="onInput"
          @focus="onFocus"
          @blur="onBlur"
        />
      </div>

      <!-- Error Message -->
      <p v-if="error" class="mt-1 text-[11px] font-medium text-rose-500">
        {{ error }}
      </p>
    </div>
  </div>
</template>
