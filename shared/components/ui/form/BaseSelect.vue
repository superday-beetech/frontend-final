<!-- shared/components/ui/form/BaseSelect.vue -->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'

/* =========================================================
 * TYPES
 * ========================================================= */
export interface SelectOption {
  label: string
  value: string | number
  description?: string
  hint?: string
  keywords?: string
  disabled?: boolean
  group?: string
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue?: string | number | null
    options?: SelectOption[]
    /** Pakai daftar default "per page" (10, 25, 50, 100). */
    useDefaultPerPageOptions?: boolean
    label?: string
    id?: string
    placeholder?: string
    searchPlaceholder?: string
    emptyText?: string
    error?: string
    hint?: string
    required?: boolean
    disabled?: boolean
    clearable?: boolean
    searchable?: boolean
    floating?: boolean
    size?: 'sm' | 'md'
  }>(),
  {
    modelValue: null,
    options: undefined,
    useDefaultPerPageOptions: false,
    placeholder: '— Pilih nilai —',
    searchPlaceholder: 'Cari...',
    emptyText: 'Tidak ada hasil.',
    required: false,
    disabled: false,
    clearable: false,
    searchable: true,
    floating: false,
    size: 'md',
    id: undefined,
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: string | number | null]
  change: [value: string | number | null]
  clear: []
}>()

/* =========================================================
 * IDS (a11y)
 * ========================================================= */
const uid = useId() // Vue >= 3.5; fallback manual di bawah bila perlu
const baseId = computed(() => props.id ?? `select-${uid}`)
const triggerId = computed(() => `${baseId.value}-trigger`)
const nativeId = computed(() => `${baseId.value}-native`)
const listboxId = computed(() => `${baseId.value}-listbox`)
const errorId = computed(() => `${baseId.value}-error`)
const hintId = computed(() => `${baseId.value}-hint`)
const optionId = (index: number) => `${baseId.value}-opt-${index}`

/* =========================================================
 * DEFAULT PER PAGE OPTIONS (dari useOption, fallback lokal)
 * ========================================================= */
const FALLBACK_PER_PAGE: SelectOption[] = [
  { label: '10', value: 10 },
  { label: '25', value: 25 },
  { label: '50', value: 50 },
  { label: '100', value: 100 },
]

let importedPerPage: SelectOption[] | null = null
try {
  // opsional: pakai konstanta existing bila tersedia
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const mod = require('@/shared/composables/useOption') as {
    DEFAULT_PER_PAGE_OPTIONS?: Array<{ label: string; value: string | number }>
  }
  if (mod.DEFAULT_PER_PAGE_OPTIONS?.length) {
    importedPerPage = mod.DEFAULT_PER_PAGE_OPTIONS as SelectOption[]
  }
} catch {
  /* noop — fallback lokal dipakai */
}

const resolvedOptions = computed<SelectOption[]>(() => {
  if (props.options !== undefined) return props.options
  if (props.useDefaultPerPageOptions) return importedPerPage ?? FALLBACK_PER_PAGE
  return []
})

/* =========================================================
 * STATE
 * ========================================================= */
const open = ref(false)
const query = ref('')
const activeIndex = ref(-1)

const rootRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLButtonElement | null>(null)
const searchRef = ref<HTMLInputElement | null>(null)
const listRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const nativeRef = ref<HTMLSelectElement | null>(null)

const panelStyle = ref<Record<string, string>>({})

/* =========================================================
 * COMPUTED
 * ========================================================= */
const selected = computed(() => resolvedOptions.value.find((o) => String(o.value) === String(props.modelValue)) ?? null)

const hasValue = computed(() => {
  const v = props.modelValue
  return v !== null && v !== undefined && String(v).trim() !== ''
})

const describedBy = computed(() => {
  const ids = [props.error && errorId.value, props.hint && !props.error && hintId.value].filter(Boolean)
  return ids.length ? ids.join(' ') : undefined
})

const filteredOptions = computed<SelectOption[]>(() => {
  const q = query.value.trim().toLocaleLowerCase()
  if (!q) return resolvedOptions.value
  return resolvedOptions.value.filter((o) => [o.label, o.description, o.hint, o.keywords].some((v) => v?.toLocaleLowerCase().includes(q)))
})

