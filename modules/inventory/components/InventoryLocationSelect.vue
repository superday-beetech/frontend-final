<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, nextTick } from 'vue'
import { MapPin, ChevronDown, LoaderCircle, AlertCircle, Check, Search, X } from 'lucide-vue-next'
import { inventoryService } from '../services/inventoryService'
import type { InventoryLocation } from '../types/inventory'

const props = withDefaults(
  defineProps<{
    modelValue: number | null
    disabled?: boolean
    emptyLabel?: string
    compact?: boolean
    errorText?: string
    required?: boolean
    searchable?: boolean
  }>(),
  {
    disabled: false,
    compact: false,
    required: false,
    searchable: true,
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: number | null]
  loaded: [locations: InventoryLocation[]]
  error: [message: string]
}>()

const locations = ref<InventoryLocation[]>([])
const loading = ref(false)
const loadError = ref('')

const open = ref(false)
const query = ref('')
const activeIndex = ref(-1)
const rootRef = ref<HTMLElement | null>(null)
const searchRef = ref<HTMLInputElement | null>(null)

const selectId = `location-select-${Math.random().toString(36).slice(2, 8)}`
const labelId = `${selectId}-label`
const errorId = `${selectId}-error`
const listboxId = `${selectId}-listbox`

const selected = computed(() => locations.value.find((l) => Number(l.id) === Number(props.modelValue)) ?? null)

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return locations.value
  return locations.value.filter((l) => `${l.location_code} ${l.location_name} ${l.parent_location_name ?? ''}`.toLowerCase().includes(q))
})

const hasLocations = computed(() => locations.value.length > 0)
const hasError = computed(() => Boolean(loadError.value || props.errorText))
const activeError = computed(() => loadError.value || props.errorText || '')
const isDisabled = computed(() => props.disabled || loading.value)

const displayLabel = computed(() => {
  if (selected.value) {
    return `${selected.value.parent_location_name ? selected.value.parent_location_name + ' / ' : ''}${selected.value.location_code} · ${selected.value.location_name}${Number(selected.value.is_default) === 1 ? ' · Default' : ''}`
  }
  return props.emptyLabel ?? 'Semua lokasi'
})

onMounted(async () => {
  loading.value = true
  loadError.value = ''

  try {
    locations.value = await inventoryService.getLocations({ is_active: true })
    emit('loaded', locations.value)
  } catch {
    loadError.value = 'Lokasi tidak dapat dimuat.'
    emit('error', loadError.value)
  } finally {
    loading.value = false
  }

  document.addEventListener('mousedown', handleOutside)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleOutside)
})

function handleOutside(event: MouseEvent): void {
  if (!rootRef.value) return
  if (!rootRef.value.contains(event.target as Node)) {
    close()
  }
}

function toggle(): void {
  if (isDisabled.value) return
  open.value ? close() : openDropdown()
}

function openDropdown(): void {
  open.value = true
  activeIndex.value = filtered.value.findIndex((l) => Number(l.id) === Number(props.modelValue))
  nextTick(() => searchRef.value?.focus())
}

function close(): void {
  open.value = false
  query.value = ''
  activeIndex.value = -1
}

function select(location: InventoryLocation | null): void {
  emit('update:modelValue', location ? Number(location.id) : null)
  close()
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    close()
    return
  }
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (!open.value) return openDropdown()
    activeIndex.value = Math.min(activeIndex.value + 1, filtered.value.length - 1)
    scrollActiveIntoView()
    return
  }
  if (event.key === 'ArrowUp') {
    event.preventDefault()
    activeIndex.value = Math.max(activeIndex.value - 1, 0)
    scrollActiveIntoView()
    return
  }
  if (event.key === 'Enter') {
    if (!open.value) return openDropdown()
    event.preventDefault()
    const item = filtered.value[activeIndex.value]
    if (item) select(item)
  }
}

function scrollActiveIntoView(): void {
  nextTick(() => {
    const el = document.getElementById(`${selectId}-opt-${activeIndex.value}`)
    el?.scrollIntoView({ block: 'nearest' })
  })
}

watch(query, () => {
  activeIndex.value = filtered.value.length > 0 ? 0 : -1
})
</script>

