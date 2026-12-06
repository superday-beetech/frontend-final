<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

export interface SelectOption {
  label: string
  value: string | number
  disabled?: boolean
  /** untuk grouping opsional */
  group?: string
  /** teks tambahan (mis. UTC+7) */
  hint?: string
}

const props = withDefaults(
  defineProps<{
    modelValue?: string | number | null
    options: SelectOption[]
    placeholder?: string
    searchPlaceholder?: string
    disabled?: boolean
    clearable?: boolean
    /** aktifkan pencarian di dalam dropdown */
    searchable?: boolean
    /** pesan saat hasil filter kosong */
    emptyText?: string
    size?: 'sm' | 'md'
    /** id input (untuk label eksternal) */
    id?: string
  }>(),
  {
    modelValue: null,
    placeholder: '— Pilih nilai —',
    searchPlaceholder: 'Cari...',
    disabled: false,
    clearable: false,
    searchable: true,
    emptyText: 'Tidak ada hasil.',
    size: 'md',
    id: undefined,
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | number | null): void
  (e: 'change', value: string | number | null): void
}>()

/* ---------- state ---------- */
const open = ref(false)
const query = ref('')
const activeIndex = ref(-1)
const rootRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLButtonElement | null>(null)
const searchRef = ref<HTMLInputElement | null>(null)
const listRef = ref<HTMLElement | null>(null)

const uid = Math.random().toString(36).slice(2, 9)
const listboxId = computed(() => `listbox-${props.id ?? uid}`)

/* ---------- computed ---------- */
const selectedOption = computed(() => props.options.find((o) => o.value === props.modelValue) ?? null)

const hasValue = computed(() => props.modelValue !== null && props.modelValue !== undefined && props.modelValue !== '')

const filtered = computed<SelectOption[]>(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return props.options
  return props.options.filter((o) => o.label.toLowerCase().includes(q) || (o.hint?.toLowerCase().includes(q) ?? false))
})

/** Kelompokkan jika ada group (opsional) */
const grouped = computed(() => {
  const groups = new Map<string, SelectOption[]>()
  let hasGroup = false
  for (const o of filtered.value) {
    const key = o.group ?? ''
    if (key) hasGroup = true
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(o)
  }
  return hasGroup ? Array.from(groups.entries()).map(([group, items]) => ({ group, items })) : [{ group: '', items: filtered.value }]
})

/** Daftar index datar untuk navigasi keyboard */
const flatOptions = computed(() => filtered.value)

/* ---------- helpers ---------- */
function openMenu() {
  if (props.disabled || open.value) return
  open.value = true
  query.value = ''
  activeIndex.value = Math.max(
    0,
    flatOptions.value.findIndex((o) => o.value === props.modelValue)
  )
  nextTick(() => {
    if (props.searchable) searchRef.value?.focus()
    scrollActiveIntoView()
  })
}

function closeMenu() {
  open.value = false
  query.value = ''
  activeIndex.value = -1
  triggerRef.value?.focus()
}

function toggleMenu() {
  open.value ? closeMenu() : openMenu()
}

function choose(option: SelectOption) {
  if (option.disabled) return
  if (option.value === props.modelValue) {
    closeMenu()
    return
  }
  emit('update:modelValue', option.value)
  emit('change', option.value)
  closeMenu()
}

function clear(e?: Event) {
  e?.stopPropagation()
  emit('update:modelValue', null)
  emit('change', null)
}

function moveActive(dir: 1 | -1) {
  if (!flatOptions.value.length) return
  let i = activeIndex.value
  do {
    i = (i + dir + flatOptions.value.length) % flatOptions.value.length
  } while (flatOptions.value[i]?.disabled && i !== activeIndex.value)
  activeIndex.value = i
  scrollActiveIntoView()
}

