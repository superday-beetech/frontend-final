<script setup lang="ts">
import { ref, computed, onBeforeUnmount, onMounted } from 'vue'
import PosIcon from '../shared/PosIcon.vue'

export type SelectOption = {
  value: string
  label: string
}

const props = defineProps<{
  modelValue: string
  options: readonly SelectOption[]
  disabled?: boolean
  align?: 'left' | 'right'
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const isOpen = ref(false)
const rootRef = ref<HTMLElement | null>(null)

const current = computed(() => props.options.find((o) => o.value === props.modelValue) ?? props.options[0])

function toggle() {
  if (props.disabled) return
  isOpen.value = !isOpen.value
}

function select(value: string) {
  emit('update:modelValue', value)
  isOpen.value = false
}

function onClickOutside(e: MouseEvent) {
  if (rootRef.value && !rootRef.value.contains(e.target as Node)) {
    isOpen.value = false
  }
}

onMounted(() => document.addEventListener('click', onClickOutside))
onBeforeUnmount(() => document.removeEventListener('click', onClickOutside))
</script>

<template>
  <div ref="rootRef" class="relative">
    <!-- Trigger -->
    <button
      type="button"
      :disabled="disabled"
      class="flex h-full items-center gap-1 rounded-l-lg border-r border-slate-200 bg-slate-50 px-2.5 text-[11px] font-bold text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
      @click="toggle"
    >
      <span>{{ current.label }}</span>
      <PosIcon
        name="chevron-down"
        :size="12"
        class="text-slate-400 transition-transform duration-200"
        :class="isOpen ? 'rotate-180' : ''"
      />
    </button>

    <!-- Dropdown Menu -->
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 translate-y-1 scale-95"
      enter-to-class="opacity-100 translate-y-0 scale-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100 translate-y-0 scale-100"
      leave-to-class="opacity-0 translate-y-1 scale-95"
    >
      <ul
        v-if="isOpen"
        class="absolute z-50 mt-1.5 min-w-[100px] overflow-hidden rounded-lg border border-slate-200 bg-white p-1 shadow-xl ring-1 ring-black/5 dark:border-slate-700 dark:bg-slate-900"
        :class="align === 'right' ? 'right-0' : 'left-0'"
      >
        <li v-for="opt in options" :key="opt.value">
          <button
            type="button"
            class="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[11px] font-semibold transition-colors"
            :class="
              opt.value === modelValue
                ? 'bg-primary-50 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            "
            @click="select(opt.value)"
          >
            <span class="w-4">{{ opt.label }}</span>
            <PosIcon v-if="opt.value === modelValue" name="check" :size="12" class="ml-auto text-primary-600 dark:text-primary-400" />
          </button>
        </li>
      </ul>
    </Transition>
  </div>
</template>
