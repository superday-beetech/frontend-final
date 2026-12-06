<script setup lang="ts">
import { computed, useId } from 'vue'

export interface RadioOption {
  label: string
  value: string | number | boolean
  disabled?: boolean
  description?: string
}

const props = withDefaults(
  defineProps<{
    modelValue?: string | number | boolean | null
    options: RadioOption[]
    name?: string
    disabled?: boolean
    /** Layout vertikal (default) atau horizontal */
    orientation?: 'vertical' | 'horizontal'
    /** Tampilkan dalam kartu berbingkai */
    variant?: 'default' | 'card'
    /** Ukuran radio */
    size?: 'sm' | 'md'
  }>(),
  {
    modelValue: null,
    name: undefined,
    disabled: false,
    orientation: 'vertical',
    variant: 'default',
    size: 'md',
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | number | boolean): void
  (e: 'change', value: string | number | boolean): void
}>()

// ID unik agar name auto-generate & id/label tetap terhubung.
const uid = useId()
const groupName = computed(() => props.name ?? `radio-group-${uid}`)

function isChecked(value: RadioOption['value']): boolean {
  return props.modelValue === value
}

function select(option: RadioOption): void {
  if (props.disabled || option.disabled) return
  if (isChecked(option.value)) return

  emit('update:modelValue', option.value)
  emit('change', option.value)
}

const sizeClass = computed(() => (props.size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'))

const orientationClass = computed(() => (props.orientation === 'horizontal' ? 'flex flex-wrap items-center gap-x-5 gap-y-2' : 'space-y-2'))
</script>

<template>
  <div
    role="radiogroup"
    :class="[
      orientationClass,
      variant === 'card' ? 'rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900' : '',
    ]"
  >
    <label
      v-for="option in options"
      :key="String(option.value)"
      :for="`${groupName}-${String(option.value)}`"
      class="group flex cursor-pointer items-start gap-2 text-sm"
      :class="[
        option.disabled || disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
        isChecked(option.value) ? 'font-semibold text-primary-700 dark:text-primary-400' : 'text-slate-700 dark:text-slate-300',
      ]"
    >
      <input
        :id="`${groupName}-${String(option.value)}`"
        type="radio"
        :name="groupName"
        :value="option.value"
        :checked="isChecked(option.value)"
        :disabled="disabled || option.disabled"
        :class="[
          sizeClass,
          'mt-0.5 shrink-0 border-slate-300 text-primary-600',
          'focus:ring-2 focus:ring-primary-500 focus:ring-offset-0',
          'disabled:cursor-not-allowed',
          'dark:border-slate-600 dark:bg-slate-800',
        ]"
        @change="select(option)"
      />

      <span class="flex flex-col leading-tight">
        <span>{{ option.label }}</span>
        <span v-if="option.description" class="mt-0.5 text-xs font-normal text-slate-500 dark:text-slate-400">
          {{ option.description }}
        </span>
      </span>
    </label>

    <p v-if="!options.length" class="text-sm text-slate-400 dark:text-slate-500">Tidak ada opsi.</p>
  </div>
</template>
