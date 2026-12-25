<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { routeRegistryApi, type RouteRegistryItem, type RouteRegistryRecord, type RouteRegistryPagination } from '../api/route-registry.api'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useToast } from '@/shared/composables/useToast'
import { ChevronLeft, ChevronRight, Database, Plus, RefreshCw, Search, Shield, Trash2, Check, Ban } from '@lucide/vue'

type Tab = 'registered' | 'scan'
const { confirm } = useConfirm()
const toast = useToast()

const tab = ref<Tab>('registered')
const rows = ref<RouteRegistryItem[]>([])
const loading = ref(false)
const scanning = ref(false)
const busy = ref(false)
const search = ref('')
const page = ref(1)
const perPage = 25
const selected = ref<string[]>([])
const pagination = ref<RouteRegistryPagination>({
  page: 1,
  perPage,
  total: 0,
  totalPages: 1,
  hasPrev: false,
  hasNext: false,
})

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'userMessage' in error && typeof error.userMessage === 'string') {
    return error.userMessage
  }
  return error instanceof Error ? error.message : 'Terjadi kesalahan saat memproses Route Registry.'
}

function isOn(value: unknown): boolean {
  return value === true || Number(value) === 1 || String(value).toLowerCase() === 'true'
}

function registryOf(item: RouteRegistryItem): RouteRegistryRecord | null {
  return item.registry
}

const newRows = computed(() => rows.value.filter((item) => item.state === 'new' || !item.registry))
const selectedRows = computed(() => rows.value.filter((item) => selected.value.includes(item.endpoint)))
const selectedNew = computed(() => selectedRows.value.filter((item) => !item.registry))
const selectedRegistered = computed(() => selectedRows.value.filter((item) => !!item.registry))
const selectableRows = computed(() => tab.value === 'scan'
  ? rows.value
  : rows.value.filter((item) => !!item.registry))
const totalRegistered = computed(() => tab.value === 'registered'
  ? pagination.value.total
  : rows.value.filter((item) => item.registry).length)
const totalNew = computed(() => tab.value === 'scan' ? newRows.value.length : 0)
const verbOptions = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']
const verbEditorOpen = ref(false)
const verbEditorLoading = ref(false)
const verbSaving = ref(false)
const verbEndpoint = ref('')
const verbRouteId = ref<number | null>(null)
const verbSelection = ref<string[]>([])

const permissionEditorOpen = ref(false)
const permissionEditorLoading = ref(false)
const permissionSaving = ref(false)
const permissionEndpoint = ref('')
const permissionRouteId = ref<number | null>(null)
const permissionText = ref('')

function setTab(next: Tab) {
  if (tab.value === next) return
  tab.value = next
  selected.value = []
  if (next === 'scan') void runScan()
  else {
    page.value = 1
    void loadRegistered()
  }
}

async function loadRegistered() {
  loading.value = true
  try {
    const result = await routeRegistryApi.registered(page.value, perPage, search.value.trim())
    rows.value = result.items ?? []
    pagination.value = result.pagination ?? pagination.value
    page.value = pagination.value.page
    selected.value = []
  } catch (error) {
    toast.error('Gagal memuat Route Registry', errorMessage(error))
  } finally {
    loading.value = false
  }
}

async function runScan() {
  if (scanning.value) return
  scanning.value = true
  try {
    const result = await routeRegistryApi.scan()
    rows.value = result.items ?? []
    selected.value = []
    toast.success('Pemindaian selesai', `${result.total ?? rows.value.length} endpoint ditemukan. Database belum diubah.`)
  } catch (error) {
    toast.error('Pemindaian gagal', errorMessage(error))
  } finally {
    scanning.value = false
  }
}

function toggleSelected(endpoint: string, checked: boolean) {
  selected.value = checked
    ? [...new Set([...selected.value, endpoint])]
    : selected.value.filter((value) => value !== endpoint)
}

function selectAll(checked: boolean) {
  selected.value = checked ? selectableRows.value.map((item) => item.endpoint) : []
}

