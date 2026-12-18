<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useToast } from '@/shared/composables/useToast'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useModal } from '@/shared/composables/useModal'
import doctorService, { type Doctor, type DoctorPagination } from '../services/doctorService'
import DoctorFormModal from '../components/DoctorFormModal.vue'
import DoctorDetailModal from '../components/DoctorDetailModal.vue'
import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseInputClearable from '@/shared/components/ui/form/BaseInputClearable.vue'
import { Plus, Eye, Pencil, Trash2, Search } from 'lucide-vue-next'
import { getApiErrorMessage } from '@/core/api/errors'

const toast = useToast()
const { confirm } = useConfirm()
const modalStore = useModal()
const doctors = ref<Doctor[]>([])
const loading = ref(false)
const search = ref('')
const currentPage = ref(1)
const perPage = ref(10)
const pagination = ref<DoctorPagination>({ current_page: 1, per_page: 10, total: 0, total_pages: 0 })
let searchTimeout: ReturnType<typeof setTimeout> | undefined

const perPageOptions = [
  { label: '10', value: 10 },
  { label: '25', value: 25 },
  { label: '50', value: 50 },
  { label: '100', value: 100 },
]

async function loadDoctors(page = currentPage.value): Promise<void> {
  loading.value = true
  try {
    const response = await doctorService.getAll({ page, per_page: perPage.value, search: search.value.trim() })
    const result = response.data
    if (result.error || !result.data) throw new Error(typeof result.message === 'string' ? result.message : 'Gagal mengambil data dokter.')
    doctors.value = result.data.items ?? []
    pagination.value = result.data.pagination
    currentPage.value = result.data.pagination.current_page
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error))
  } finally {
    loading.value = false
  }
}

function openCreateForm(): void {
  modalStore.open({
    title: 'Tambah Dokter',
    component: DoctorFormModal,
    props: { doctor: null },
    size: 'lg',
    onSelect: async () => loadDoctors(1),
  })
}

function openEditForm(doctor: Doctor): void {
  modalStore.open({
    title: 'Ubah Data Dokter',
    component: DoctorFormModal,
    props: { doctor },
    size: 'lg',
    centered: true,
    onSelect: async () => loadDoctors(currentPage.value),
  })
}

async function openDetail(doctor: Doctor): Promise<void> {
  try {
    const response = await doctorService.getById(doctor.id)
    const result = response.data
    if (result.error || !result.data) throw new Error(typeof result.message === 'string' ? result.message : 'Gagal mengambil detail dokter.')
    modalStore.open({
      title: 'Detail Dokter',
      component: DoctorDetailModal,
      props: { doctor: result.data },
      size: 'lg',
      centered: true,
      onSelect: (value) => openEditForm(value as Doctor),
    })
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error))
  }
}

async function deactivateDoctor(doctor: Doctor): Promise<void> {
  const confirmed = await confirm({
    title: 'Nonaktifkan dokter?',
    message: `Dokter "${doctor.name}" tidak akan muncul pada pilihan aktif. Riwayat transaksi tetap dipertahankan.`,
    confirmText: 'Ya, Nonaktifkan',
    variant: 'danger',
  })
  if (!confirmed) return
  try {
    const response = await doctorService.delete(doctor.id)
    const result = response.data
    if (result.error) throw new Error(typeof result.message === 'string' ? result.message : 'Gagal menonaktifkan dokter.')
    toast.success('Dokter berhasil dinonaktifkan.')
    const nextPage = doctors.value.length === 1 && currentPage.value > 1 ? currentPage.value - 1 : currentPage.value
    await loadDoctors(nextPage)
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error))
  }
}

function changePage(page: number): void {
  if (page < 1 || page > pagination.value.total_pages || page === currentPage.value) return
  loadDoctors(page)
}

watch(search, () => {
  if (searchTimeout) clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => loadDoctors(1), 350)
})
watch(perPage, () => loadDoctors(1))
onMounted(() => loadDoctors(1))
onUnmounted(() => {
  if (searchTimeout) clearTimeout(searchTimeout)
})
</script>

