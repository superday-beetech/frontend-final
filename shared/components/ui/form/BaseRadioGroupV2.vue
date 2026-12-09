<script setup lang="ts">
import { Check } from 'lucide-vue-next'
import { computed, useId } from 'vue'

export interface RadioOption {
  label: string
  value: string | number | boolean
  disabled?: boolean
  description?: string
  /** icon opsional (komponen/vnode) */
  icon?: unknown
}

type Variant = 'default' | 'card' | 'pill' | 'button'
type Orientation = 'vertical' | 'horizontal'

const props = withDefaults(
  defineProps<{
    modelValue?: string | number | boolean | null
    options: RadioOption[]
    name?: string
    disabled?: boolean
    orientation?: Orientation
    variant?: Variant
    size?: 'sm' | 'md' | 'lg'
    /** warna aksen terpilih */
    accent?: 'primary' | 'emerald' | 'amber' | 'rose'
    /** tampilkan check di opsi terpilih */
    showCheck?: boolean
  }>(),
  {
    modelValue: null,
    name: undefined,
    disabled: false,
    orientation: 'vertical',
    variant: 'card',
    size: 'md',
    accent: 'primary',
    showCheck: true,
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | number | boolean): void
  (e: 'change', value: string | number | boolean): void
}>()

const uid = useId()
const groupName = computed(() => props.name ?? `radio-group-${uid}`)

function isChecked(v: RadioOption['value']): boolean {
  return props.modelValue === v
}

function select(o: RadioOption): void {
  if (props.disabled || o.disabled) return
  if (isChecked(o.value)) return
  emit('update:modelValue', o.value)
  emit('change', o.value)
}

/* ---------- class maps ---------- */
const accentRing = {
  primary: 'ring-primary-500/30 border-primary-500 text-primary-600',
  emerald: 'ring-emerald-500/30 border-emerald-500 text-emerald-600',
  amber: 'ring-amber-500/30 border-amber-500 text-amber-600',
  rose: 'ring-rose-500/30 border-rose-500 text-rose-600',
} as const

const accentSolid = {
  primary: 'bg-primary-600 text-white',
  emerald: 'bg-emerald-600 text-white',
  amber: 'bg-amber-600 text-white',
  rose: 'bg-rose-600 text-white',
} as const

const sizeRadio = computed(() => (props.size === 'sm' ? 'h-3.5 w-3.5' : props.size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'))

const wrapperClass = computed(() => {
  const gap = props.variant === 'pill' || props.variant === 'button' ? 'gap-1.5' : 'gap-2'
  const dir = props.orientation === 'horizontal' ? 'flex flex-wrap' : 'flex flex-col'
  const frame = props.variant === 'pill' || props.variant === 'button' ? 'inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800' : ''
  return [dir, gap, frame]
})

const itemBase = 'group relative flex cursor-pointer select-none items-start transition-all duration-150'

function itemClass(o: RadioOption): string[] {
  const active = isChecked(o.value)
  const dis = props.disabled || o.disabled
  const sz = props.size === 'sm' ? 'text-xs' : props.size === 'lg' ? 'text-base' : 'text-sm'

  if (props.variant === 'pill' || props.variant === 'button') {
    return [
      'items-center justify-center rounded-lg px-3 py-1.5 font-medium',
      sz,
      dis ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
      active
        ? `bg-white shadow-sm ring-1 ${accentRing[props.accent].replace('border-', 'ring-')} dark:bg-slate-900 ${accentRing[props.accent].split(' ').pop()}`
        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100',
    ]
  }

  if (props.variant === 'card') {
    return [
      'rounded-xl border p-3',
      sz,
      dis ? 'cursor-not-allowed opacity-50' : '',
      active
        ? `border-transparent ${accentSolid[props.accent]} shadow-md`
        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600 dark:hover:bg-slate-800',
    ]
  }

  // default
  return [
    'items-center gap-2',
    sz,
    dis ? 'cursor-not-allowed opacity-50' : '',
    active
      ? `font-semibold ${accentRing[props.accent].split(' ').pop()}`
      : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100',
  ]
}

function labelColor(o: RadioOption): string {
  if (props.variant !== 'card') return ''
  return isChecked(o.value) ? 'text-white' : ''
}

function descColor(o: RadioOption): string {
  if (props.variant !== 'card') return 'text-slate-500 dark:text-slate-400'
  return isChecked(o.value) ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'
}
</script>

<template>
  <div role="radiogroup" :class="wrapperClass">
    <label
      v-for="o in options"
      :key="String(o.value)"
      :for="`${groupName}-${String(o.value)}`"
      :class="[itemBase, itemClass(o)]"
      :aria-disabled="disabled || o.disabled"
    >
      <!-- hidden native radio (a11y) -->
      <input
        :id="`${groupName}-${String(o.value)}`"
        type="radio"
        :name="groupName"
        :value="o.value"
        :checked="isChecked(o.value)"
        :disabled="disabled || o.disabled"
        class="peer sr-only"
        @change="select(o)"
      />

      <!-- ============ PILL / BUTTON ============ -->
      <template v-if="variant === 'pill' || variant === 'button'">
        <span class="relative z-10 inline-flex items-center gap-1.5">
          <component :is="o.icon as never" v-if="o.icon" class="h-3.5 w-3.5" />
          {{ o.label }}
        </span>
      </template>

      <!-- ============ CARD ============ -->
      <template v-else-if="variant === 'card'">
        <div class="flex items-start gap-3">
          <!-- icon (opsional) -->
          <span
            v-if="o.icon"
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            :class="isChecked(o.value) ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'"
          >
            <component :is="o.icon as never" class="h-4.5 w-4.5" />
          </span>

          <!-- custom radio dot -->
          <span
            class="mt-0.5 flex shrink-0 items-center justify-center rounded-full border-2 transition-all"
            :class="[
              sizeRadio,
              isChecked(o.value) ? 'border-white/80 bg-white/20' : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800',
            ]"
          >
            <span v-if="isChecked(o.value)" class="h-2 w-2 rounded-full bg-white" />
          </span>

          <div class="min-w-0 flex-1">
            <p class="leading-tight font-semibold" :class="labelColor(o)">
              {{ o.label }}
            </p>
            <p v-if="o.description" class="mt-0.5 text-xs font-normal leading-relaxed" :class="descColor(o)">
              {{ o.description }}
            </p>
          </div>

          <Check v-if="isChecked(o.value) && showCheck" class="h-4 w-4 shrink-0 text-white/90 transition-transform" />
        </div>
      </template>

      <!-- ============ DEFAULT ============ -->
      <template v-else>
        <span
          class="flex shrink-0 items-center justify-center rounded-full border-2 transition-all"
          :class="[
            sizeRadio,
            isChecked(o.value) ? accentRing[accent] : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800',
          ]"
        >
          <span v-if="isChecked(o.value)" class="h-1.5 w-1.5 rounded-full bg-current" />
        </span>

        <span class="flex flex-1 flex-col leading-tight">
          <span>{{ o.label }}</span>
          <span v-if="o.description" class="mt-0.5 text-xs font-normal text-slate-500 dark:text-slate-400">
            {{ o.description }}
          </span>
        </span>

        <Check v-if="isChecked(o.value) && showCheck" class="h-4 w-4 shrink-0 text-current" />
      </template>
    </label>

    <p v-if="!options.length" class="text-sm text-slate-400 dark:text-slate-500">Tidak ada opsi.</p>
  </div>
</template>