async function applyAction(action: 'insert' | 'update' | 'delete') {
  const items = action === 'insert' ? selectedNew.value : selectedRegistered.value
  if (items.length === 0 || busy.value) return

  const accepted = await confirm({
    title: action === 'insert' ? 'Daftarkan endpoint' : action === 'update' ? 'Perbarui endpoint' : 'Hapus endpoint',
    message: action === 'delete'
      ? `Hapus ${items.length} endpoint terpilih beserta relasi permission, HTTP verb, dan sinkronisasi menu yang terkait? Tindakan ini tidak dapat dibatalkan.`
      : `Lanjutkan ${action === 'insert' ? 'mendaftarkan' : 'memperbarui'} ${items.length} endpoint berdasarkan hasil scanner server?`,
    confirmText: action === 'delete' ? 'Hapus Endpoint' : 'Ya, Lanjutkan',
    variant: action === 'delete' ? 'danger' : 'primary',
  })
  if (!accepted) return

  busy.value = true
  try {
    const result = await routeRegistryApi.apply(action, items.map((item) => item.endpoint))
    toast.success('Route Registry berhasil diproses', JSON.stringify(result))
    selected.value = []
    if (action === 'delete' || (action === 'update' && tab.value === 'registered')) await loadRegistered()
    else await runScan()
  } catch (error) {
    toast.error('Aksi Route Registry gagal', errorMessage(error))
  } finally {
    busy.value = false
  }
}

async function bulkChangeStatus(field: 'routable' | 'allowed', value: boolean) {
  const items = selectedRegistered.value.filter((item) => {
    const record = item.registry
    if (!record) return false
    if (field === 'allowed' && value && !isOn(record.is_routable)) return false
    return isOn(field === 'routable' ? record.is_routable : record.is_allowed) !== value
  })
  if (!items.length || busy.value) return

  const skipped = selectedRegistered.value.length - items.length
  const accepted = await confirm({
    title: value ? 'Aktifkan status endpoint' : 'Nonaktifkan status endpoint',
    message: `${value ? 'Aktifkan' : 'Nonaktifkan'} ${field === 'routable' ? 'Routable' : 'Allowed'} untuk ${items.length} endpoint?${skipped ? ` ${skipped} endpoint dilewati karena statusnya sudah sesuai atau Routable belum aktif.` : ''}`,
    confirmText: value ? 'Aktifkan' : 'Nonaktifkan',
    variant: value ? 'primary' : 'danger',
  })
  if (!accepted) return

  busy.value = true
  let succeeded = 0
  const failed: string[] = []
  try {
    for (const item of items) {
      const record = item.registry
      if (!record) continue
      try {
        if (field === 'routable' && !value && isOn(record.is_allowed)) {
          await routeRegistryApi.updateStatus(record.id, 'allowed', false)
          record.is_allowed = 0
        }
        await routeRegistryApi.updateStatus(record.id, field, value)
        if (field === 'routable') record.is_routable = value ? 1 : 0
        else record.is_allowed = value ? 1 : 0
        succeeded++
      } catch {
        failed.push(item.endpoint)
      }
    }
    if (failed.length) {
      toast.warning('Sebagian status gagal diperbarui', `${succeeded} berhasil, ${failed.length} gagal: ${failed.slice(0, 3).join(', ')}`)
      await loadRegistered()
    } else {
      toast.success('Status endpoint diperbarui', `${succeeded} endpoint berhasil diproses.`)
    }
  } finally {
    busy.value = false
  }
}

async function applySingleAction(action: 'update' | 'delete', item: RouteRegistryItem) {
  if (!item.registry || busy.value) return
  const accepted = await confirm({
    title: action === 'update' ? 'Perbarui endpoint dari scanner' : 'Hapus endpoint',
    message: action === 'update'
      ? `Perbarui identitas dan metadata ${item.endpoint} berdasarkan hasil scan server?`
      : `Hapus ${item.endpoint} beserta relasi permission, HTTP verb, dan sinkronisasi menu yang terkait?`,
    confirmText: action === 'update' ? 'Perbarui' : 'Hapus',
    variant: action === 'delete' ? 'danger' : 'primary',
  })
  if (!accepted) return
  busy.value = true
  try {
    const result = await routeRegistryApi.apply(action, [item.endpoint])
    toast.success(action === 'update' ? 'Endpoint diperbarui' : 'Endpoint dihapus', JSON.stringify(result))
    selected.value = []
    await loadRegistered()
  } catch (error) {
    toast.error('Aksi Route Registry gagal', errorMessage(error))
  } finally {
    busy.value = false
  }
}