<template>
  <div class="w-full space-y-4">
    <div class="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <h1 class="text-xl font-bold text-slate-900 dark:text-white">Data Dokter</h1>
        <p class="text-sm text-slate-500">Kelola identitas dokter dan informasi izin praktik untuk kebutuhan layanan farmasi.</p>
      </div>
      <BaseButton variant="primary" @click="openCreateForm">
        <Plus class="h-4 w-4" />
        Tambah Dokter
      </BaseButton>
    </div>

    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-col items-end justify-between gap-4 border-b border-slate-100 p-5 dark:border-slate-800 md:flex-row">
        <div class="flex w-full items-end gap-2 md:w-auto">
          <div class="w-28">
            <BaseSelect v-model.number="perPage" :options="perPageOptions" label="Tampilkan" />
          </div>
          <span class="mb-2.5 text-sm text-slate-500">data</span>
        </div>
        <div class="w-full md:w-80">
          <BaseInputClearable v-model="search" label="Pencarian" placeholder="Nama, SIP, spesialisasi, kontak..." :icon="Search" />
        </div>
      </div>

      <div class="w-full overflow-x-auto">
        <table class="w-full text-left text-sm text-slate-600 dark:text-slate-300">
          <thead class="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-700 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
            <tr>
              <th class="w-16 px-4 py-3 text-center">No.</th>
              <th class="px-4 py-3">Nama Dokter</th>
              <th class="px-4 py-3">No. SIP</th>
              <th class="px-4 py-3">Spesialisasi</th>
              <th class="px-4 py-3">Kontak</th>
              <th class="px-4 py-3">Alamat</th>
              <th class="px-4 py-3">Status</th>
              <th class="w-36 px-4 py-3 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading">
              <td colspan="8" class="px-4 py-8 text-center">
                <span class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-primary-600 border-r-transparent" />
                <span class="ml-2">Memuat data dokter...</span>
              </td>
            </tr>
            <tr v-else-if="doctors.length === 0">
              <td colspan="8" class="px-4 py-8 text-center text-slate-500">Data dokter tidak ditemukan.</td>
            </tr>
            <tr v-for="(doctor, index) in doctors" :key="doctor.id" class="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <td class="px-4 py-3 text-center text-slate-500">{{ (currentPage - 1) * perPage + index + 1 }}</td>
              <td class="px-4 py-3 font-semibold text-slate-900 dark:text-white">{{ doctor.name }}</td>
              <td class="px-4 py-3">{{ doctor.sip_number || '-' }}</td>
              <td class="px-4 py-3">{{ doctor.specialization || '-' }}</td>
              <td class="px-4 py-3">{{ doctor.phone || '-' }}</td>
              <td class="max-w-xs truncate px-4 py-3">{{ doctor.address || '-' }}</td>
              <td class="px-4 py-3">
                <span :class="doctor.is_active === 0 || doctor.is_active === false ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'" class="inline-flex rounded-full px-2.5 py-1 text-xs font-medium">
                  {{ doctor.is_active === 0 || doctor.is_active === false ? 'Nonaktif' : 'Aktif' }}
                </span>
              </td>
              <td class="px-4 py-3">
                <div class="flex items-center justify-center gap-1">
                  <button type="button" class="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800" title="Detail" @click="openDetail(doctor)">
                    <Eye class="h-5 w-5" />
                  </button>
                  <button type="button" class="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-amber-600 dark:hover:bg-slate-800" title="Ubah" @click="openEditForm(doctor)">
                    <Pencil class="h-5 w-5" />
                  </button>
                  <button v-if="doctor.is_active !== 0 && doctor.is_active !== false" type="button" class="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/30" title="Nonaktifkan" @click="deactivateDoctor(doctor)">
                    <Trash2 class="h-5 w-5" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="pagination.total_pages > 1" class="flex flex-col items-center justify-between gap-4 border-t border-slate-100 p-5 dark:border-slate-800 sm:flex-row">
        <div class="text-sm text-slate-500">
          Menampilkan {{ doctors.length ? (currentPage - 1) * perPage + 1 : 0 }}–{{ (currentPage - 1) * perPage + doctors.length }} dari {{ pagination.total }} data
        </div>
        <div class="inline-flex -space-x-px">
          <BaseButton variant="secondary" size="sm" class="rounded-r-none" :disabled="currentPage <= 1" @click="changePage(currentPage - 1)">Sebelumnya</BaseButton>
          <BaseButton variant="secondary" size="sm" class="rounded-l-none" :disabled="currentPage >= pagination.total_pages" @click="changePage(currentPage + 1)">Berikutnya</BaseButton>
        </div>
      </div>
    </div>
  </div>
</template>
