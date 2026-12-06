<script setup lang="ts">
import { computed, ref, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { ChevronDown, Check, Search } from 'lucide-vue-next'

import { DEFAULT_PER_PAGE_OPTIONS } from '@/shared/composables/useOption'
import type { OptionItem } from '@/shared/composables/useOption'

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(
  defineProps<{
    modelValue: string | number | null
    options?: OptionItem[]
    useDefaultPerPageOptions?: boolean
    label?: string
    id?: string
    placeholder?: string
    searchPlaceholder?: string
    emptyText?: string
    error?: string
    required?: boolean
    searchable?: boolean
    disabled?: boolean
    floating?: boolean
  }>(),
  {
    placeholder: 'Silahkan pilih...',
    searchPlaceholder: 'Cari...',
    emptyText: 'Data tidak ditemukan',
    searchable: true,
    disabled: false,
    required: false,
    floating: false,
    useDefaultPerPageOptions: false,
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: string | number | null]
}>()

// ======================================================
// STATE
// ======================================================

const isOpen = ref(false)
const query = ref('')

const triggerRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const searchInputRef = ref<HTMLInputElement | null>(null)

// Posisi panel (fixed). Dihitung dari trigger.
const panelStyle = ref<Record<string, string>>({})

// ======================================================
// OPTIONS
// ======================================================

const resolvedOptions = computed<OptionItem[]>(() => {
  if (props.options !== undefined) return props.options
  if (props.useDefaultPerPageOptions) return DEFAULT_PER_PAGE_OPTIONS
  return []
})

const selected = computed(() => resolvedOptions.value.find((item) => String(item.value) === String(props.modelValue)))

const filteredOptions = computed(() => {
  const keyword = query.value.trim().toLocaleLowerCase()
  if (!keyword) return resolvedOptions.value
  return resolvedOptions.value.filter((item) =>
    [item.label, item.description, item.keywords].some((value) => value?.toLocaleLowerCase().includes(keyword))
  )
})

// ======================================================
// VALUE
// ======================================================

const hasValue = computed(() => {
  return props.modelValue !== null && props.modelValue !== undefined && String(props.modelValue).trim() !== ''
})

const innerText = computed(() => {
  return props.floating ? props.placeholder : props.label || props.placeholder
})

const isFloatingActive = computed(() => {
  return props.floating && Boolean(props.label) && (hasValue.value || isOpen.value)
})

// ======================================================
// LABEL
// ======================================================

const floatingLabelClass = computed(() => {
  if (isFloatingActive.value) {
    return '-top-2 px-1 text-[11px] font-semibold bg-white dark:bg-slate-900 rounded-md text-primary-600'
  }
  if (!hasValue.value) {
    return 'top-1/2 -translate-y-1/2 text-sm text-slate-400'
  }
  return 'hidden'
})

// ======================================================
// POSITIONING
// ======================================================

function updatePanelPosition(): void {
  const trigger = triggerRef.value
  if (!trigger) return

  const rect = trigger.getBoundingClientRect()
  const spaceBelow = window.innerHeight - rect.bottom
  const panelMaxHeight = 320 // px, perkiraan tinggi panel (search + list)
  const openUp = spaceBelow < panelMaxHeight && rect.top > panelMaxHeight

  panelStyle.value = {
    position: 'fixed',
    left: `${rect.left}px`,
    width: `${rect.width}px`,
    zIndex: '9999',
    ...(openUp ? { bottom: `${window.innerHeight - rect.top + 6}px` } : { top: `${rect.bottom + 6}px` }),
  }
}

// ======================================================
// DROPDOWN
// ======================================================

function openDropdown(): void {
  if (props.disabled) return
  isOpen.value = !isOpen.value
}

function closeDropdown(): void {
  isOpen.value = false
  query.value = ''
}

function selectOption(option: OptionItem): void {
  emit('update:modelValue', option.value)
  closeDropdown()
}

function updateNative(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  const option = resolvedOptions.value.find((item) => String(item.value) === value)
  emit('update:modelValue', option ? option.value : value || null)
}

// ======================================================
// EVENTS
// ======================================================

function handleClickOutside(event: MouseEvent): void {
  const target = event.target as Node

  if (triggerRef.value?.contains(target)) return
  if (panelRef.value?.contains(target)) return

  closeDropdown()
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && isOpen.value) {
    closeDropdown()
  }
}

function handleReposition(): void {
  if (isOpen.value) updatePanelPosition()
}

// ======================================================
// WATCHERS
// ======================================================

watch(isOpen, async (open) => {
  if (open) {
    await nextTick()
    updatePanelPosition()
    if (props.searchable) {
      searchInputRef.value?.focus()
    }
  } else {
    query.value = ''
  }
})

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) closeDropdown()
  }
)

// ======================================================
// LIFECYCLE
// ======================================================

onMounted(() => {
  document.addEventListener('mousedown', handleClickOutside)
  document.addEventListener('keydown', handleKeydown)
  window.addEventListener('scroll', handleReposition, true)
  window.addEventListener('resize', handleReposition)
})

onUnmounted(() => {
  document.removeEventListener('mousedown', handleClickOutside)
  document.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('scroll', handleReposition, true)
  window.removeEventListener('resize', handleReposition)
})
</script>