async function openVerbEditor(item: RouteRegistryItem) {
  if (!item.registry || busy.value || verbEditorLoading.value) return
  verbEditorOpen.value = true
  verbEditorLoading.value = true
  verbEndpoint.value = item.endpoint
  verbRouteId.value = item.registry.id
  verbSelection.value = []
  try {
    const result = await routeRegistryApi.getVerbs(item.registry.id)
    verbSelection.value = (result.verbs ?? []).filter((verb) => verbOptions.includes(verb))
  } catch (error) {
    verbEditorOpen.value = false
    toast.error('Gagal memuat HTTP verb', errorMessage(error))
  } finally {
    verbEditorLoading.value = false
  }
}

async function saveVerbEditor() {
  if (!verbEndpoint.value || verbSaving.value || !verbRouteId.value) return
  verbSaving.value = true
  try {
    const result = await routeRegistryApi.saveVerbs(verbEndpoint.value, verbSelection.value)
    const row = rows.value.find((item) => item.registry?.id === verbRouteId.value)
    if (row?.registry) row.registry.verbs = [...verbSelection.value]
    toast.success('HTTP verb disimpan', `${verbSelection.value.length} verb aktif untuk ${verbEndpoint.value}.`)
    verbEditorOpen.value = false
  } catch (error) {
    toast.error('Gagal menyimpan HTTP verb', errorMessage(error))
  } finally {
    verbSaving.value = false
  }
}

async function openPermissionEditor(item: RouteRegistryItem) {
  if (!item.registry || busy.value || permissionEditorLoading.value) return
  permissionEditorOpen.value = true
  permissionEditorLoading.value = true
  permissionEndpoint.value = item.endpoint
  permissionRouteId.value = item.registry.id
  permissionText.value = (item.registry.permissions ?? []).join('\\n')
  permissionEditorLoading.value = false
}

async function savePermissionEditor() {
  if (!permissionEndpoint.value || !permissionRouteId.value || permissionSaving.value) return
  const permissions = [...new Set(permissionText.value
    .split(/[\\n,;]+/)
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean))]
  if (!permissions.length) {
    toast.warning('Permission wajib diisi', 'Setiap endpoint harus memiliki minimal satu permission agar akses tetap fail-closed.')
    return
  }

  permissionSaving.value = true
  try {
    await routeRegistryApi.savePermissions(permissionEndpoint.value, permissions)
    const row = rows.value.find((item) => item.registry?.id === permissionRouteId.value)
    if (row?.registry) row.registry.permissions = permissions
    toast.success('Route permission disimpan', `${permissions.length} permission aktif untuk ${permissionEndpoint.value}.`)
    permissionEditorOpen.value = false
  } catch (error) {
    toast.error('Gagal menyimpan route permission', errorMessage(error))
  } finally {
    permissionSaving.value = false
  }
}

async function applyScanRow(action: 'insert' | 'update', item: RouteRegistryItem) {
  if (busy.value) return
  const accepted = await confirm({
    title: action === 'insert' ? 'Daftarkan endpoint' : 'Perbarui endpoint',
    message: `${action === 'insert' ? 'Daftarkan' : 'Perbarui'} ${item.endpoint} berdasarkan hasil scanner server?`,
    confirmText: action === 'insert' ? 'Daftarkan' : 'Perbarui',
    variant: 'primary',
  })
  if (!accepted) return
  busy.value = true
  try {
    const result = await routeRegistryApi.apply(action, [item.endpoint])
    toast.success(action === 'insert' ? 'Endpoint didaftarkan' : 'Endpoint diperbarui', JSON.stringify(result))
    selected.value = []
    await runScan()
  } catch (error) {
    toast.error('Aksi scan gagal', errorMessage(error))
  } finally {
    busy.value = false
  }
}

