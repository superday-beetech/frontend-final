<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { AlertCircle, CheckCircle2, Save, Truck, UserRound, Workflow } from 'lucide-vue-next'
import pharmacyOperatingSettingsService, {
  type PharmacyOperatingMode,
  type PharmacyOperatingSettings,
} from '../services/operatingSettingsService'

const loading = ref(true)
const saving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const settings = ref<PharmacyOperatingSettings>({
  default_mode: 'distribution',
  patient_service_enabled: false,
  distribution_enabled: true,
  require_pharmacist_review: true,
  available_modes: ['distribution', 'patient', 'hybrid'],
  mode_labels: {
    distribution: 'Grosir & Distribusi',
    patient: 'Apotek & Pelayanan Pasien',
    hybrid: 'Gabungan',
  },
})

const modeOptions: Array<{ value: PharmacyOperatingMode; title: string; description: string }> = [
  {
    value: 'distribution',
    title: 'Grosir & Distribusi',
    description: 'Prioritas untuk pengadaan, penjualan grosir, pesanan pelanggan, pengiriman, dan retur.',
  },
  {
    value: 'hybrid',
    title: 'Gabungan',
    description: 'Mengaktifkan pelayanan pasien dan distribusi dalam satu unit usaha.',
  },
  {
    value: 'patient',
    title: 'Apotek & Pelayanan Pasien',
    description: 'Prioritas untuk resep, pemeriksaan apoteker, POS pasien, dan penyerahan obat.',
  },
]

const canSave = computed(() => {
  if (!settings.value.patient_service_enabled && !settings.value.distribution_enabled) return false
  if (settings.value.default_mode === 'patient' && !settings.value.patient_service_enabled) return false
  if (settings.value.default_mode === 'distribution' && !settings.value.distribution_enabled) return false
  if (settings.value.default_mode === 'hybrid' &&
      (!settings.value.patient_service_enabled || !settings.value.distribution_enabled)) return false
  return true
})

async function loadSettings() {
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await pharmacyOperatingSettingsService.get()
    if (response.data?.data) settings.value = response.data.data
  } catch (error: any) {
    errorMessage.value = error?.response?.data?.message || 'Pengaturan operasional gagal dimuat.'
  } finally {
    loading.value = false
  }
}

async function saveSettings() {
  if (!canSave.value || saving.value) return
  saving.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const response = await pharmacyOperatingSettingsService.save({
      default_mode: settings.value.default_mode,
      patient_service_enabled: settings.value.patient_service_enabled,
      distribution_enabled: settings.value.distribution_enabled,
      require_pharmacist_review: settings.value.require_pharmacist_review,
    })
    if (response.data?.data) settings.value = response.data.data
    successMessage.value = response.data?.message || 'Pengaturan berhasil disimpan.'
  } catch (error: any) {
    errorMessage.value = error?.response?.data?.message || 'Pengaturan gagal disimpan.'
  } finally {
    saving.value = false
  }
}

onMounted(loadSettings)
</script>

<template>
  <div class="space-y-6 p-4 md:p-6">
    <div>
      <p class="text-sm font-medium text-primary-600">Farmasi / Pengaturan</p>
      <h1 class="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">Mode Operasional Farmasi</h1>
      <p class="mt-2 max-w-3xl text-sm text-slate-500">
        Atur layanan utama per unit usaha. Modul pasien dan distribusi tetap memakai master produk,
        persediaan, batch, keuangan, dan akuntansi yang sama.
      </p>
    </div>

    <div v-if="loading" class="rounded-xl border border-slate-200 p-6 text-sm text-slate-500 dark:border-slate-700">
      Memuat pengaturan...
    </div>

    <template v-else>
      <div class="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
        <div class="flex items-start gap-3">
          <Truck class="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p class="font-semibold">Default ACN: Grosir & Distribusi</p>
            <p class="mt-1">Mode ini menjadi prioritas awal karena sesuai alur operasional pengadaan dan distribusi ACN. Pelayanan resep pasien dapat diaktifkan kapan pun tanpa membuat stok atau produk terpisah.</p>
          </div>
        </div>
      </div>

      <section class="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
        <h2 class="font-semibold text-slate-900 dark:text-white">Mode default unit</h2>
        <div class="mt-4 grid gap-3 lg:grid-cols-3">
          <label
            v-for="option in modeOptions"
            :key="option.value"
            class="cursor-pointer rounded-xl border p-4 transition"
            :class="settings.default_mode === option.value
              ? 'border-primary-500 bg-primary-50 ring-1 ring-primary-500 dark:bg-primary-950/30'
              : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'"
          >
            <input v-model="settings.default_mode" class="sr-only" type="radio" :value="option.value">
            <div class="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
              <Workflow v-if="option.value === 'hybrid'" class="h-5 w-5" />
              <UserRound v-else-if="option.value === 'patient'" class="h-5 w-5" />
              <Truck v-else class="h-5 w-5" />
              {{ option.title }}
            </div>
            <p class="mt-2 text-sm text-slate-500">{{ option.description }}</p>
          </label>
        </div>
      </section>

      <section class="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
        <h2 class="font-semibold text-slate-900 dark:text-white">Layanan yang diaktifkan</h2>
        <div class="mt-4 grid gap-4 md:grid-cols-2">
          <label class="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
            <input v-model="settings.distribution_enabled" type="checkbox" class="mt-1 h-4 w-4 rounded">
            <span>
              <span class="block font-medium text-slate-900 dark:text-white">Grosir & Distribusi</span>
              <span class="mt-1 block text-sm text-slate-500">PO, penerimaan, penjualan grosir, pengiriman, retur, pembayaran.</span>
            </span>
          </label>
          <label class="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
            <input v-model="settings.patient_service_enabled" type="checkbox" class="mt-1 h-4 w-4 rounded">
            <span>
              <span class="block font-medium text-slate-900 dark:text-white">Apotek & Pelayanan Pasien</span>
              <span class="mt-1 block text-sm text-slate-500">Resep, verifikasi apoteker, penyerahan obat, dan riwayat pasien.</span>
            </span>
          </label>
        </div>

        <label class="mt-4 flex cursor-pointer items-start gap-3 rounded-lg bg-slate-50 p-4 dark:bg-slate-800">
          <input v-model="settings.require_pharmacist_review" type="checkbox" class="mt-1 h-4 w-4 rounded">
          <span>
            <span class="block font-medium text-slate-900 dark:text-white">Wajib pemeriksaan apoteker sebelum resep diserahkan</span>
            <span class="mt-1 block text-sm text-slate-500">Pengaturan ini menjadi kontrol alur; sistem tidak menggantikan keputusan klinis apoteker.</span>
          </span>
        </label>
      </section>

      <div v-if="errorMessage" class="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">
        <AlertCircle class="h-4 w-4 shrink-0" /> {{ errorMessage }}
      </div>
      <div v-if="successMessage" class="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">
        <CheckCircle2 class="h-4 w-4 shrink-0" /> {{ successMessage }}
      </div>
      <div v-if="!canSave" class="text-sm text-amber-700 dark:text-amber-300">
        Mode default harus sesuai dengan layanan yang diaktifkan.
      </div>

      <div class="flex justify-end">
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="!canSave || saving"
          @click="saveSettings"
        >
          <Save class="h-4 w-4" />
          {{ saving ? 'Menyimpan...' : 'Simpan Pengaturan' }}
        </button>
      </div>
    </template>
  </div>
</template>