<template>
  <div class="relative w-full">
    <!-- ================================================== -->
    <!-- MOBILE: NATIVE SELECT                              -->
    <!-- ================================================== -->

    <div class="relative block md:hidden">
      <label v-if="!floating && label" class="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
        {{ label }}
        <span v-if="required" class="text-rose-500">*</span>
      </label>

      <select
        :id="id ? `${id}-native` : undefined"
        v-bind="$attrs"
        :value="modelValue ?? ''"
        :disabled="disabled"
        :required="required"
        class="w-full appearance-none rounded-xl border bg-white px-3.5 text-sm transition-colors focus:outline-none focus:ring-3 disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-900"
        :class="[
          floating ? 'py-3' : 'py-2.5',
          !hasValue ? 'text-transparent' : 'text-slate-800 dark:text-slate-100',
          error
            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
            : 'border-slate-300 focus:border-primary-500 focus:ring-primary-500/20',
        ]"
        @change="updateNative"
      >
        <option value="" disabled class="hidden">{{ placeholder }}</option>
        <option
          v-for="option in resolvedOptions"
          :key="String(option.value)"
          :value="String(option.value)"
          class="text-slate-800 dark:text-slate-100"
        >
          {{ option.label }}
        </option>
      </select>

      <ChevronDown class="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

      <label
        v-if="floating && label"
        class="pointer-events-none absolute left-3.5 z-10 whitespace-nowrap transition-all duration-200"
        :class="floatingLabelClass"
      >
        {{ isFloatingActive ? label : innerText }}
        <span v-if="required" class="ml-1 text-rose-500">*</span>
      </label>
    </div>

    <!-- ================================================== -->
    <!-- DESKTOP: CUSTOM DROPDOWN                           -->
    <!-- ================================================== -->

    <div class="relative hidden md:block">
      <label v-if="!floating && label" class="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
        {{ label }}
        <span v-if="required" class="text-rose-500">*</span>
      </label>

      <button
        ref="triggerRef"
        :id="id ? `${id}-trigger` : undefined"
        type="button"
        v-bind="$attrs"
        class="flex w-full items-center justify-between rounded-xl border bg-white text-left text-sm shadow-sm transition-all dark:bg-slate-900 disabled:cursor-not-allowed disabled:bg-slate-50 dark:disabled:bg-slate-800"
        :class="[
          floating ? 'px-3.5 py-3' : 'px-3.5 py-2.5',
          disabled
            ? 'opacity-60'
            : isOpen
              ? 'border-primary-500 ring-3 ring-primary-500/15'
              : error
                ? 'border-rose-400 hover:border-rose-500'
                : 'border-slate-300 hover:border-primary-400 dark:border-slate-700 dark:hover:border-primary-500',
        ]"
        :disabled="disabled"
        :aria-expanded="isOpen"
        aria-haspopup="listbox"
        :aria-controls="id ? `${id}-listbox` : undefined"
        @click="openDropdown"
      >
        <span class="truncate pt-0.5" :class="!selected ? 'text-transparent' : 'font-medium text-slate-800 dark:text-slate-100'">
          {{ selected?.label ?? placeholder }}
        </span>

        <ChevronDown
          class="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200"
          :class="{ 'rotate-180 text-primary-600': isOpen }"
        />
      </button>

      <label
        v-if="floating && label"
        class="pointer-events-none absolute left-3.5 z-10 whitespace-nowrap transition-all duration-200"
        :class="floatingLabelClass"
      >
        {{ isFloatingActive ? label : innerText }}
        <span v-if="required && isFloatingActive" class="ml-1 text-rose-500">*</span>
      </label>

      <!-- Panel di-Teleport ke body agar tidak terpotong overflow induk -->
      <Teleport to="body">
        <transition
          enter-active-class="transition duration-100 ease-out"
          enter-from-class="translate-y-1 scale-95 opacity-0"
          enter-to-class="translate-y-0 scale-100 opacity-100"
          leave-active-class="transition duration-75 ease-in"
          leave-from-class="translate-y-0 scale-100 opacity-100"
          leave-to-class="translate-y-1 scale-95 opacity-0"
        >
          <div
            v-if="isOpen"
            ref="panelRef"
            :id="id ? `${id}-listbox` : undefined"
            :style="panelStyle"
            class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
            role="listbox"
          >
            <!-- Search -->
            <div v-if="searchable" class="border-b border-slate-100 p-2 dark:border-slate-800">
              <div class="relative">
                <Search class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref="searchInputRef"
                  v-model="query"
                  type="search"
                  class="w-full rounded-lg border-0 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-primary-500/20 dark:bg-slate-800 dark:text-slate-100"
                  :placeholder="searchPlaceholder"
                />
              </div>
            </div>

            <!-- Options -->
            <div class="max-h-60 overflow-y-auto p-1.5 custom-scrollbar">
              <button
                v-for="option in filteredOptions"
                :key="String(option.value)"
                type="button"
                role="option"
                :aria-selected="String(option.value) === String(modelValue)"
                class="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                :class="
                  String(option.value) === String(modelValue)
                    ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
                    : 'text-slate-700 dark:text-slate-300'
                "
                @click="selectOption(option)"
              >
                <div class="flex min-w-0 flex-col">
                  <span class="truncate font-medium">{{ option.label }}</span>
                  <span v-if="option.description" class="text-xs text-slate-500 dark:text-slate-400">
                    {{ option.description }}
                  </span>
                </div>

                <Check v-if="String(option.value) === String(modelValue)" class="h-4 w-4 shrink-0 text-primary-600 dark:text-primary-400" />
              </button>

              <div v-if="filteredOptions.length === 0" class="py-6 text-center text-sm text-slate-500">
                <Search class="mx-auto mb-2 h-6 w-6 text-slate-300" />
                {{ emptyText }}
              </div>
            </div>
          </div>
        </transition>
      </Teleport>
    </div>

    <!-- Validation Error -->
    <p v-if="error" class="mt-1.5 text-xs font-medium text-rose-600">
      {{ error }}
    </p>
  </div>
</template>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
}

.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}

.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #cbd5e1;
  border-radius: 10px;
}

.dark .custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #475569;
}
</style>
