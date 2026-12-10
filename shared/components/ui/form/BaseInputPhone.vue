<!-- shared/components/ui/form/BasePhoneInput.vue -->
<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { ChevronDown } from 'lucide-vue-next'

interface CountryOption {
  code: string
  label: string
  dial: string
}

const props = withDefaults(
  defineProps<{
    modelValue: string | null
    label?: string
    placeholder?: string
    error?: string
    hint?: string
    disabled?: boolean
    required?: boolean
    allowFormatting?: boolean
    defaultCountry?: string
    countries?: CountryOption[]
    normalizeOnBlur?: boolean
  }>(),
  {
    placeholder: '812-3456-7890',
    allowFormatting: true,
    defaultCountry: '62',
    normalizeOnBlur: true,
    countries: () => [
      { code: '62', label: 'ID', dial: '+62' },
      { code: '65', label: 'SG', dial: '+65' },
      { code: '60', label: 'MY', dial: '+60' },
      { code: '66', label: 'TH', dial: '+66' },
      { code: '63', label: 'PH', dial: '+63' },
      { code: '84', label: 'VN', dial: '+84' },
      { code: '1', label: 'US', dial: '+1' },
      { code: '44', label: 'GB', dial: '+44' },
      { code: '61', label: 'AU', dial: '+61' },
    ],
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'update:country': [code: string]
}>()

const focused = ref(false)
const selectedCountry = ref(props.defaultCountry)

const currentCountry = computed(() => props.countries.find((c) => c.code === selectedCountry.value) ?? props.countries[0])

// ── Normalisasi ──
function stripFormatting(val: string): string {
  return val.replace(/[^\d+\-\s()]/g, '')
}

function normalizeToIntl(val: string): string {
  let digits = val.replace(/\D/g, '')
  if (!digits) return ''
  const cc = selectedCountry.value
  if (digits.startsWith(cc)) return `+${digits}`
  if (digits.startsWith('0')) digits = digits.slice(1)
  return `${digits}`
  //   return `+${cc}${digits}`
}

// ── Normalisasi: hasilkan nomor LOKAL tanpa kode negara ──
function toLocalDigits(val: string): string {
  let digits = val.replace(/\D/g, '')
  if (!digits) return ''

  const cc = selectedCountry.value

  // Buang kode negara jika ada di depan
  if (digits.startsWith(cc)) {
    digits = digits.slice(cc.length)
  }

  // Buang 0 di depan (nomor lokal Indonesia)
  if (digits.startsWith('0')) {
    digits = digits.slice(1)
  }

  return digits
}

/* function extractLocalNumber(val: string): string {
  if (!val) return ''
  const digits = val.replace(/\D/g, '')
  const cc = selectedCountry.value
  return digits.startsWith(cc) ? digits.slice(cc.length) : digits
}
 */
// ── Nilai tampilan ──
/* const innerValue = computed({
  get: () => {
    const raw = props.modelValue ?? ''
    if (!raw) return ''
    return focused.value ? raw : extractLocalNumber(raw)
  },
  set: (val: string) => {
    const cleaned = props.allowFormatting ? stripFormatting(val) : val.replace(/\D/g, '')
    emit('update:modelValue', cleaned)
  },
}) */

const innerValue = computed({
  get: () => {
    const raw = props.modelValue ?? ''
    if (!raw) return ''
    // Selalu tampilkan versi lokal (tanpa prefix), fokus atau tidak
    return toLocalDigits(raw)
  },
  set: (val: string) => {
    const cleaned = props.allowFormatting ? stripFormatting(val) : val.replace(/\D/g, '')
    emit('update:modelValue', toLocalDigits(cleaned))
  },
})

function onPaste(e: ClipboardEvent) {
  e.preventDefault()
  const pasted = e.clipboardData?.getData('text') ?? ''
  if (!pasted) return

  const cleaned = props.allowFormatting ? stripFormatting(pasted) : pasted.replace(/\D/g, '')
  const local = toLocalDigits(cleaned)
  emit('update:modelValue', local)

  // Sinkronkan tampilan input setelah emit
  nextTick(() => {
    const el = e.target as HTMLInputElement
    el.value = local
    const len = el.value.length
    el.setSelectionRange(len, len)
  })
}

// ── Handlers ──
function onFocus() {
  focused.value = true
}

function onBlur() {
  focused.value = false
  if (!props.normalizeOnBlur) return
  const current = props.modelValue ?? ''
  if (!current) return
  const normalized = normalizeToIntl(current)
  if (normalized !== current) emit('update:modelValue', normalized)
}

function onCountryChange(e: Event) {
  const code = (e.target as HTMLSelectElement).value
  selectedCountry.value = code
  emit('update:country', code)
  const current = props.modelValue ?? ''
  if (current) {
    const normalized = normalizeToIntl(current)
    if (normalized !== current) emit('update:modelValue', normalized)
  }
}

function normalize(): string {
  const normalized = normalizeToIntl(props.modelValue ?? '')
  if (normalized !== (props.modelValue ?? '')) emit('update:modelValue', normalized)
  return normalized
}

defineExpose({ normalize, currentCountry })

// ── Kelas tampilan ──
const borderClass = computed(() => {
  if (props.error) return 'border-rose-400 focus-within:border-rose-500 focus-within:ring-rose-500/20'
  return 'border-slate-300 dark:border-slate-700 focus-within:border-primary-500 focus-within:ring-primary-500/20'
})
const surfaceBg = computed(() => (props.disabled ? 'bg-slate-100 dark:bg-slate-800' : 'bg-white dark:bg-slate-900'))
</script>

<template>
  <div class="w-full">
    <!-- Label -->
    <label v-if="label" class="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
      {{ label }}
      <span v-if="required" class="text-rose-500">*</span>
    </label>

    <!-- Satu kotak: [prefix ▾] | [input] -->
    <div
      class="group flex items-stretch overflow-hidden rounded-xl border transition-colors focus-within:ring-2"
      :class="[borderClass, surfaceBg]"
    >
      <!-- Prefix dropdown -->
      <div class="relative shrink-0">
        <select
          :value="selectedCountry"
          :disabled="disabled"
          class="h-full appearance-none border-0 bg-transparent py-2.5 pl-3 pr-7 text-sm font-medium text-slate-700 outline-none disabled:cursor-not-allowed disabled:text-slate-400 dark:text-slate-200"
          @change="onCountryChange"
        >
          <option v-for="c in countries" :key="c.code" :value="c.code">
            {{ c.dial }}
          </option>
        </select>
        <ChevronDown
          class="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
      </div>

      <!-- Garis pemisah -->
      <span class="my-2 w-px shrink-0 bg-slate-200 dark:bg-slate-700" aria-hidden="true" />

      <!-- Input nomor -->
      <input
        :value="innerValue"
        type="tel"
        inputmode="tel"
        autocomplete="tel"
        :placeholder="placeholder"
        :disabled="disabled"
        :aria-invalid="!!error"
        class="min-w-0 flex-1 border-0 bg-transparent px-3 py-2.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 disabled:text-slate-500 dark:text-slate-100"
        @input="innerValue = ($event.target as HTMLInputElement).value"
        @focus="onFocus"
        @paste="onPaste"
        @blur="onBlur"
      />
    </div>

    <!-- Hint / error -->
    <p v-if="hint && !error" class="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{{ hint }}</p>
    <p v-if="error" role="alert" class="mt-1.5 text-xs font-medium text-rose-600">{{ error }}</p>
  </div>
</template>
