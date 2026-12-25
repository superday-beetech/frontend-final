<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { navigationApi } from '../api/navigation.api'
import type { RouteRegistryRecord } from '../types/navigation'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseBadge from '@/shared/components/ui/feedback/BaseBadge.vue'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useToast } from '@/shared/composables/useToast'
import { RefreshCw, Search, ShieldCheck, ShieldOff, Trash2 } from '@lucide/vue'

const props = defineProps<{ onSaved?: () => void | Promise<void> }>()
const { confirm } = useConfirm()
const toast = useToast()
const records = ref<RouteRegistryRecord[]>([])
const loading = ref(false)
const savingId = ref<number | null>(null)
const scanning = ref(false)
const keyword = ref('')

function flag(value: unknown): boolean {
  return value === true || ['1', 'true', 'on'].includes(String(value).toLowerCase())
}

const filteredRecords = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  if (!q) return records.value
  return records.value.filter((row) =>
    [row.module, row.controller, row.method, row.endpoint, row.scan_status]
      .some((value) => String(value ?? '').toLowerCase().includes(q)),
  )
})

const stats = computed(() => ({
  total: records.value.length,
  active: records.value.filter((row) => flag(row.is_routable) && flag(row.is_allowed)).length,
  missing: records.value.filter((row) => row.scan_status === 'missing').length,
}))

async function load() {
  loading.value = true
  try {
    const preview = await navigationApi.previewRegistry()
    records.value = preview.registry ?? []
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal memuat Route Registry.')
  } finally {
    loading.value = false
  }
}

async function scan() {
  if (scanning.value) return
  scanning.value = true
  try {
    records.value = await navigationApi.scanRouteRegistry()
    toast.success('Pemindaian route selesai. Route baru dan perubahan status telah disinkronkan.')
    await props.onSaved?.()
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Pemindaian Route Registry gagal.')
  } finally {
    scanning.value = false
  }
}

async function updatePolicy(row: RouteRegistryRecord, nextRoutable: boolean, nextAllowed: boolean) {
  if (savingId.value !== null) return
  savingId.value = row.id
  try {
    await navigationApi.updateRouteRegistry({
      id: row.id,
      is_routable: nextRoutable,
      is_allowed: nextRoutable && nextAllowed,
    })
    row.is_routable = nextRoutable
    row.is_allowed = nextRoutable && nextAllowed
    toast.success('Kebijakan route berhasil diperbarui.')
    await props.onSaved?.()
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal memperbarui kebijakan route.')
    await load()
  } finally {
    savingId.value = null
  }
}

async function remove(row: RouteRegistryRecord) {
  if (row.scan_status !== 'missing') {
    toast.error('Route yang masih terdeteksi tidak dapat dihapus.')
    return
  }
  const accepted = await confirm({
    title: 'Hapus Route Registry',
    message: `Hapus ${row.endpoint}? Hanya route yang sudah tidak ditemukan dan tidak memiliki relasi yang dapat dihapus.`,
    confirmText: 'Hapus Route',
    variant: 'danger',
  })
  if (!accepted || savingId.value !== null) return
  savingId.value = row.id
  try {
    await navigationApi.deleteRouteRegistry(row.id)
    records.value = records.value.filter((item) => item.id !== row.id)
    toast.success('Route Registry berhasil dihapus.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Route Registry gagal dihapus.')
  } finally {
    savingId.value = null
  }
}

onMounted(load)
</script>

