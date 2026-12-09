<!-- shared/components/ui/form/BaseInput.vue -->
<script setup lang="ts">
import { computed, ref, useAttrs, useId } from 'vue'
import type { Component, StyleValue } from 'vue'
import { CircleX, Eye, EyeOff } from 'lucide-vue-next'

defineOptions({ inheritAttrs: false })

type InputSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

const props = withDefaults(
  defineProps<{
    modelValue: string | number | null
    label?: string
    placeholder?: string
    type?: string
    hint?: string
    error?: string
    success?: boolean
    /** Toggle lihat/sembunyikan. Hanya berlaku untuk type="password". */
    revealable?: boolean
    clearable?: boolean
    required?: boolean
    disabled?: boolean
    readonly?: boolean
    maxlength?: string | number
    icon?: Component
    iconRight?: Component
    floating?: boolean
    prefixText?: string
    suffixText?: string
    size?: InputSize
  }>(),
  {
    type: 'text',
    disabled: false,
    readonly: false,
    floating: false,
    size: 'md',
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'click:icon-right': []
  clear: []
}>()

const attrs = useAttrs()

// ==================================================
// Ukuran (statis, di luar komponen)
// ==================================================
interface SizeConfig {
  box: string // padding horizontal + jarak antar elemen
  input: string // padding vertikal + ukuran teks isi
  icon: string
  text: string // prefix, suffix, label standar
  message: string // hint & error
}

const SIZES: Record<InputSize, SizeConfig> = {
  xs: { box: 'gap-2 px-2.5', input: 'py-1.5 text-xs', icon: 'size-3.5', text: 'text-[11px]', message: 'text-[11px]' },
  sm: { box: 'gap-2 px-3', input: 'py-2 text-xs', icon: 'size-4', text: 'text-xs', message: 'text-xs' },
  md: { box: 'gap-2.5 px-3.5', input: 'py-2.5 text-sm', icon: 'size-[18px]', text: 'text-xs', message: 'text-xs' },
  lg: { box: 'gap-3 px-4', input: 'py-3 text-sm', icon: 'size-5', text: 'text-sm', message: 'text-xs' },
  xl: { box: 'gap-3.5 px-5', input: 'py-3.5 text-base', icon: 'size-[22px]', text: 'text-base', message: 'text-sm' },
}

const s = computed(() => SIZES[props.size])

// ==================================================
// ID & aksesibilitas
// ==================================================
const uid = useId()
const inputId = `input-${uid}`
const errorId = `${inputId}-error`
const hintId = `${inputId}-hint`

const describedBy = computed(() => {
  if (props.error) return errorId
  if (props.hint) return hintId
  return undefined
})

// ==================================================
// State & nilai
// ==================================================
const inputRef = ref<HTMLInputElement | null>(null)
const focused = ref(false)
const revealed = ref(false)

const rawString = computed(() => (props.modelValue == null ? '' : String(props.modelValue)))
const hasValue = computed(() => rawString.value.length > 0)

// Label mengambang saat ada isi atau sedang fokus
const floated = computed(() => hasValue.value || focused.value)

const showClear = computed(() => props.clearable && rawString.value.trim().length > 0 && !props.disabled && !props.readonly)
const toggleable = computed(() => props.revealable && props.type === 'password' && !props.disabled)
const actualType = computed(() => (toggleable.value && revealed.value ? 'text' : props.type))

const showPrefix = computed(() => !!props.prefixText && (!props.floating || floated.value))
const hasRight = computed(() => showClear.value || toggleable.value || !!props.iconRight || !!props.suffixText)

// ==================================================
// Handlers
// ==================================================
function onInput(e: Event) {
  emit('update:modelValue', (e.target as HTMLInputElement).value)
}

function onClear() {
  emit('update:modelValue', '')
  emit('clear')
  inputRef.value?.focus()
}

// class & style dari parent ke root; sisanya (name, autocomplete, dll.) ke <input>
const inputAttrs = computed(() => {
  const { class: _c, style: _s, ...rest } = attrs as Record<string, unknown>
  return rest
})

defineExpose({
  focus: () => inputRef.value?.focus(),
  blur: () => inputRef.value?.blur(),
  el: inputRef,
})

// ==================================================
// Kelas tampilan
// ==================================================
const surfaceBg = computed(() => (props.disabled ? 'bg-slate-100 dark:bg-slate-800' : 'bg-white dark:bg-slate-900'))

const borderClass = computed(() => {
  if (props.error) return 'border-rose-400 focus-within:border-rose-500 focus-within:ring-rose-500/20'
  if (props.success) return 'border-emerald-400 focus-within:border-emerald-500 focus-within:ring-emerald-500/20'
  return 'border-slate-300 dark:border-slate-700 focus-within:border-primary-500 focus-within:ring-primary-500/20'
})

const iconColor = computed(() =>
  props.disabled ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400 group-focus-within:text-primary-500'
)

const affixColor = computed(() =>
  props.disabled ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400 group-focus-within:text-primary-600'
)

const labelColor = computed(() => {
  if (props.disabled) return 'text-slate-400'
  if (props.error) return 'text-rose-600'
  if (focused.value) return props.success ? 'text-emerald-600' : 'text-primary-600 dark:text-primary-400'
  return 'text-slate-500 dark:text-slate-400'
})

const adornBtn =
  'rounded-md p-0.5 text-slate-400 transition-colors hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 disabled:pointer-events-none disabled:text-slate-300 dark:hover:text-slate-200'
</script>

<template>
  <div class="w-full" :class="attrs.class as string | undefined" :style="attrs.style as StyleValue">
    <!-- Label standar -->
    <label
      v-if="label && !floating"
      :for="inputId"
      class="mb-1.5 block font-medium"
      :class="[s.text, disabled ? 'text-slate-400' : 'text-slate-700 dark:text-slate-300']"
    >
      {{ label }}
      <span v-if="required" class="text-rose-500">*</span>
    </label>

    <!-- Kotak input: [icon] [prefix] [input + label mengambang] [adornment kanan] -->
    <div class="group flex items-center rounded-xl border transition-colors focus-within:ring-2" :class="[s.box, borderClass, surfaceBg]">
      <component :is="icon" v-if="icon" class="shrink-0 transition-colors" :class="[s.icon, iconColor]" aria-hidden="true" />

      <span v-if="showPrefix" class="shrink-0 select-none font-bold transition-colors" :class="[s.text, affixColor]">
        {{ prefixText }}
      </span>

      <div class="relative min-w-0 flex-1">
        <input
          v-bind="inputAttrs"
          :id="inputId"
          ref="inputRef"
          :type="actualType"
          :value="modelValue ?? ''"
          :maxlength="maxlength"
          :placeholder="floating && !floated ? undefined : placeholder"
          :disabled="disabled"
          :readonly="readonly"
          :aria-invalid="!!error"
          :aria-describedby="describedBy"
          :aria-required="required || undefined"
          class="block w-full bg-transparent text-slate-800 outline-none placeholder:text-slate-400 disabled:text-slate-500 dark:text-slate-100"
          :class="s.input"
          @input="onInput"
          @focus="focused = true"
          @blur="focused = false"
        />

        <!-- Label mengambang: posisi vertikal relatif terhadap tinggi input, jadi tidak tergantung ukuran -->
        <label
          v-if="floating && label"
          :for="inputId"
          class="pointer-events-none absolute left-0 z-10 -ml-1 origin-left whitespace-nowrap px-1 transition-all duration-200 ease-out"
          :class="[
            labelColor,
            floated
              ? ['-top-px -translate-y-1/2 scale-75 font-semibold', surfaceBg]
              : ['top-1/2 -translate-y-1/2 scale-100', s.input.split(' ')[1]],
          ]"
        >
          {{ label }}
          <span v-if="required" class="text-rose-500">*</span>
        </label>
      </div>

      <!-- Adornment kanan -->
      <div v-if="hasRight" class="flex shrink-0 items-center gap-1.5">
        <button v-if="showClear" type="button" :class="adornBtn" aria-label="Hapus isi kolom" @click="onClear">
          <CircleX :class="s.icon" aria-hidden="true" />
        </button>

        <button
          v-if="toggleable"
          type="button"
          :class="adornBtn"
          :aria-label="revealed ? 'Sembunyikan isi' : 'Tampilkan isi'"
          :aria-pressed="revealed"
          @click="revealed = !revealed"
        >
          <component :is="revealed ? EyeOff : Eye" :class="s.icon" aria-hidden="true" />
        </button>

        <button v-if="iconRight" type="button" :class="adornBtn" :disabled="disabled" @click="emit('click:icon-right')">
          <component :is="iconRight" :class="s.icon" aria-hidden="true" />
        </button>

        <span v-if="suffixText" class="font-semibold" :class="[s.text, affixColor]">{{ suffixText }}</span>
      </div>
    </div>

    <p v-if="hint && !error" :id="hintId" class="mt-1.5 text-slate-500 dark:text-slate-400" :class="s.message">
      {{ hint }}
    </p>
    <p v-if="error" :id="errorId" role="alert" class="mt-1.5 font-medium text-rose-600" :class="s.message">
      {{ error }}
    </p>
  </div>
</template>
