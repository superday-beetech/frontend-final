<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { KeyRound, Plus, RefreshCw, Search, Pencil, Trash2 } from '@lucide/vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import TablePaginationBar from '@/shared/components/ui/data/TablePaginationBar.vue'
import { useModal } from '@/shared/composables/useModal'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useToast } from '@/shared/composables/useToast'
import PermissionFormModal from '../components/PermissionFormModal.vue'
import { permissionsApi, type PermissionRecord } from '../api/permissions.api'

const { open, close, setBusy } = useModal()
const { confirm } = useConfirm()
const toast = useToast()
const rows = ref<PermissionRecord[]>([])
const loading = ref(false)
const saving = ref(false)
const search = ref('')
const page = ref(1)
const perPage = ref(20)
const total = ref(0)
const totalPages = ref(1)
const requestError = ref('')
let searchTimer: ReturnType<typeof setTimeout> | undefined
let loadSequence = 0
const hasRows = computed(() => rows.value.length > 0)

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'userMessage' in error && typeof error.userMessage === 'string') return error.userMessage
  return error instanceof Error ? error.message : 'Terjadi kesalahan saat memproses permission.'
}
async function load() {
  const sequence = ++loadSequence
  loading.value = true
  requestError.value = ''
  try {
    const result = await permissionsApi.list(page.value, perPage.value, search.value)
    if (sequence !== loadSequence) return
    rows.value = result.items ?? []
    total.value = Number(result.total ?? 0)
    totalPages.value = Math.max(1, Number(result.total_pages ?? 1))
    page.value = Number(result.page ?? page.value)
  } catch (error) {
    if (sequence !== loadSequence) return
    requestError.value = errorMessage(error)
    toast.error('Gagal memuat permission', requestError.value)
  } finally {
    if (sequence === loadSequence) loading.value = false
  }
}
async function openEditor(item?: PermissionRecord) {
  if (saving.value) return
  await open({
    title: item ? 'Edit Permission' : 'Tambah Permission',
    description: item ? 'Perbarui deskripsi master permission.' : 'Tambahkan kunci permission baru ke katalog RBAC.',
    component: PermissionFormModal,
    size: 'md',
    centered: true,
    props: { mode: item ? 'edit' : 'create', initialName: item?.name ?? '', initialDescription: item?.description ?? '' },
    onSelect: async (value) => {
      const payload = value as { name: string; description: string | null }
      if (saving.value) return
      saving.value = true
      setBusy(true)
      try {
        if (item) {
          await permissionsApi.update(item.id, { description: payload.description })
          toast.success('Permission diperbarui', item.name)
        } else {
          await permissionsApi.create(payload)
          toast.success('Permission ditambahkan', payload.name)
        }
        close()
        await load()
      } catch (error) {
        toast.error('Gagal menyimpan permission', errorMessage(error))
        throw error
      } finally {
        saving.value = false
        setBusy(false)
      }
    },
  })
}
async function remove(item: PermissionRecord) {
  if (saving.value) return
  const accepted = await confirm({
    title: 'Hapus master permission?',
    message: `Permission "${item.name}" hanya dapat dihapus jika belum dipakai oleh grup, pengguna, atau Route Registry. Cabut seluruh relasi terlebih dahulu.`,
    confirmText: 'Hapus Permission',
    variant: 'danger',
  })
  if (!accepted) return
  saving.value = true
  try {
    await permissionsApi.delete(item.id)
    toast.success('Permission dihapus', item.name)
    if (rows.value.length === 1 && page.value > 1) page.value--
    await load()
  } catch (error) {
    toast.error('Permission tidak dapat dihapus', errorMessage(error))
  } finally { saving.value = false }
}
function changePage(next: number) {
  if (loading.value || next < 1 || next > totalPages.value || next === page.value) return
  page.value = next
  void load()
}
function changePerPage(value: number) {
  if (!Number.isInteger(value) || value < 1 || value === perPage.value) return
  perPage.value = value
  page.value = 1
  void load()
}
watch(search, () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { page.value = 1; void load() }, 300)
})
onMounted(() => void load())
onBeforeUnmount(() => { loadSequence++; if (searchTimer) clearTimeout(searchTimer) })
</script>