<template>
  <div class="w-full space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h3 class="text-base font-semibold text-slate-900 dark:text-white">Kelola Route Registry</h3>
        <p class="mt-0.5 text-xs text-slate-500">Identitas endpoint mengikuti hasil pemindaian controller. Atur status routing dan persetujuan akses di sini.</p>
      </div>
      <div class="flex gap-2">
        <BaseButton variant="secondary" size="sm" :disabled="loading || scanning" @click="load">
          <RefreshCw class="h-3.5 w-3.5" /> Muat Ulang
        </BaseButton>
        <BaseButton variant="primary" size="sm" :disabled="loading || scanning" :loading="scanning" @click="scan">
          <RefreshCw class="h-3.5 w-3.5" /> {{ scanning ? 'Memindai...' : 'Scan / Tambah Route' }}
        </BaseButton>
      </div>
    </div>

    <div class="grid grid-cols-3 gap-2">
      <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center dark:border-slate-700 dark:bg-slate-800/50">
        <p class="text-xl font-bold text-slate-900 dark:text-white">{{ stats.total }}</p>
        <p class="text-[11px] text-slate-500">Total route</p>
      </div>
      <div class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center dark:border-emerald-900 dark:bg-emerald-900/20">
        <p class="text-xl font-bold text-emerald-700 dark:text-emerald-300">{{ stats.active }}</p>
        <p class="text-[11px] text-emerald-700 dark:text-emerald-300">Diizinkan</p>
      </div>
      <div class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center dark:border-amber-900 dark:bg-amber-900/20">
        <p class="text-xl font-bold text-amber-700 dark:text-amber-300">{{ stats.missing }}</p>
        <p class="text-[11px] text-amber-700 dark:text-amber-300">Tidak ditemukan</p>
      </div>
    </div>

    <div class="relative">
      <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input v-model="keyword" type="search" placeholder="Cari module, controller, method, endpoint..." class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
    </div>

    <div v-if="loading" class="py-10 text-center text-sm text-slate-500">Memuat Route Registry...</div>
    <div v-else class="max-h-[58vh] overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
      <table class="w-full min-w-[850px] text-left text-sm">
        <thead class="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800">
          <tr>
            <th class="px-3 py-3">Endpoint</th>
            <th class="px-3 py-3">Scan</th>
            <th class="px-3 py-3 text-center">Routable</th>
            <th class="px-3 py-3 text-center">Allowed</th>
            <th class="px-3 py-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
          <tr v-for="row in filteredRecords" :key="row.id">
            <td class="px-3 py-3">
              <div class="font-semibold text-slate-900 dark:text-white">{{ row.endpoint }}</div>
              <div class="mt-0.5 text-xs text-slate-500">{{ row.module }} · ID {{ row.id }}</div>
            </td>
            <td class="px-3 py-3">
              <BaseBadge :variant="row.scan_status === 'missing' ? 'warning' : row.scan_status === 'new' ? 'neutral' : 'success'">{{ row.scan_status }}</BaseBadge>
            </td>
            <td class="px-3 py-3 text-center">
              <button type="button" :disabled="savingId === row.id || !flag(row.is_discovered)" class="rounded-lg px-3 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40" :class="flag(row.is_routable) ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'" @click="updatePolicy(row, !flag(row.is_routable), flag(row.is_allowed))">{{ flag(row.is_routable) ? 'Aktif' : 'Nonaktif' }}</button>
            </td>
            <td class="px-3 py-3 text-center">
              <button type="button" :disabled="savingId === row.id || !flag(row.is_routable) || !flag(row.is_discovered)" class="rounded-lg px-3 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40" :class="flag(row.is_allowed) ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'" @click="updatePolicy(row, true, !flag(row.is_allowed))">{{ flag(row.is_allowed) ? 'Diizinkan' : 'Ditolak' }}</button>
            </td>
            <td class="px-3 py-3 text-right">
              <BaseButton v-if="row.scan_status === 'missing'" variant="danger" size="sm" :disabled="savingId === row.id" @click="remove(row)">
                <Trash2 class="h-3.5 w-3.5" /> Hapus
              </BaseButton>
              <span v-else class="text-xs text-slate-400">Dilindungi scanner</span>
            </td>
          </tr>
          <tr v-if="filteredRecords.length === 0">
            <td colspan="5" class="px-4 py-10 text-center text-sm text-slate-500">Tidak ada route yang cocok dengan pencarian.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <p class="text-xs leading-relaxed text-slate-500">
      Route baru dibuat melalui scan controller, bukan input endpoint bebas. Route yang masih ditemukan tidak dapat dihapus. Route yang hilang hanya dapat dihapus jika tidak lagi dipakai oleh relasi menu atau permission.
    </p>
  </div>
</template>
