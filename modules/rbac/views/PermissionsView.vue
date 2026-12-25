<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Plus, Search, RefreshCw, ShieldCheck, Pencil, Trash2, X, LockKeyhole, KeyRound } from '@lucide/vue'
import { permissionsApi, type PermissionRecord } from '../api/permissions.api'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useToast } from '@/shared/composables/useToast'

const { confirm } = useConfirm()
const toast = useToast()

const rows = ref<PermissionRecord[]>([])
const loading = ref(false)
const saving = ref(false)
const search = ref('')
const page = ref(1)
const perPage = 20
const total = ref(0)
const totalPages = ref(1)
const editorOpen = ref(false)
const editing = ref<PermissionRecord | null>(null)
const name = ref('')
const description = ref('')
const nameError = ref('')
const requestError = ref('')
let searchTimer: ReturnType<typeof setTimeout> | undefined
let loadSequence = 0

const isEditing = computed(() => editing.value !== null)
const firstRow = computed(() => total.value === 0 ? 0 : (page.value - 1) * perPage + 1)
const lastRow = computed(() => Math.min(page.value * perPage, total.value))

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'userMessage' in error && typeof error.userMessage === 'string') {
    return error.userMessage
  }
  return error instanceof Error ? error.message : 'Terjadi kesalahan saat memproses permission.'
}

async function load() {
  const sequence = ++loadSequence
  loading.value = true
  requestError.value = ''
  try {
    const result = await permissionsApi.list(page.value, perPage, search.value)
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

function openCreate() {
  editing.value = null
  name.value = ''
  description.value = ''
  nameError.value = ''
  requestError.value = ''
  editorOpen.value = true
}

function openEdit(item: PermissionRecord) {
  editing.value = item
  name.value = item.name
  description.value = item.description ?? ''
  nameError.value = ''
  requestError.value = ''
  editorOpen.value = true
}

function closeEditor() {
  if (saving.value) return
  editorOpen.value = false
}

function validateName(value: string): boolean {
  const normalized = value.trim()
  if (!normalized) {
    nameError.value = 'Nama permission wajib diisi.'
    return false
  }
  if (normalized.length > 150) {
    nameError.value = 'Maksimal 150 karakter.'
    return false
  }
  if (!/^[a-z][a-z0-9_-]*(?:\.[a-z][a-z0-9_-]*)+$/.test(normalized)) {
    nameError.value = 'Gunakan format bertingkat, misalnya inventory.stock.view.'
    return false
  }
  nameError.value = ''
  return true
}

async function save() {
  if (saving.value) return
  if (!isEditing.value && !validateName(name.value)) return
  if (description.value.trim().length > 255) {
    requestError.value = 'Deskripsi maksimal 255 karakter.'
    return
  }

  saving.value = true
  requestError.value = ''
  try {
    const payload = { description: description.value.trim() || null }
    if (editing.value) {
      await permissionsApi.update(editing.value.id, payload)
      toast.success('Permission diperbarui', editing.value.name)
    } else {
      await permissionsApi.create({ name: name.value.trim(), ...payload })
      toast.success('Permission ditambahkan', name.value.trim())
    }
    editorOpen.value = false
    await load()
  } catch (error) {
    requestError.value = errorMessage(error)
  } finally {
    saving.value = false
  }
}

async function remove(item: PermissionRecord) {
  const accepted = await confirm({
    title: 'Hapus master permission?',
    message: `Permission "${item.name}" hanya dapat dihapus jika belum dipakai oleh grup, pengguna, atau Route Registry. Cabut seluruh relasi terlebih dahulu. Penghapusan tidak mengubah permission lain.`,
    confirmText: 'Hapus Permission',
    variant: 'danger',
  })
  if (!accepted) return

  try {
    await permissionsApi.delete(item.id)
    toast.success('Permission dihapus', item.name)
    if (rows.value.length === 1 && page.value > 1) page.value--
    await load()
  } catch (error) {
    toast.error('Permission tidak dapat dihapus', errorMessage(error))
  }
}

function changePage(next: number) {
  if (loading.value || next < 1 || next > totalPages.value || next === page.value) return
  page.value = next
  void load()
}

watch(search, () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    page.value = 1
    void load()
  }, 300)
})

