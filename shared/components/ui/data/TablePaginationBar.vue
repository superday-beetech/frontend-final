<script setup lang="ts">
import { computed } from 'vue'

import BasePagination from './BasePagination.vue'

const props = withDefaults(
  defineProps<{
    currentPage: number
    totalPages: number
    totalItems: number
    perPage: number
    loading?: boolean
    itemLabel?: string
    perPageOptions?: { label: string; value: number }[]
  }>(),
  {
    loading: false,
    itemLabel: 'data',
    perPageOptions: () => [
      { label: '10', value: 10 },
      { label: '25', value: 25 },
      { label: '50', value: 50 },
      { label: '100', value: 100 },
    ],
  }
)

const emit = defineEmits<{
  'update:page': [page: number]
  'update:perPage': [value: number]
}>()

// ==================================================
// Derived
// ==================================================

const safeTotalItems = computed(() => Math.max(0, Math.floor(props.totalItems)))
const safePerPage = computed(() => Math.max(1, Math.floor(props.perPage)))
const safeTotalPages = computed(() => Math.max(0, Math.floor(props.totalPages)))
const safeCurrentPage = computed(() => {
  if (safeTotalPages.value === 0) return 1
  return Math.min(Math.max(1, Math.floor(props.currentPage)), safeTotalPages.value)
})

const showPagination = computed(() => safeTotalItems.value > 0)

const startItem = computed(() => {
  if (safeTotalItems.value === 0) return 0
  return (safeCurrentPage.value - 1) * safePerPage.value + 1
})

const endItem = computed(() => {
  if (safeTotalItems.value === 0) return 0
  return Math.min(safeCurrentPage.value * safePerPage.value, safeTotalItems.value)
})

// ==================================================
// Handlers
// ==================================================

function onPerPageChange(event: Event): void {
  const value = Number((event.target as HTMLSelectElement).value)

  if (!Number.isInteger(value) || value < 1) return
  if (value === safePerPage.value) return

  emit('update:perPage', value)
}
</script>

<template>
  <div
    v-if="showPagination"
    class="flex flex-col items-start justify-between gap-4 border-t border-slate-200 pt-4 dark:border-slate-800 sm:flex-row sm:items-center"
  >
    <!-- Kiri: info range + per-page -->
    <div class="flex flex-wrap items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
      <p class="whitespace-nowrap">
        Menampilkan
        <span class="font-semibold text-slate-900 dark:text-white">{{ startItem }}</span>
        &ndash;
        <span class="font-semibold text-slate-900 dark:text-white">{{ endItem }}</span>
        dari
        <span class="font-semibold text-slate-900 dark:text-white">{{ safeTotalItems }}</span>
        {{ itemLabel }}
      </p>

      <label class="inline-flex items-center gap-1.5">
        <span class="sr-only">Baris per halaman</span>
        <select
          :value="safePerPage"
          :disabled="loading"
          class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          @change="onPerPageChange"
        >
          <option v-for="opt in perPageOptions" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
        <span>per halaman</span>
      </label>
    </div>

    <!-- Kanan: navigasi halaman -->
    <BasePagination
      :current-page="safeCurrentPage"
      :total-pages="safeTotalPages"
      :loading="loading"
      @update:page="(page) => emit('update:page', page)"
    />
  </div>
</template>