async function changeStatus(item: RouteRegistryItem, field: 'routable' | 'allowed', value: boolean) {
  const record = registryOf(item)
  if (!record || busy.value) return
  if (field === 'allowed' && value && !isOn(record.is_routable)) {
    toast.warning('Aktifkan Routable terlebih dahulu', 'Endpoint yang tidak routable tidak dapat diizinkan.')
    return
  }

  busy.value = true
  try {
    if (field === 'routable' && !value && isOn(record.is_allowed)) {
      await routeRegistryApi.updateStatus(record.id, 'allowed', false)
      record.is_allowed = 0
    }
    await routeRegistryApi.updateStatus(record.id, field, value)
    if (field === 'routable') record.is_routable = value ? 1 : 0
    else record.is_allowed = value ? 1 : 0
    toast.success('Status endpoint diperbarui')
  } catch (error) {
    toast.error('Gagal memperbarui status', errorMessage(error))
    if (tab.value === 'registered') await loadRegistered()
    else await runScan()
  } finally {
    busy.value = false
  }
}

function goToPage(next: number) {
  if (next < 1 || next > pagination.value.totalPages || loading.value) return
  page.value = next
  void loadRegistered()
}

onMounted(loadRegistered)
</script>

<template>
  <div class="space-y-5">
    <header class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <div class="flex items-center gap-2">
          <div class="grid h-10 w-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
            <Database class="h-5 w-5" />
          </div>
          <div>
            <h1 class="text-xl font-bold text-slate-900 dark:text-white">Route Registry</h1>
            <p class="text-sm text-slate-500 dark:text-slate-400">Kelola endpoint, status routing, izin akses, dan sinkronisasi hasil scanner.</p>
          </div>
        </div>
      </div>
      <button v-if="tab === 'registered'" type="button" :disabled="loading" class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" @click="loadRegistered">
        <RefreshCw class="h-4 w-4" /> Muat Ulang
      </button>
      <button v-else type="button" :disabled="scanning" class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50" @click="runScan">
        <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': scanning }" /> {{ scanning ? 'Memindai...' : 'Scan Ulang' }}
      </button>
    </header>

    <section class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Endpoint terdaftar</p>
        <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{{ totalRegistered }}</p>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Kandidat baru</p>
        <p class="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-300">{{ totalNew }}</p>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Terpilih</p>
        <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{{ selected.length }}</p>
      </div>
    </section>

    <div class="flex flex-col gap-3 border-b border-slate-200 pb-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
      <div class="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        <button type="button" class="rounded-lg px-4 py-2 text-sm font-semibold transition" :class="tab === 'registered' ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'" @click="setTab('registered')">Terdaftar</button>
        <button type="button" class="rounded-lg px-4 py-2 text-sm font-semibold transition" :class="tab === 'scan' ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'" @click="setTab('scan')">Hasil Scan</button>
      </div>
      <form v-if="tab === 'registered'" class="flex w-full gap-2 sm:max-w-md" @submit.prevent="page = 1; loadRegistered()">
        <div class="relative min-w-0 flex-1">
          <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input v-model="search" type="search" placeholder="Cari module, controller, method..." class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
        </div>
        <button type="submit" class="rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Cari</button>
      </form>
    </div>

    <div v-if="selected.length" class="flex flex-col gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900 dark:bg-indigo-950/30 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-sm font-medium text-indigo-900 dark:text-indigo-200">{{ selected.length }} endpoint dipilih</p>
      <div class="flex flex-wrap gap-2">
        <button v-if="tab === 'scan'" type="button" :disabled="busy || !selectedNew.length" class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40" @click="applyAction('insert')"><Plus class="h-3.5 w-3.5" /> Daftarkan Baru ({{ selectedNew.length }})</button>
        <button v-if="tab === 'scan'" type="button" :disabled="busy || !selectedRegistered.length" class="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40 dark:bg-slate-200 dark:text-slate-900" @click="applyAction('update')"><RefreshCw class="h-3.5 w-3.5" /> Perbarui Terdaftar ({{ selectedRegistered.length }})</button>
        <template v-if="tab === 'registered' && selectedRegistered.length">
          <button type="button" :disabled="busy" class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" @click="applyAction('update')"><RefreshCw class="h-3.5 w-3.5" /> Perbarui dari Scan ({{ selectedRegistered.length }})</button>
          <button type="button" :disabled="busy" class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" @click="bulkChangeStatus('routable', true)"><Check class="h-3.5 w-3.5" /> Aktifkan Routable</button>
          <button type="button" :disabled="busy" class="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" @click="bulkChangeStatus('routable', false)"><Ban class="h-3.5 w-3.5" /> Nonaktifkan Routable</button>
          <button type="button" :disabled="busy" class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" @click="bulkChangeStatus('allowed', true)"><Check class="h-3.5 w-3.5" /> Izinkan</button>
          <button type="button" :disabled="busy" class="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" @click="bulkChangeStatus('allowed', false)"><Ban class="h-3.5 w-3.5" /> Tolak</button>
          <button type="button" :disabled="busy" class="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" @click="applyAction('delete')"><Trash2 class="h-3.5 w-3.5" /> Hapus ({{ selectedRegistered.length }})</button>
        </template>
        <button type="button" class="rounded-lg border border-indigo-200 px-3 py-2 text-xs font-semibold text-indigo-800 dark:border-indigo-800 dark:text-indigo-200" @click="selected = []">Batal Pilih</button>
      </div>
    </div>

    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div v-if="loading || scanning" class="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
        <RefreshCw class="h-4 w-4 animate-spin" /> {{ scanning ? 'Memindai controller dan method...' : 'Memuat registry...' }}
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[1250px] text-left text-sm">
          <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
            <tr>
              <th class="w-12 px-4 py-3"><input type="checkbox" :checked="selectableRows.length > 0 && selected.length === selectableRows.length" class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" @change="selectAll(($event.target as HTMLInputElement).checked)" /></th>
              <th class="px-4 py-3">Module / Endpoint</th>
              <th class="px-4 py-3">URL Route</th>
              <th class="px-4 py-3">Scan</th>
              <th class="px-4 py-3 text-center">Routable</th>
              <th class="px-4 py-3 text-center">Allowed</th>\n              <th class="px-4 py-3 text-center">HTTP Verb</th>\n              <th class="px-4 py-3">Route Permission</th>
              <th class="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <template v-for="item in rows" :key="item.endpoint">
              <tr class="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                <td class="px-4 py-3">
                  <input v-if="tab === 'scan' || !!item.registry" type="checkbox" :checked="selected.includes(item.endpoint)" class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" @change="toggleSelected(item.endpoint, ($event.target as HTMLInputElement).checked)" />
                </td>
                <td class="px-4 py-3">
                  <div class="font-semibold text-slate-900 dark:text-white">{{ item.module }}</div>
                  <div class="mt-0.5 font-mono text-xs text-slate-600 dark:text-slate-300">{{ item.endpoint }}</div>
                  <div class="mt-1 text-[11px] text-slate-400">{{ item.registry?.namespace ?? item.namespace ?? 'Namespace tidak tersedia' }}</div>
                </td>
                <td class="px-4 py-3">
                  <span class="font-mono text-xs text-slate-600 dark:text-slate-300">{{ item.registry?.url_route ?? item.url_route ?? '—' }}</span>
                </td>
                <td class="px-4 py-3">
                  <span class="inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold" :class="!item.registry ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'">{{ !item.registry ? 'Kandidat Baru' : 'Terdaftar' }}</span>
                </td>
                <td class="px-4 py-3 text-center">
                  <button v-if="item.registry" type="button" :disabled="busy" class="rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-40" :class="isOn(item.registry.is_routable) ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'" @click="changeStatus(item, 'routable', !isOn(item.registry?.is_routable))">{{ isOn(item.registry.is_routable) ? 'Aktif' : 'Nonaktif' }}</button>
                  <span v-else class="text-xs text-slate-400">Belum terdaftar</span>
                </td>
                <td class="px-4 py-3 text-center">
                  <button v-if="item.registry" type="button" :disabled="busy || (!isOn(item.registry.is_routable) && !isOn(item.registry.is_allowed))" class="rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-40" :class="isOn(item.registry.is_allowed) ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'" @click="changeStatus(item, 'allowed', !isOn(item.registry?.is_allowed))">{{ isOn(item.registry.is_allowed) ? 'Diizinkan' : 'Ditolak' }}</button>
                  <span v-else class="text-xs text-slate-400">—</span>
                </td>
                <td class="px-4 py-3 text-center">
                  <div v-if="item.registry" class="flex flex-wrap justify-center gap-1">
                    <span v-for="verb in (item.registry.verbs ?? [])" :key="verb" class="rounded-md bg-sky-50 px-2 py-1 font-mono text-[10px] font-bold text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">{{ verb }}</span>
                    <span v-if="!item.registry.verbs?.length" class="text-xs text-rose-500">Belum diatur</span>
                  </div>
                  <span v-else class="text-xs text-slate-400">—</span>
                </td>
                <td class="px-4 py-3">
                  <div v-if="item.registry" class="flex max-w-[260px] flex-wrap gap-1">
                    <span v-for="permission in (item.registry.permissions ?? [])" :key="permission" class="rounded-md bg-violet-50 px-2 py-1 font-mono text-[10px] font-semibold text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">{{ permission }}</span>
                    <span v-if="!item.registry.permissions?.length" class="text-xs text-rose-500">Belum diatur</span>
                  </div>
                  <span v-else class="text-xs text-slate-400">—</span>
                </td>
                <td class="px-4 py-3">
                  <div v-if="item.registry" class="flex justify-end gap-1.5">
                    <button type="button" :disabled="busy" class="rounded-lg border border-violet-200 px-2.5 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-50 disabled:opacity-40 dark:border-violet-900 dark:text-violet-300 dark:hover:bg-violet-950/40" @click="openPermissionEditor(item)">Atur Permission</button>\n                    <button type="button" :disabled="busy" class="rounded-lg border border-sky-200 px-2.5 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-40 dark:border-sky-900 dark:text-sky-300 dark:hover:bg-sky-950/40" @click="openVerbEditor(item)">Atur Verb</button>
                    <button type="button" :disabled="busy" class="rounded-lg border border-indigo-200 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-40 dark:border-indigo-900 dark:text-indigo-300 dark:hover:bg-indigo-950/40" @click="applySingleAction('update', item)">Perbarui</button>
                    <button type="button" :disabled="busy" class="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/40" @click="applySingleAction('delete', item)">Hapus</button>
                  </div>
                  <div v-else-if="tab === 'scan'" class="flex justify-end">
                    <button type="button" :disabled="busy" class="rounded-lg border border-indigo-200 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-40 dark:border-indigo-900 dark:text-indigo-300 dark:hover:bg-indigo-950/40" @click="applyScanRow('insert', item)">Daftarkan</button>
                  </div>
                  <span v-else class="text-xs text-slate-400">—</span>
                </td>
              </tr>

            </template>
            <tr v-if="rows.length === 0">
              <td colspan="9" class="px-4 py-16 text-center">
                <Shield class="mx-auto h-8 w-8 text-slate-300" />
                <p class="mt-2 font-semibold text-slate-700 dark:text-slate-200">Tidak ada endpoint</p>
                <p class="mt-1 text-xs text-slate-500">{{ tab === 'scan' ? 'Jalankan scan ulang untuk membaca endpoint dari controller.' : 'Belum ada endpoint terdaftar atau pencarian tidak menemukan hasil.' }}</p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer v-if="tab === 'registered' && !loading" class="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <span>Menampilkan {{ rows.length }} dari {{ pagination.total }} endpoint · Halaman {{ pagination.page }} / {{ pagination.totalPages }}</span>
        <div class="flex items-center gap-2">
          <button type="button" :disabled="!pagination.hasPrev || loading" class="rounded-lg border border-slate-200 p-2 disabled:opacity-30 dark:border-slate-700" @click="goToPage(page - 1)"><ChevronLeft class="h-4 w-4" /></button>
          <button type="button" :disabled="!pagination.hasNext || loading" class="rounded-lg border border-slate-200 p-2 disabled:opacity-30 dark:border-slate-700" @click="goToPage(page + 1)"><ChevronRight class="h-4 w-4" /></button>
        </div>
      </footer>
    </div>

    <div v-if="permissionEditorOpen" class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4" @click.self="permissionEditorOpen = false">
      <section class="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">Pengaturan Route Permission</h2>
            <p class="mt-1 break-all font-mono text-xs text-slate-500 dark:text-slate-400">{{ permissionEndpoint }}</p>
          </div>
          <button type="button" class="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" :disabled="permissionSaving" @click="permissionEditorOpen = false">Tutup</button>
        </div>
        <div v-if="permissionEditorLoading" class="py-10 text-center text-sm text-slate-500">Memuat permission...</div>
        <div v-else class="mt-5">
          <label class="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200">Permission yang wajib dimiliki pengguna</label>
          <textarea v-model="permissionText" rows="5" spellcheck="false" placeholder="inventory.view&#10;inventory.stock.adjust" class="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 font-mono text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"></textarea>
          <p class="mt-2 text-xs leading-relaxed text-slate-500">Satu permission per baris (boleh dipisah koma atau titik koma). Semua permission yang dicantumkan wajib dimiliki pengguna. Pastikan nama permission sudah terdaftar di RBAC dan sudah diberikan kepada grup/pengguna yang sesuai. Kosong tidak diizinkan agar route tetap fail-closed.</p>
        </div>
        <div class="mt-5 flex justify-end gap-2">
          <button type="button" :disabled="permissionSaving" class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300" @click="permissionEditorOpen = false">Batal</button>
          <button type="button" :disabled="permissionSaving || permissionEditorLoading" class="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" @click="savePermissionEditor">{{ permissionSaving ? 'Menyimpan...' : 'Simpan Permission' }}</button>
        </div>
      </section>
    </div>

    <div v-if="verbEditorOpen" class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4" @click.self="verbEditorOpen = false">
      <section class="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">Pengaturan HTTP Verb</h2>
            <p class="mt-1 break-all font-mono text-xs text-slate-500 dark:text-slate-400">{{ verbEndpoint }}</p>
          </div>
          <button type="button" class="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" :disabled="verbSaving" @click="verbEditorOpen = false">Tutup</button>
        </div>
        <div v-if="verbEditorLoading" class="py-10 text-center text-sm text-slate-500">Memuat konfigurasi verb...</div>
        <div v-else class="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <label v-for="verb in verbOptions" :key="verb" class="flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold transition" :class="verbSelection.includes(verb) ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300' : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'">
            <input v-model="verbSelection" type="checkbox" :value="verb" class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
            {{ verb }}
          </label>
        </div>
        <p class="mt-3 text-xs text-slate-500">Pilih hanya HTTP method yang memang didukung endpoint ini. Perubahan disimpan ke route_registry_verbs dan cache routing akan diperbarui oleh backend.</p>
        <div class="mt-5 flex justify-end gap-2">
          <button type="button" :disabled="verbSaving" class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300" @click="verbEditorOpen = false">Batal</button>
          <button type="button" :disabled="verbSaving || verbEditorLoading" class="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" @click="saveVerbEditor">{{ verbSaving ? 'Menyimpan...' : 'Simpan HTTP Verb' }}</button>
        </div>
      </section>
    </div>

    <p class="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
      Create dan update mengambil identitas endpoint dari hasil scan server, bukan mempercayai metadata browser. Penghapusan juga menghapus relasi permission, HTTP verb, dan menu yang terhubung. Pastikan endpoint memang tidak lagi digunakan sebelum menghapusnya.
    </p>
  </div>
</template>