const groupedOptions = computed(() => {
  const map = new Map<string, SelectOption[]>()
  let hasGroup = false
  for (const o of filteredOptions.value) {
    const key = o.group ?? ''
    if (key) hasGroup = true
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(o)
  }
  return hasGroup ? Array.from(map.entries()).map(([group, items]) => ({ group, items })) : [{ group: '', items: filteredOptions.value }]
})

const isFloatingActive = computed(() => props.floating && Boolean(props.label) && (hasValue.value || open.value))
const floatingLabelClass = computed(() => {
  if (isFloatingActive.value) {
    // Sesuaikan px-1 dan top agar mirip BaseInput
    return '-top-2.5 -translate-y-1/2 scale-75 px-1 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-primary-600 dark:text-primary-400'
  }
  if (!hasValue.value) return 'top-1/2 -translate-y-1/2 text-sm text-slate-400'
  return 'hidden'
})

const activeDescendant = computed(() => (open.value && activeIndex.value >= 0 ? optionId(activeIndex.value) : undefined))

const showClear = computed(() => props.clearable && hasValue.value && !props.disabled)

/* =========================================================
 * POSITION
 * ========================================================= */
function updatePanelPosition(): void {
  const trigger = triggerRef.value
  if (!trigger) return

  const rect = trigger.getBoundingClientRect()
  const spaceBelow = window.innerHeight - rect.bottom
  const panelMaxHeight = 320 // search (~48) + list max-h-60 (240) + padding
  const openUp = spaceBelow < panelMaxHeight && rect.top > panelMaxHeight

  panelStyle.value = {
    position: 'fixed',
    left: `${rect.left}px`,
    width: `${rect.width}px`,
    zIndex: '9999',
    ...(openUp ? { bottom: `${window.innerHeight - rect.top + 4}px`, top: 'auto' } : { top: `${rect.bottom + 4}px`, bottom: 'auto' }),
  }
}

/* =========================================================
 * OPEN / CLOSE
 * ========================================================= */
function openMenu(): void {
  if (props.disabled || open.value) return
  open.value = true
  query.value = ''
  const idx = filteredOptions.value.findIndex((o) => String(o.value) === String(props.modelValue))
  activeIndex.value = idx >= 0 ? idx : 0

  nextTick(() => {
    updatePanelPosition()
    if (props.searchable) searchRef.value?.focus()
    scrollActiveIntoView()
  })
}

function closeMenu(): void {
  if (!open.value) return
  open.value = false
  query.value = ''
  activeIndex.value = -1
  triggerRef.value?.focus()
}

function toggleMenu(): void {
  open.value ? closeMenu() : openMenu()
}

/* =========================================================
 * SELECT / CLEAR
 * ========================================================= */
function choose(option: SelectOption): void {
  if (option.disabled) return
  if (String(option.value) === String(props.modelValue)) {
    closeMenu()
    return
  }
  emit('update:modelValue', option.value)
  emit('change', option.value)
  closeMenu()
}

function clear(e?: Event): void {
  e?.stopPropagation()
  e?.preventDefault()
  emit('update:modelValue', null)
  emit('change', null)
  emit('clear')
  if (open.value) closeMenu()
}

function updateNative(event: Event): void {
  const raw = (event.target as HTMLSelectElement).value
  const found = resolvedOptions.value.find((o) => String(o.value) === raw)
  const value = found ? found.value : raw === '' ? null : raw
  emit('update:modelValue', value)
  emit('change', value)
}

/* =========================================================
 * KEYBOARD
 * ========================================================= */
function moveActive(dir: 1 | -1): void {
  const len = filteredOptions.value.length
  if (!len) return
  let i = activeIndex.value
  // hindari infinite loop jika semua disabled
  for (let step = 0; step < len; step++) {
    i = (i + dir + len) % len
    if (!filteredOptions.value[i]?.disabled) {
      activeIndex.value = i
      scrollActiveIntoView()
      return
    }
  }
}