<template>
  <div class="space-y-5">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-start gap-3">
        <div class="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-950/30 dark:text-primary-300"><KeyRound class="size-5" /></div>
        <div>
          <h1 class="text-xl font-semibold text-slate-800 dark:text-white">Master Permission</h1>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Kelola katalog izin akses untuk Route Registry, grup, dan pengguna.</p>
        </div>
      </div>
      <BaseButton @click="openEditor()"><Plus class="size-4" /> Tambah Permission</BaseButton>
    </header>

    <section class="grid gap-3 sm:grid-cols-2">
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Total permission</p>
        <p class="mt-2 text-2xl font-semibold tabular-nums text-slate-800 dark:text-white">{{ total.toLocaleString('id-ID') }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Aturan pengelolaan</p>
        <p class="mt-2 text-sm font-medium text-slate-800 dark:text-white">Nama adalah kunci tetap</p>
        <p class="mt-1 text-xs text-slate-500">Deskripsi dapat diubah; penghapusan memerlukan seluruh relasi sudah dilepas.</p>
      </div>
    </section>

    <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 class="text-sm font-semibold text-slate-800 dark:text-white">Daftar Permission</h2><p class="mt-1 text-xs text-slate-500">Cari berdasarkan nama atau deskripsi permission.</p></div>
        <div class="flex items-center gap-2 sm:w-[22rem]">
          <BaseInput v-model="search" placeholder="Cari permission..." :icon="Search" size="sm" class="min-w-0 flex-1" />
          <BaseButton variant="secondary" icon-only :disabled="loading" aria-label="Muat ulang" @click="load"><RefreshCw class="size-4" :class="{ 'animate-spin': loading }" /></BaseButton>
        </div>
      </div>
      <div v-if="loading && !hasRows" class="flex items-center justify-center gap-2 py-14 text-sm text-slate-500"><RefreshCw class="size-4 animate-spin" /> Memuat permission...</div>
      <div v-else-if="requestError && !hasRows" class="px-4 py-12 text-center"><p class="text-sm font-medium text-rose-600">{{ requestError }}</p><BaseButton class="mt-3" variant="secondary" size="sm" @click="load">Coba Lagi</BaseButton></div>
      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[650px] text-left text-sm">
          <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
            <tr><th class="w-20 px-4 py-3">ID</th><th class="px-4 py-3">Nama Permission</th><th class="px-4 py-3">Deskripsi</th><th class="w-28 px-4 py-3 text-right">Aksi</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="item in rows" :key="item.id" class="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
              <td class="px-4 py-3 font-mono text-xs text-slate-400">{{ item.id }}</td>
              <td class="px-4 py-3"><code class="break-all rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-primary-700 dark:bg-slate-800 dark:text-primary-300">{{ item.name }}</code></td>
              <td class="px-4 py-3 text-slate-600 dark:text-slate-300">{{ item.description || '—' }}</td>
              <td class="px-4 py-3"><div class="flex justify-end gap-1">
                <BaseButton variant="ghost" size="sm" icon-only :aria-label="'Edit ' + item.name" @click="openEditor(item)"><Pencil class="size-4" /></BaseButton>
                <BaseButton variant="ghost" size="sm" icon-only :aria-label="'Hapus ' + item.name" @click="remove(item)"><Trash2 class="size-4 text-rose-600" /></BaseButton>
              </div></td>
            </tr>
            <tr v-if="rows.length === 0"><td colspan="4" class="px-4 py-12 text-center"><KeyRound class="mx-auto size-8 text-slate-300" /><p class="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">Permission tidak ditemukan</p><p class="mt-1 text-xs text-slate-500">Ubah kata kunci atau tambahkan permission baru.</p></td></tr>
          </tbody>
        </table>
      </div>
      <div class="px-4 pb-4">
        <TablePaginationBar :current-page="page" :total-pages="totalPages" :total-items="total" :per-page="perPage" :loading="loading" item-label="permission" @update:page="changePage" @update:per-page="changePerPage" />
      </div>
    </section>
  </div>
</template>