onMounted(() => void load())
onBeforeUnmount(() => {
  loadSequence++
  if (searchTimer) clearTimeout(searchTimer)
})
</script>

<template>
  <main class="space-y-6 p-4 sm:p-6">
    <header class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-start gap-3">
        <div class="rounded-2xl bg-indigo-50 p-3 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
          <ShieldCheck class="h-6 w-6" />
        </div>
        <div>
          <h1 class="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">Master Permission</h1>
          <p class="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">Kelola katalog izin akses yang digunakan Route Registry, grup, dan pengguna.</p>
        </div>
      </div>
      <button type="button" class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50" @click="openCreate">
        <Plus class="h-4 w-4" /> Tambah Permission
      </button>
    </header>

    <section class="grid gap-3 sm:grid-cols-3">
      <div class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500"><KeyRound class="h-4 w-4" /> Total permission</div>
        <p class="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{{ total.toLocaleString('id-ID') }}</p>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500"><LockKeyhole class="h-4 w-4" /> Kunci akses</div>
        <p class="mt-2 text-sm font-semibold text-slate-900 dark:text-white">Nama bersifat tetap</p>
        <p class="mt-1 text-xs text-slate-500">Menjaga referensi route dan relasi RBAC.</p>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500"><Pencil class="h-4 w-4" /> Data yang dapat diedit</div>
        <p class="mt-2 text-sm font-semibold text-slate-900 dark:text-white">Deskripsi permission</p>
        <p class="mt-1 text-xs text-slate-500">Maksimal 255 karakter.</p>
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="font-semibold text-slate-900 dark:text-white">Daftar Permission</h2>
          <p class="mt-0.5 text-xs text-slate-500">Pencarian berdasarkan nama atau deskripsi.</p>
        </div>
        <div class="flex gap-2">
          <label class="relative min-w-0 flex-1 sm:w-80">
            <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input v-model="search" type="search" placeholder="Cari permission..." class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <button type="button" :disabled="loading" aria-label="Muat ulang" class="rounded-xl border border-slate-200 px-3 text-slate-600 transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800" @click="load">
            <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
          </button>
        </div>
      </div>

      <div v-if="loading && rows.length === 0" class="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
        <RefreshCw class="h-4 w-4 animate-spin" /> Memuat katalog permission...
      </div>
      <div v-else-if="requestError && rows.length === 0" class="px-4 py-12 text-center">
        <p class="font-semibold text-rose-600 dark:text-rose-300">Data belum dapat dimuat</p>
        <p class="mt-1 text-sm text-slate-500">{{ requestError }}</p>
        <button type="button" class="mt-4 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold dark:border-slate-700" @click="load">Coba Lagi</button>
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[680px] text-left text-sm">
          <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
            <tr>
              <th class="w-20 px-4 py-3">ID</th>
              <th class="px-4 py-3">Nama Permission</th>
              <th class="px-4 py-3">Deskripsi</th>
              <th class="w-28 px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="item in rows" :key="item.id" class="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
              <td class="px-4 py-3 font-mono text-xs text-slate-400">{{ item.id }}</td>
              <td class="px-4 py-3"><code class="break-all rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-indigo-700 dark:bg-slate-800 dark:text-indigo-300">{{ item.name }}</code></td>
              <td class="px-4 py-3 text-slate-600 dark:text-slate-300">{{ item.description || '—' }}</td>
              <td class="px-4 py-3">
                <div class="flex justify-end gap-1">
                  <button type="button" :aria-label="'Edit ' + item.name" class="rounded-lg p-2 text-slate-500 transition hover:bg-indigo-50 hover:text-indigo-700 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300" @click="openEdit(item)"><Pencil class="h-4 w-4" /></button>
                  <button type="button" :aria-label="'Hapus ' + item.name" class="rounded-lg p-2 text-slate-500 transition hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/10 dark:hover:text-rose-300" @click="remove(item)"><Trash2 class="h-4 w-4" /></button>
                </div>
              </td>
            </tr>
            <tr v-if="rows.length === 0">
              <td colspan="4" class="px-4 py-14 text-center">
                <KeyRound class="mx-auto h-8 w-8 text-slate-300" />
                <p class="mt-2 font-semibold text-slate-700 dark:text-slate-200">Permission tidak ditemukan</p>
                <p class="mt-1 text-xs text-slate-500">Ubah kata kunci atau tambahkan permission baru.</p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer v-if="total > 0" class="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <span>Menampilkan {{ firstRow }}–{{ lastRow }} dari {{ total }} permission</span>
        <div class="flex items-center gap-2">
          <button type="button" :disabled="page <= 1 || loading" class="rounded-lg border border-slate-200 px-3 py-2 font-semibold disabled:opacity-30 dark:border-slate-700" @click="changePage(page - 1)">Sebelumnya</button>
          <span class="min-w-20 text-center tabular-nums">Halaman {{ page }} / {{ totalPages }}</span>
          <button type="button" :disabled="page >= totalPages || loading" class="rounded-lg border border-slate-200 px-3 py-2 font-semibold disabled:opacity-30 dark:border-slate-700" @click="changePage(page + 1)">Berikutnya</button>
        </div>
      </footer>
    </section>

    <div v-if="editorOpen" class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4" @click.self="closeEditor">
      <section role="dialog" aria-modal="true" aria-labelledby="permission-editor-title" class="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <header class="flex items-start justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h2 id="permission-editor-title" class="text-lg font-bold text-slate-900 dark:text-white">{{ isEditing ? 'Edit Deskripsi Permission' : 'Tambah Permission' }}</h2>
            <p class="mt-1 text-xs text-slate-500">{{ isEditing ? 'Nama permission dikunci agar relasi akses tetap konsisten.' : 'Gunakan format nama bertingkat dan mudah dikenali.' }}</p>
          </div>
          <button type="button" :disabled="saving" aria-label="Tutup" class="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800" @click="closeEditor"><X class="h-4 w-4" /></button>
        </header>
        <form class="space-y-4 p-5" @submit.prevent="save">
          <div>
            <label for="permission-name" class="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">Nama permission</label>
            <input id="permission-name" v-model="name" :readonly="isEditing" :aria-invalid="!!nameError" maxlength="150" placeholder="inventory.stock.view" class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-mono text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 read-only:bg-slate-100 read-only:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:read-only:bg-slate-800" @input="nameError = ''" />
            <p v-if="nameError" class="mt-1 text-xs text-rose-600">{{ nameError }}</p>
            <p v-else class="mt-1 text-xs text-slate-500">{{ isEditing ? 'Kunci permission tidak dapat diubah.' : 'Contoh: inventory.stock.view, procurement.po.approve.' }}</p>
          </div>
          <div>
            <label for="permission-description" class="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">Deskripsi <span class="font-normal text-slate-400">(opsional)</span></label>
            <textarea id="permission-description" v-model="description" rows="3" maxlength="255" placeholder="Jelaskan tindakan yang diizinkan..." class="w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"></textarea>
            <p class="mt-1 text-right text-xs text-slate-400">{{ description.length }}/255</p>
          </div>
          <p v-if="requestError" role="alert" class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">{{ requestError }}</p>
          <footer class="flex justify-end gap-2 pt-1">
            <button type="button" :disabled="saving" class="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300" @click="closeEditor">Batal</button>
            <button type="submit" :disabled="saving" class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
              <RefreshCw v-if="saving" class="h-4 w-4 animate-spin" /> {{ saving ? 'Menyimpan...' : isEditing ? 'Simpan Perubahan' : 'Buat Permission' }}
            </button>
          </footer>
        </form>
      </section>
    </div>
  </main>
</template>