function scrollActiveIntoView(): void {
  nextTick(() => {
    const el = listRef.value?.querySelector<HTMLElement>(`[data-idx="${activeIndex.value}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  })
}

function onTriggerKeydown(e: KeyboardEvent): void {
  if (props.disabled) return

  if (!open.value) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault()
      openMenu()
    }
    return
  }

  switch (e.key) {
    case 'ArrowDown':
      e.preventDefault()
      moveActive(1)
      break
    case 'ArrowUp':
      e.preventDefault()
      moveActive(-1)
      break
    case 'Home':
      e.preventDefault()
      activeIndex.value = 0
      scrollActiveIntoView()
      break
    case 'End':
      e.preventDefault()
      activeIndex.value = filteredOptions.value.length - 1
      scrollActiveIntoView()
      break
    case 'Enter': {
      e.preventDefault()
      const opt = filteredOptions.value[activeIndex.value]
      if (opt) choose(opt)
      break
    }
    case 'Escape':
      e.preventDefault()
      closeMenu()
      break
    case 'Tab':
      closeMenu()
      break
  }
}

function onSearchKeydown(e: KeyboardEvent): void {
  // stop agar tidak bocor ke parent, tapi tetap tangani navigasi
  e.stopPropagation()
  if (e.key === 'Escape') {
    e.preventDefault()
    closeMenu()
    return
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    moveActive(1)
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    moveActive(-1)
  } else if (e.key === 'Enter') {
    e.preventDefault()
    const opt = filteredOptions.value[activeIndex.value]
    if (opt) choose(opt)
  }
}

/* =========================================================
 * OUTSIDE CLICK / REPOSITION
 * ========================================================= */
function onDocMousedown(e: MouseEvent): void {
  if (!open.value) return
  const t = e.target as Node
  if (rootRef.value?.contains(t)) return
  if (panelRef.value?.contains(t)) return
  closeMenu()
}

function onScrollResize(): void {
  if (open.value) updatePanelPosition()
}

/* =========================================================
 * WATCHERS
 * ========================================================= */
watch(query, () => {
  // saat filter berubah, reset active ke item pertama yang enabled
  const first = filteredOptions.value.findIndex((o) => !o.disabled)
  activeIndex.value = first >= 0 ? first : -1
})

watch(
  () => props.disabled,
  (d) => {
    if (d) closeMenu()
  }
)

watch(
  () => props.options,
  () => {
    if (open.value) {
      const first = filteredOptions.value.findIndex((o) => !o.disabled)
      activeIndex.value = first >= 0 ? first : -1
    }
  }
)

/* =========================================================
 * LIFECYCLE
 * ========================================================= */
onMounted(() => {
  document.addEventListener('mousedown', onDocMousedown)
  window.addEventListener('scroll', onScrollResize, true)
  window.addEventListener('resize', onScrollResize)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocMousedown)
  window.removeEventListener('scroll', onScrollResize, true)
  window.removeEventListener('resize', onScrollResize)
})

function focus(): void {
  if (nativeRef.value && typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches) {
    nativeRef.value.focus()
  } else {
    triggerRef.value?.focus()
  }
}
defineExpose({ focus })
</script>

<template>
  <div ref="rootRef" class="relative w-full">
    <!-- ================================================== -->
    <!-- MOBILE: NATIVE SELECT                              -->
    <!-- ================================================== -->
    <div class="relative block md:hidden">
      <label v-if="!floating && label" :for="nativeId" class="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
        {{ label }}
        <span v-if="required" class="text-rose-500">*</span>
      </label>

      <select
        :id="nativeId"
        ref="nativeRef"
        v-bind="$attrs"
        :value="modelValue ?? ''"
        :disabled="disabled"
        :required="required"
        :aria-invalid="!!error"
        :aria-describedby="describedBy"
        class="w-full z-999 appearance-none rounded-xl border bg-white px-3.5 text-sm transition-colors outline-none focus:ring-3 disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
        <optgroup v-for="(group, gi) in groupedOptions" :key="`g-${gi}`" :label="group.group || undefined">
          <option
            v-for="option in group.items"
            :key="String(option.value)"
            :value="String(option.value)"
            :disabled="option.disabled"
            class="text-slate-800 dark:text-slate-100"
          >
            {{ option.label }}{{ option.description ? ` — ${option.description}` : '' }}
          </option>
        </optgroup>
      </select>

      <ChevronDownIcon class="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

      <label
        v-if="floating && label"
        :for="nativeId"
        class="pointer-events-none absolute left-3.5 z-10 whitespace-nowrap transition-all duration-200"
        :class="floatingLabelClass"
      >
        {{ isFloatingActive ? label : placeholder }}
        <span v-if="required" class="ml-1 text-rose-500">*</span>
      </label>
    </div>

    <!-- ================================================== -->
    <!-- DESKTOP: CUSTOM COMBOBOX                           -->
    <!-- ================================================== -->
    <div class="relative hidden md:block">
      <label v-if="!floating && label" :for="triggerId" class="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
        {{ label }}
        <span v-if="required" class="text-rose-500">*</span>
      </label>

      <!-- Trigger: div role=combobox, BUKAN button, agar clear button valid -->
      <div
        v-bind="$attrs"
        :id="triggerId"
        ref="triggerRef"
        role="combobox"
        tabindex="0"
        :aria-expanded="open"
        :aria-controls="listboxId"
        aria-haspopup="listbox"
        :aria-activedescendant="activeDescendant"
        :aria-invalid="!!error"
        :aria-describedby="describedBy"
        :aria-disabled="disabled || undefined"
        class="flex w-full items-center justify-between gap-1 rounded-xl border bg-white text-left text-sm transition-all outline-none dark:bg-slate-900"
        :class="[
          size === 'sm' ? 'px-3 py-2 text-xs' : floating ? 'px-3.5 py-3' : 'px-3.5 py-2.5',
          disabled
            ? 'cursor-not-allowed opacity-60'
            : open
              ? 'border-primary-500 ring-2 ring-primary-500/20'
              : error
                ? 'border-rose-400 hover:border-rose-500'
                : 'border-slate-300 hover:border-primary-400 dark:border-slate-700 dark:hover:border-primary-500  cursor-pointer',
        ]"
        @click="toggleMenu"
        @keydown="onTriggerKeydown"
      >
        <span class="truncate" :class="!selected ? 'text-slate-400 dark:text-slate-500' : 'font-medium text-slate-800 dark:text-slate-100'">
          {{ selected?.label ?? placeholder }}
        </span>

        <span class="flex shrink-0 items-center gap-1">
          <!-- Clear: span role=button agar tidak nested button -->
          <span
            v-if="showClear"
            role="button"
            tabindex="0"
            aria-label="Kosongkan"
            class="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 dark:hover:bg-slate-800"
            @click="clear"
            @keydown.enter.prevent="clear"
            @keydown.space.prevent="clear"
          >
            <XIcon class="h-3.5 w-3.5" />
          </span>

          <ChevronDownIcon
            class="h-4 w-4 text-slate-400 transition-transform duration-200"
            :class="{ 'rotate-180 text-primary-600': open }"
          />
        </span>
      </div>

      <!-- Floating label desktop -->
      <label
        v-if="floating && label"
        :for="triggerId"
        class="pointer-events-none absolute left-3.5 z-10 whitespace-nowrap transition-all duration-200"
        :class="floatingLabelClass"
      >
        {{ isFloatingActive ? label : placeholder }}
        <span v-if="required && isFloatingActive" class="ml-1 text-rose-500">*</span>
      </label>

      <!-- Panel -->
      <Teleport to="body">
        <Transition
          enter-active-class="transition duration-100 ease-out"
          enter-from-class="translate-y-1 scale-95 opacity-0"
          enter-to-class="translate-y-0 scale-100 opacity-100"
          leave-active-class="transition duration-75 ease-in"
          leave-from-class="translate-y-0 scale-100 opacity-100"
          leave-to-class="translate-y-1 scale-95 opacity-0"
        >
          <div
            v-if="open"
            ref="panelRef"
            :id="listboxId"
            :style="panelStyle"
            role="listbox"
            class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <!-- Search -->
            <div v-if="searchable" class="border-b border-slate-100 p-2 dark:border-slate-800">
              <div class="relative">
                <SearchIcon class="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref="searchRef"
                  v-model="query"
                  type="text"
                  :placeholder="searchPlaceholder"
                  class="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  @keydown="onSearchKeydown"
                />
              </div>
            </div>

            <!-- List -->
            <ul ref="listRef" class="custom-scrollbar max-h-60 overflow-y-auto py-1">
              <template v-for="(group, gi) in groupedOptions" :key="`g-${gi}`">
                <li
                  v-if="group.group"
                  class="px-3 pb-1 pt-2 text-[11px] font-semibold tracking-wide text-slate-400 uppercase dark:text-slate-500"
                >
                  {{ group.group }}
                </li>

                <li
                  v-for="option in group.items"
                  :id="optionId(filteredOptions.indexOf(option))"
                  :key="String(option.value)"
                  role="option"
                  :data-idx="filteredOptions.indexOf(option)"
                  :aria-selected="String(option.value) === String(modelValue)"
                  :aria-disabled="option.disabled || undefined"
                  class="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm transition-colors"
                  :class="[
                    option.disabled ? 'cursor-not-allowed text-slate-400 dark:text-slate-600' : 'text-slate-700 dark:text-slate-200',
                    filteredOptions.indexOf(option) === activeIndex && !option.disabled ? 'bg-primary-50 dark:bg-primary-500/10' : '',
                    String(option.value) === String(modelValue) ? 'font-semibold text-primary-700 dark:text-primary-400' : '',
                  ]"
                  @click="choose(option)"
                  @mousemove="!option.disabled && (activeIndex = filteredOptions.indexOf(option))"
                >
                  <div class="flex min-w-0 flex-col">
                    <span class="truncate">
                      {{ option.label }}
                      <span v-if="option.hint" class="ml-1 text-xs font-normal text-slate-400 dark:text-slate-500">
                        {{ option.hint }}
                      </span>
                    </span>
                    <span v-if="option.description" class="truncate text-xs text-slate-500 dark:text-slate-400">
                      {{ option.description }}
                    </span>
                  </div>

                  <CheckIcon
                    v-if="String(option.value) === String(modelValue)"
                    class="h-4 w-4 shrink-0 text-primary-600 dark:text-primary-400"
                  />
                </li>
              </template>

              <li v-if="!filteredOptions.length" class="px-3 py-6 text-center text-sm text-slate-400 dark:text-slate-500">
                {{ emptyText }}
              </li>
            </ul>
          </div>
        </Transition>
      </Teleport>
    </div>

    <!-- Hint -->
    <p v-if="hint && !error" :id="hintId" class="mt-1.5 text-xs text-slate-500">
      {{ hint }}
    </p>

    <!-- Error -->
    <p v-if="error" :id="errorId" role="alert" class="mt-1.5 text-xs font-medium text-rose-600">
      {{ error }}
    </p>
  </div>
</template>

<script lang="ts">
/* Ikon inline kecil untuk menghindari dependensi baru */
import { defineComponent, h } from 'vue'

const ChevronDownIcon = defineComponent({
  name: 'ChevronDownIcon',
  setup: () => () =>
    h('svg', { viewBox: '0 0 20 20', fill: 'currentColor', 'aria-hidden': 'true' }, [
      h('path', {
        'fill-rule': 'evenodd',
        d: 'M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z',
        'clip-rule': 'evenodd',
      }),
    ]),
})

const CheckIcon = defineComponent({
  name: 'CheckIcon',
  setup: () => () =>
    h('svg', { viewBox: '0 0 20 20', fill: 'currentColor', 'aria-hidden': 'true' }, [
      h('path', {
        'fill-rule': 'evenodd',
        d: 'M16.704 5.29a1 1 0 0 1 .006 1.414l-7.2 7.27a1 1 0 0 1-1.42 0L3.29 9.265a1 1 0 1 1 1.414-1.42l4.096 4.094 6.494-6.555a1 1 0 0 1 1.41.006Z',
        'clip-rule': 'evenodd',
      }),
    ]),
})

const XIcon = defineComponent({
  name: 'XIcon',
  setup: () => () =>
    h('svg', { viewBox: '0 0 20 20', fill: 'currentColor', 'aria-hidden': 'true' }, [
      h('path', {
        d: 'M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z',
      }),
    ]),
})

const SearchIcon = defineComponent({
  name: 'SearchIcon',
  setup: () => () =>
    h('svg', { viewBox: '0 0 20 20', fill: 'currentColor', 'aria-hidden': 'true' }, [
      h('path', {
        'fill-rule': 'evenodd',
        d: 'M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z',
        'clip-rule': 'evenodd',
      }),
    ]),
})

export default { components: { ChevronDownIcon, CheckIcon, XIcon, SearchIcon } }
</script>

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
