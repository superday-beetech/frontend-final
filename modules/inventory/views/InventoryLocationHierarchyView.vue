<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { GitBranch, RefreshCw, Warehouse, MapPin, Layers3, Box } from 'lucide-vue-next'
import { useInventoryLocation } from '../composables/useInventoryLocation'
import type { InventoryLocation } from '../types/inventory'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'

interface LocationNode {
  location: InventoryLocation
  children: LocationNode[]
}

const toast = useToast()
const { locations, loading, error, load } = useInventoryLocation()

function buildTree(items: InventoryLocation[]): LocationNode[] {
  const nodes = new Map<number, LocationNode>()
  const roots: LocationNode[] = []

  for (const location of items) {
    nodes.set(Number(location.id), { location, children: [] })
  }

  for (const node of nodes.values()) {
    const parentId = node.location.parent_location_id == null
      ? null
      : Number(node.location.parent_location_id)
    const parent = parentId == null ? undefined : nodes.get(parentId)

    // Orphaned parent references remain visible as root nodes rather than disappearing.
    if (parent && parent !== node) parent.children.push(node)
    else roots.push(node)
  }

  return roots
}

const tree = computed(() => buildTree(locations.value))
const totalLocations = computed(() => locations.value.length)
const rootLocations = computed(() => tree.value.length)

function typeLabel(type: string): string {
  const labels: Record<string, string> = {
    warehouse: 'Gudang',
    store: 'Toko',
    zone: 'Zona',
    aisle: 'Lorong',
    rack: 'Rak',
    bin: 'Bin / Slot',
    transit: 'Transit',
    other: 'Lainnya',
  }
  return labels[type] ?? type
}

function typeIcon(type: string) {
  if (type === 'warehouse' || type === 'store') return Warehouse
  if (type === 'zone' || type === 'aisle') return Layers3
  if (type === 'rack' || type === 'bin') return Box
  return MapPin
}

async function refresh(): Promise<void> {
  try {
    await load()
  } catch (cause) {
    toast.error(getApiErrorMessage(cause))
  }
}

onMounted(() => { void refresh() })
</script>

<template>
  <section class="space-y-5">
    <header class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <div class="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary-600">
          <GitBranch class="size-4" /> Inventory / Warehouse Management
        </div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white">Location Hierarchy</h1>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Struktur gudang, toko, zona, lorong, rak, dan bin berdasarkan lokasi induk.
        </p>
      </div>
      <button
        type="button"
        class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        :disabled="loading"
        @click="refresh"
      >
        <RefreshCw class="size-4" :class="{ 'animate-spin': loading }" />
        Muat ulang
      </button>
    </header>

    <div class="grid gap-3 sm:grid-cols-2">
      <article class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-sm text-slate-500">Total lokasi aktif</p>
        <p class="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">{{ totalLocations }}</p>
      </article>
      <article class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-sm text-slate-500">Lokasi tingkat teratas</p>
        <p class="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">{{ rootLocations }}</p>
      </article>
    </div>

    <div v-if="error" class="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
      {{ error }}
    </div>

    <section class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="mb-4 flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div>
          <h2 class="font-semibold text-slate-900 dark:text-white">Struktur lokasi</h2>
          <p class="text-xs text-slate-500">Relasi induk-anak mengikuti parent_location_id dari API.</p>
        </div>
      </div>

      <div v-if="loading" class="py-10 text-center text-sm text-slate-500">Memuat struktur lokasi...</div>
      <div v-else-if="!tree.length" class="py-10 text-center text-sm text-slate-500">
        Belum ada lokasi persediaan. Tambahkan gudang atau lokasi melalui menu Warehouse.
      </div>

      <ul v-else class="space-y-2">
        <li v-for="root in tree" :key="root.location.id">
          <div class="flex items-start gap-3 rounded-lg border border-slate-200 px-3 py-3 dark:border-slate-800">
            <component :is="typeIcon(root.location.location_type)" class="mt-0.5 size-4 shrink-0 text-primary-600" />
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-semibold text-slate-900 dark:text-white">{{ root.location.location_name }}</span>
                <span class="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">{{ typeLabel(root.location.location_type) }}</span>
                <span v-if="Number(root.location.is_default) === 1" class="rounded-md bg-primary-50 px-2 py-0.5 text-xs text-primary-700 dark:bg-primary-400/10 dark:text-primary-300">Default</span>
                <span v-if="Number(root.location.is_active) !== 1" class="rounded-md bg-amber-50 px-2 py-0.5 text-xs text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">Nonaktif</span>
              </div>
              <p class="mt-0.5 text-xs text-slate-500">{{ root.location.location_code }}</p>
            </div>
          </div>
          <ul v-if="root.children.length" class="ml-5 mt-2 space-y-2 border-l border-slate-200 pl-4 dark:border-slate-700">
            <li v-for="child in root.children" :key="child.location.id">
              <div class="flex items-start gap-3 rounded-lg border border-slate-100 px-3 py-2.5 dark:border-slate-800">
                <component :is="typeIcon(child.location.location_type)" class="mt-0.5 size-4 shrink-0 text-slate-500" />
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-sm font-medium text-slate-900 dark:text-white">{{ child.location.location_name }}</span>
                    <span class="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">{{ typeLabel(child.location.location_type) }}</span>
                    <span v-if="Number(child.location.is_active) !== 1" class="text-xs text-amber-600">Nonaktif</span>
                  </div>
                  <p class="mt-0.5 text-xs text-slate-500">{{ child.location.location_code }}</p>
                  <ul v-if="child.children.length" class="ml-2 mt-2 space-y-2 border-l border-slate-200 pl-4 dark:border-slate-700">
                    <li v-for="leaf in child.children" :key="leaf.location.id" class="flex items-start gap-2 py-1">
                      <component :is="typeIcon(leaf.location.location_type)" class="mt-0.5 size-4 shrink-0 text-slate-500" />
                      <div class="min-w-0">
                        <p class="text-sm font-medium text-slate-800 dark:text-slate-200">{{ leaf.location.location_name }}</p>
                        <p class="text-xs text-slate-500">{{ leaf.location.location_code }} · {{ typeLabel(leaf.location.location_type) }}</p>
                      </div>
                    </li>
                  </ul>
                </div>
              </div>
            </li>
          </ul>
        </li>
      </ul>
    </section>
  </section>
</template>
