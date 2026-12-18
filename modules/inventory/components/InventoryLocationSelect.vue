<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { MapPin, ChevronDown, LoaderCircle } from 'lucide-vue-next'
import { inventoryService } from '../services/inventoryService'
import type { InventoryLocation } from '../types/inventory'

withDefaults(defineProps<{
  modelValue: number | null
  disabled?: boolean
  emptyLabel?: string
  compact?: boolean
}>(), {
  disabled: false,
  compact: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: number | null]
}>()

const locations = ref<InventoryLocation[]>([])
const loading = ref(false)
const error = ref('')

onMounted(async () => {
  loading.value = true

  try {
    locations.value = await inventoryService.getLocations({ is_active: true })
  } catch {
    error.value = 'Lokasi tidak dapat dimuat.'
  } finally {
    loading.value = false
  }
})

function updateLocation(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  emit('update:modelValue', value ? Number(value) : null)
}
</script>

<template>
  <div class="min-w-0 w-full">
    <label
      v-if="!compact"
      class="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
    >
      Lokasi Stok
    </label>

    <div class="relative min-w-0">
      <MapPin
        v-if="compact"
        :size="15"
        :stroke-width="2"
        class="pointer-events-none absolute left-2.5 top-1/2 z-[1] -translate-y-1/2 text-slate-500 transition-colors"
      />

      <select
        :value="modelValue ?? ''"
        :disabled="disabled || loading"
        :aria-label="compact ? 'Pilih lokasi stok' : 'Lokasi stok'"
        :title="compact ? 'Lokasi stok transaksi' : undefined"
        :class="[
          'block w-full appearance-none border text-sm text-slate-800 outline-none transition-all duration-150',
          'focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15',
          'disabled:cursor-not-allowed disabled:opacity-55',
          'dark:text-slate-100',
          compact
            ? 'h-9 rounded-lg border-slate-200 bg-slate-50 py-1 pl-8 pr-8 text-xs font-semibold shadow-sm hover:border-slate-300 hover:bg-white focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-800'
            : 'rounded-lg border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900',
        ]"
        @change="updateLocation"
      >
        <option value="">
          {{ emptyLabel ?? 'Semua lokasi' }}
        </option>

        <option v-for="location in locations" :key="location.id" :value="location.id">
          {{ location.location_name }}{{ Number(location.is_default) === 1 ? ' · Default' : '' }}
        </option>
      </select>

      <LoaderCircle
        v-if="loading"
        :size="14"
        class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 animate-spin text-slate-400"
      />
      <ChevronDown
        v-else
        :size="15"
        :stroke-width="2"
        class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
      />
    </div>

    <p v-if="error" class="mt-1 text-xs text-rose-600">
      {{ error }}
    </p>
  </div>
</template>