<template>
  <div ref="rootRef" class="relative min-w-0 w-full">
    <label v-if="!compact" :for="selectId" :id="labelId" class="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
      Lokasi Stok
      <span v-if="required" class="text-rose-500" aria-hidden="true">*</span>
    </label>

    <!-- Trigger -->
    <button
      :id="selectId"
      type="button"
      :disabled="isDisabled"
      :aria-haspopup="'listbox'"
      :aria-expanded="open"
      :aria-controls="listboxId"
      :aria-labelledby="!compact ? labelId : undefined"
      :aria-invalid="hasError || undefined"
      :aria-describedby="hasError ? errorId : undefined"
      :title="compact ? 'Lokasi stok transaksi' : undefined"
      :class="[
        'group relative flex w-full items-center gap-2 border text-left outline-none transition-all duration-150',
        'focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15',
        'disabled:cursor-not-allowed disabled:opacity-55',
        hasError ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15' : 'border-slate-300 dark:border-slate-700',
        compact
          ? 'h-7 rounded-xl border-slate-200 bg-slate-50 py-1 pl-8 pr-8 text-xs font-semibold shadow-sm hover:border-slate-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-800'
          : 'rounded-lg bg-white px-3 py-1 text-sm dark:bg-slate-900',
      ]"
      @click="toggle"
      @keydown="onKeydown"
    >
      <MapPin
        v-if="compact"
        :size="15"
        :stroke-width="2"
        class="pointer-events-none absolute left-2.5 top-1/2 z-1 -translate-y-1/2 text-slate-500"
        aria-hidden="true"
      />

      <span class="min-w-0 flex-1 truncate" :class="selected ? 'text-slate-800 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400'">
        {{ displayLabel }}
      </span>

      <LoaderCircle
        v-if="loading"
        :size="14"
        class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 animate-spin text-slate-400"
        aria-hidden="true"
      />
      <AlertCircle
        v-else-if="hasError"
        :size="15"
        :stroke-width="2"
        class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-rose-500"
        aria-hidden="true"
      />
      <ChevronDown
        v-else
        :size="15"
        :stroke-width="2"
        class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 transition-transform duration-150"
        :class="{ 'rotate-180': open }"
        aria-hidden="true"
      />
    </button>

    <!-- Panel -->
    <transition
      enter-active-class="transition duration-100 ease-out"
      enter-from-class="opacity-0 -translate-y-1"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-75 ease-in"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 -translate-y-1"
    >
      <div
        v-if="open"
        :id="listboxId"
        role="listbox"
        :aria-labelledby="!compact ? labelId : undefined"
        class="absolute left-0 right-0 z-30 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900"
      >
        <!-- Search -->
        <div v-if="searchable && hasLocations" class="border-b border-slate-100 p-2 dark:border-slate-800">
          <div class="relative">
            <Search :size="14" class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              ref="searchRef"
              v-model="query"
              type="text"
              placeholder="Cari lokasi..."
              class="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-7 text-xs text-slate-700 outline-none placeholder:text-slate-400 focus:border-primary-400 focus:bg-white focus:ring-2 focus:ring-primary-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              @keydown="onKeydown"
            />
            <button
              v-if="query"
              type="button"
              class="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700"
              aria-label="Hapus pencarian"
              @click="query = ''"
            >
              <X :size="12" aria-hidden="true" />
            </button>
          </div>
        </div>

        <!-- Options -->
        <ul
          class="max-h-60 overflow-y-auto py-1"
          role="listbox"
          :aria-activedescendant="activeIndex >= 0 ? `${selectId}-opt-${activeIndex}` : undefined"
        >
          <!-- None option -->
          <li
            role="option"
            :aria-selected="props.modelValue === null"
            class="flex cursor-pointer items-center gap-2 px-3 py-2 text-xs transition-colors"
            :class="
              props.modelValue === null
                ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
            "
            @click="select(null)"
          >
            <Check :size="13" :class="props.modelValue === null ? 'opacity-100' : 'opacity-0'" aria-hidden="true" />
            <span class="truncate">{{ props.emptyLabel ?? 'Semua lokasi' }}</span>
          </li>

          <!-- Empty -->
          <li v-if="!filtered.length" class="px-3 py-4 text-center text-xs text-slate-400">Tidak ada lokasi cocok.</li>

          <!-- Items -->
          <li
            v-for="(location, index) in filtered"
            :id="`${selectId}-opt-${index}`"
            :key="location.id"
            role="option"
            :aria-selected="Number(location.id) === Number(props.modelValue)"
            class="flex cursor-pointer items-center gap-2 px-3 py-2 text-xs transition-colors"
            :class="[
              Number(location.id) === Number(props.modelValue)
                ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
                : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800',
              index === activeIndex ? 'ring-1 ring-inset ring-primary-400/40' : '',
            ]"
            @mouseenter="activeIndex = index"
            @click="select(location)"
          >
            <Check :size="13" :class="Number(location.id) === Number(props.modelValue) ? 'opacity-100' : 'opacity-0'" aria-hidden="true" />
            <span class="min-w-0 flex-1 truncate">
              {{ location.parent_location_name ? location.parent_location_name + ' / ' : '' }}{{ location.location_code }} · {{ location.location_name }}
            </span>
            <span
              v-if="Number(location.is_default) === 1"
              class="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400"
            >
              Default
            </span>
          </li>
        </ul>
      </div>
    </transition>

    <!-- Empty state hint -->
    <p v-if="!loading && !hasError && !hasLocations" class="mt-1 text-xs text-slate-500 dark:text-slate-400">Belum ada lokasi aktif.</p>

    <!-- Error -->
    <p v-if="hasError" :id="errorId" class="mt-1 flex items-center gap-1 text-xs text-rose-600" role="alert">
      <AlertCircle :size="12" :stroke-width="2" aria-hidden="true" />
      {{ activeError }}
    </p>
  </div>
</template>