function scrollActiveIntoView() {
  nextTick(() => {
    const el = listRef.value?.querySelector<HTMLElement>(`[data-idx="${activeIndex.value}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  })
}

function onKeydown(e: KeyboardEvent) {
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
      activeIndex.value = flatOptions.value.length - 1
      scrollActiveIntoView()
      break
    case 'Enter': {
      e.preventDefault()
      const opt = flatOptions.value[activeIndex.value]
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

/** klik di luar → tutup */
function onDocClick(e: MouseEvent) {
  if (!open.value) return
  if (rootRef.value && !rootRef.value.contains(e.target as Node)) closeMenu()
}

onMounted(() => document.addEventListener('mousedown', onDocClick))
onBeforeUnmount(() => document.removeEventListener('mousedown', onDocClick))

/* reset query saat opsi berubah eksternal */
watch(
  () => props.options,
  () => {
    if (open.value) query.value = ''
  }
)
</script>

<template>
  <div ref="rootRef" class="relative w-full" @keydown="onKeydown">
    <!-- TRIGGER -->
    <button
      ref="triggerRef"
      type="button"
      role="combobox"
      :id="id"
      :disabled="disabled"
      :aria-expanded="open"
      :aria-controls="listboxId"
      aria-haspopup="listbox"
      class="flex w-full items-center justify-between gap-2 rounded-lg border bg-white text-left transition-colors outline-none"
      :class="[
        size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm',
        disabled
          ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800'
          : 'cursor-pointer border-slate-300 text-slate-800 hover:border-slate-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-500',
        open ? 'border-primary-500 ring-3 ring-primary-500/20 dark:border-primary-500' : '',
      ]"
      @click="toggleMenu"
    >
      <span class="truncate" :class="!selectedOption ? 'text-slate-400 dark:text-slate-500' : ''">
        {{ selectedOption?.label ?? placeholder }}
      </span>

      <span class="flex shrink-0 items-center gap-1">
        <button
          v-if="clearable && hasValue && !disabled"
          type="button"
          class="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          aria-label="Kosongkan"
          @click="clear"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" class="h-3.5 w-3.5">
            <path
              d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z"
            />
          </svg>
        </button>

        <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4 text-slate-400 transition-transform" :class="open ? 'rotate-180' : ''">
          <path
            fill-rule="evenodd"
            d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
            clip-rule="evenodd"
          />
        </svg>
      </span>
    </button>

    <!-- DROPDOWN -->
    <Transition
      enter-active-class="transition duration-100 ease-out"
      enter-from-class="opacity-0 scale-95 -translate-y-1"
      enter-to-class="opacity-100 scale-100 translate-y-0"
      leave-active-class="transition duration-75 ease-in"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div
        v-if="open"
        class="absolute z-50 mt-1 w-full origin-top overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900"
      >
        <!-- SEARCH -->
        <div v-if="searchable" class="border-b border-slate-100 p-2 dark:border-slate-800">
          <div class="relative">
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              class="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            >
              <path
                fill-rule="evenodd"
                d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
                clip-rule="evenodd"
              />
            </svg>
            <input
              ref="searchRef"
              v-model="query"
              type="text"
              :placeholder="searchPlaceholder"
              class="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              @keydown.stop
            />
          </div>
        </div>

        <!-- LIST -->
        <ul :id="listboxId" ref="listRef" role="listbox" class="max-h-64 overflow-y-auto py-1">
          <template v-for="(group, gi) in grouped" :key="gi">
            <li
              v-if="group.group"
              class="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500"
            >
              {{ group.group }}
            </li>

            <li
              v-for="option in group.items"
              :key="String(option.value)"
              role="option"
              :data-idx="flatOptions.indexOf(option)"
              :aria-selected="option.value === modelValue"
              :aria-disabled="option.disabled"
              class="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm"
              :class="[
                option.disabled ? 'cursor-not-allowed text-slate-400 dark:text-slate-600' : 'text-slate-700 dark:text-slate-200',
                flatOptions.indexOf(option) === activeIndex ? 'bg-primary-50 dark:bg-primary-500/10' : '',
                option.value === modelValue ? 'font-semibold text-primary-700 dark:text-primary-400' : '',
              ]"
              @click="choose(option)"
              @mousemove="activeIndex = flatOptions.indexOf(option)"
            >
              <span class="truncate">
                {{ option.label }}
                <span v-if="option.hint" class="ml-1 text-xs font-normal text-slate-400 dark:text-slate-500">
                  {{ option.hint }}
                </span>
              </span>

              <svg v-if="option.value === modelValue" viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4 shrink-0 text-primary-600">
                <path
                  fill-rule="evenodd"
                  d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.2 7.27a1 1 0 0 1-1.42 0L3.29 9.265a1 1 0 1 1 1.414-1.42l4.096 4.094 6.494-6.555a1 1 0 0 1 1.41.006Z"
                  clip-rule="evenodd"
                />
              </svg>
            </li>
          </template>

          <li v-if="!flatOptions.length" class="px-3 py-6 text-center text-sm text-slate-400 dark:text-slate-500">
            {{ emptyText }}
          </li>
        </ul>
      </div>
    </Transition>
  </div>
</template>
