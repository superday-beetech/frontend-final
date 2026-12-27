<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { AlertCircle, Check, Eye, Plus, RefreshCw, Search, ShieldCheck, Truck, X } from '@lucide/vue'
import prescriptionService, { type Prescription, type PrescriptionPayload } from '../services/prescriptionService'
import productService, { type Product } from '@/modules/master/services/productService'
import doctorService, { type Doctor } from '@/modules/master/services/doctorService'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderPharmacyDocument } from '@/modules/pharmacy/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

const router = useRouter()
const loading = ref(false)
const saving = ref(false)
const showCreate = ref(false)
const rows = ref<Prescription[]>([])
const products = ref<Product[]>([])
const doctors = ref<Doctor[]>([])
const selected = ref<Prescription | null>(null)
const search = ref('')
const status = ref('')
const errorMessage = ref('')
const successMessage = ref('')
const reviewNotes = ref('')
const printPrescriptionDocument = computed<PrintDocumentData>(() => ({
  title: 'Resep Obat',
  number: selected.value?.prescription_number ?? '—',
  date: selected.value?.prescription_date ?? '—',
  status: selected.value?.status ?? '—',
  partyLabel: 'Pasien',
  partyName: selected.value?.patient_name ?? '—',
  metadata: [
    { label: 'Usia', value: selected.value?.patient_age ?? '—' },
    { label: 'Jenis kelamin', value: selected.value?.patient_gender ?? '—' },
    { label: 'Dokter', value: selected.value?.doctor_name ?? '—' },
    { label: 'SIP dokter', value: selected.value?.doctor_sip_number ?? '—' },
  ],
  columns: [
    { key: 'no', label: 'No', align: 'center' }, { key: 'product', label: 'Obat' },
    { key: 'quantity', label: 'Jumlah', align: 'right' }, { key: 'dose', label: 'Aturan dosis' },
    { key: 'usage', label: 'Aturan pakai' },
  ],
  rows: (selected.value?.items ?? []).map((item, index) => ({
    no: index + 1, product: item.product_name, quantity: String(item.quantity) + ' ' + (item.unit_name ?? ''),
    dose: item.dosage_instruction ?? '—', usage: item.usage_instruction ?? '—',
  })),
  notes: selected.value?.notes,
  footer: 'Dokumen resep. Penyerahan obat mengikuti pemeriksaan dan kewenangan tenaga farmasi. Cetakan bukan pengganti resep asli yang diwajibkan ketentuan.',
}))


const form = ref({
  patient_name: '',
  patient_age: '',
  patient_gender: '',
  doctor_id: '',
  prescription_date: new Date().toISOString().slice(0, 10),
  notes: '',
  items: [{ product_id: '', quantity: 1, dosage_instruction: '', usage_instruction: '' }],
})
function apiMessage(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim()) return value
  if (Array.isArray(value)) {
    const messages = value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    if (messages.length) return messages.join(' · ')
  }
  return fallback
}

function productFor(id: string) {
  return products.value.find(p => p.id === Number(id)) ?? null
}
function addItem() {
  form.value.items.push({ product_id: '', quantity: 1, dosage_instruction: '', usage_instruction: '' })
}
function removeItem(index: number) {
  if (form.value.items.length > 1) form.value.items.splice(index, 1)
}

async function load() {
  loading.value = true
  errorMessage.value = ''
  try {
    const [rx, productResult, doctorResult] = await Promise.all([
      prescriptionService.list({ per_page: 100, search: search.value || undefined, status: status.value || undefined }),
      productService.getAll({ per_page: 100, is_active: 1 }),
      doctorService.getAll({ per_page: 100 }),
    ])
    rows.value = rx.data?.data?.items ?? []
    products.value = productResult.data?.data?.items ?? []
    doctors.value = doctorResult.data?.data?.items ?? []
  } catch (error: any) {
    errorMessage.value = apiMessage(error?.response?.data?.message, 'Data resep gagal dimuat.')
  } finally {
    loading.value = false
  }
}

function resetForm() {
  form.value = {
    patient_name: '', patient_age: '', patient_gender: '', doctor_id: '',
    prescription_date: new Date().toISOString().slice(0, 10), notes: '',
    items: [{ product_id: '', quantity: 1, dosage_instruction: '', usage_instruction: '' }],
  }
}

async function createPrescription() {
  if (!form.value.patient_name.trim() || !form.value.items.length ||
      form.value.items.some(item => !productFor(item.product_id) || item.quantity <= 0)) return
  saving.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const payload: PrescriptionPayload = {
      patient_name: form.value.patient_name.trim(),
      patient_age: form.value.patient_age || undefined,
      patient_gender: form.value.patient_gender || undefined,
      doctor_id: form.value.doctor_id ? Number(form.value.doctor_id) : null,
      prescription_date: form.value.prescription_date,
      notes: form.value.notes || undefined,
      items: form.value.items.map(item => {
        const product = productFor(item.product_id)!
        return {
          product_id: product.id,
          unit_id: product.unit_id,
          quantity: Number(item.quantity),
          conversion_factor: 1,
          dosage_instruction: item.dosage_instruction || undefined,
          usage_instruction: item.usage_instruction || undefined,
        }
      }),
    }
    const response = await prescriptionService.create(payload)
    successMessage.value = apiMessage(response.data?.message, 'Resep berhasil dibuat.')
    showCreate.value = false
    resetForm()
    await load()
    if (response.data?.data) selected.value = response.data.data
  } catch (error: any) {
    errorMessage.value = apiMessage(error?.response?.data?.message, 'Resep gagal dibuat.')
  } finally {
    saving.value = false
  }
}

async function openDetail(row: Prescription) {
  errorMessage.value = ''
  try {
    const response = await prescriptionService.detail(row.id)
    selected.value = response.data?.data ?? null
    reviewNotes.value = selected.value?.review_notes ?? ''
  } catch (error: any) {
    errorMessage.value = apiMessage(error?.response?.data?.message, 'Detail resep gagal dimuat.')
  }
}

async function review(decision: 'reviewed' | 'rejected') {
  if (!selected.value) return
  if (decision === 'rejected' && !reviewNotes.value.trim()) {
    errorMessage.value = 'Alasan penolakan wajib diisi.'
    return
  }
  saving.value = true
  errorMessage.value = ''
  try {
    const response = await prescriptionService.review(selected.value.id, {
      decision,
      review_notes: reviewNotes.value,
    })
    selected.value = response.data?.data ?? selected.value
    successMessage.value = apiMessage(response.data?.message, 'Pemeriksaan resep disimpan.')
    await load()
  } catch (error: any) {
    errorMessage.value = apiMessage(error?.response?.data?.message, 'Pemeriksaan resep gagal.')
  } finally {
    saving.value = false
  }
}

function startPosHandover() {
  if (!selected.value || selected.value.status !== 'reviewed') return
  void router.push({ path: '/sales/pos', query: { prescription_id: String(selected.value.id) } })
}

function eventLabel(value: string) {
  return ({
    created: 'Resep dibuat',
    approved: 'Disetujui apoteker',
    rejected: 'Resep ditolak',
    dispensed: 'Obat diserahkan melalui POS',
  } as Record<string, string>)[value] || value
}
function statusLabel(value: string) {
  return ({ pending: 'Menunggu pemeriksaan', reviewed: 'Disetujui', rejected: 'Ditolak', dispensed: 'Diserahkan' } as Record<string, string>)[value] || value
}
function statusClass(value: string) {
  if (value === 'dispensed') return 'bg-emerald-100 text-emerald-700'
  if (value === 'reviewed') return 'bg-sky-100 text-sky-700'
  if (value === 'rejected') return 'bg-red-100 text-red-700'
  return 'bg-amber-100 text-amber-700'
}

onMounted(load)
</script>

<template>
  <div class="space-y-5 p-4 md:p-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p class="text-sm font-medium text-primary-600">Farmasi / Pelayanan Pasien</p>
        <h1 class="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">Resep & Penyerahan Obat</h1>
        <p class="mt-1 text-sm text-slate-500">Pencatatan resep, pemeriksaan apoteker, dan pengaitan ke transaksi POS yang sudah posted.</p>
      </div>
      <button class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white" @click="showCreate = true">
        <Plus class="h-4 w-4" /> Buat Resep
      </button>
    </div>

    <div class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
      <div class="flex gap-2"><ShieldCheck class="h-5 w-5 shrink-0" /><p>Resep harus diperiksa tenaga farmasi berwenang. Sistem mencatat proses dan menghubungkan transaksi; sistem tidak memberikan keputusan klinis otomatis.</p></div>
    </div>

    <div v-if="errorMessage" class="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700"><AlertCircle class="h-4 w-4" />{{ errorMessage }}</div>
    <div v-if="successMessage" class="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{{ successMessage }}</div>

    <div class="flex flex-wrap gap-2">
      <div class="relative min-w-56 flex-1">
        <Search class="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input v-model="search" class="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900" placeholder="Cari nomor resep / pasien / dokter" @keyup.enter="load">
      </div>
      <select v-model="status" class="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
        <option value="">Semua status</option><option value="pending">Menunggu</option><option value="reviewed">Disetujui</option><option value="rejected">Ditolak</option><option value="dispensed">Diserahkan</option>
      </select>
      <button class="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700" @click="load"><RefreshCw class="inline h-4 w-4" /> Muat</button>
    </div>

    <div class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
      <div v-if="loading" class="p-8 text-center text-sm text-slate-500">Memuat resep...</div>
      <div v-else-if="!rows.length" class="p-8 text-center text-sm text-slate-500">Belum ada data resep.</div>
      <div v-else class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead class="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800">
            <tr><th class="px-4 py-3">Nomor / Tanggal</th><th class="px-4 py-3">Pasien</th><th class="px-4 py-3">Dokter</th><th class="px-4 py-3">Status</th><th class="px-4 py-3"></th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="row in rows" :key="row.id">
              <td class="px-4 py-3"><div class="font-medium text-slate-900 dark:text-white">{{ row.prescription_number }}</div><div class="text-xs text-slate-500">{{ row.prescription_date }}</div></td>
              <td class="px-4 py-3">{{ row.patient_name }}</td><td class="px-4 py-3">{{ row.doctor_name || '—' }}</td>
              <td class="px-4 py-3"><span class="rounded-full px-2.5 py-1 text-xs font-medium" :class="statusClass(row.status)">{{ statusLabel(row.status) }}</span></td>
              <td class="px-4 py-3 text-right"><button class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700" @click="openDetail(row)"><Eye class="mr-1 inline h-3.5 w-3.5" />Detail</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="selected" class="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div><h2 class="font-semibold text-slate-900 dark:text-white">{{ selected.prescription_number }}</h2><p class="text-sm text-slate-500">{{ selected.patient_name }} · {{ selected.prescription_date }}</p></div>
        <div class="flex items-center gap-2">
          <PrintDocumentButton :renderer="renderPharmacyDocument" :document="printPrescriptionDocument" purpose="document" label="Cetak resep" />
          <button class="text-sm text-slate-500" @click="selected = null"><X class="h-4 w-4" /></button>
        </div>
      </div>
      <div class="mt-4 space-y-2">
        <div v-for="item in selected.items" :key="item.id" class="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800">
          <div class="font-medium">{{ item.product_name }} <span class="text-slate-500">({{ item.quantity }} {{ item.unit_name || '' }})</span></div>
          <div class="text-slate-500">{{ item.dosage_instruction || 'Aturan dosis belum diisi' }} · {{ item.usage_instruction || 'Aturan pakai belum diisi' }}</div>
        </div>
      </div>
      <div v-if="selected.events?.length" class="mt-4 border-t border-slate-200 pt-4 dark:border-slate-700">
        <h3 class="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Riwayat aktivitas resep</h3>
        <ol class="space-y-3">
          <li v-for="event in selected.events" :key="event.id" class="flex gap-3 text-sm">
            <span class="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary-500" />
            <div class="min-w-0 flex-1">
              <div class="font-medium text-slate-800 dark:text-slate-100">{{ eventLabel(event.event_type) }}</div>
              <p v-if="event.from_status || event.to_status" class="text-xs text-slate-500">
                Status: {{ event.from_status ? statusLabel(event.from_status) : '—' }} → {{ event.to_status ? statusLabel(event.to_status) : '—' }}
              </p>
              <p v-if="event.notes" class="text-slate-600 dark:text-slate-300">{{ event.notes }}</p>
              <p class="text-xs text-slate-500">
                {{ event.created_at }}
                <span v-if="event.actor_id"> · Petugas #{{ event.actor_id }}</span>
                <span v-else> · Petugas tidak tercatat</span>
                <span v-if="event.sale_id"> · Transaksi #{{ event.sale_id }}</span>
              </p>
            </div>
          </li>
        </ol>
      </div>
      <div v-if="selected.interaction_warnings?.length" class="mt-4 space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
        <p class="text-sm font-semibold text-amber-900 dark:text-amber-200">Peringatan interaksi obat dari referensi yang tersedia</p>
        <div v-for="(warning, index) in selected.interaction_warnings" :key="index" class="text-sm text-amber-900 dark:text-amber-100">
          <p class="font-medium">{{ warning.ingredient_a }} + {{ warning.ingredient_b }} · {{ warning.severity }}</p>
          <p>{{ warning.description }}</p>
          <p v-if="warning.management" class="text-xs">Catatan referensi: {{ warning.management }}</p>
          <p v-if="warning.source" class="text-xs">Sumber: {{ warning.source }}</p>
        </div>
        <p class="text-xs text-amber-800 dark:text-amber-200">Peringatan bukan keputusan klinis otomatis; apoteker wajib menilai sumber dan kondisi pasien.</p>
      </div>
      <div v-if="selected.status === 'pending'" class="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-700">
        <label class="block text-sm font-medium">Catatan pemeriksaan apoteker<textarea v-model="reviewNotes" rows="2" class="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm dark:border-slate-700 dark:bg-slate-800" /></label>
        <div class="flex flex-wrap gap-2">
          <button class="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50" :disabled="saving" @click="review('reviewed')"><Check class="mr-1 inline h-4 w-4" /> Setujui</button>
          <button class="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50" :disabled="saving || !reviewNotes.trim()" @click="review('rejected')"><X class="mr-1 inline h-4 w-4" /> Tolak</button>
        </div>
      </div>
      <div v-if="selected.status === 'reviewed'" class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
        <p class="text-sm text-slate-600 dark:text-slate-300">Resep disetujui. Muat item obat ke POS untuk pemeriksaan akhir dan pembayaran.</p>
        <button class="rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white" @click="startPosHandover"><Truck class="mr-1 inline h-4 w-4" /> Mulai penyerahan di POS</button>
      </div>
      <p v-if="selected.sale_id" class="mt-3 text-sm text-emerald-700">Terhubung dengan transaksi penjualan #{{ selected.sale_id }}.</p>
    </div>

    <div v-if="showCreate" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div class="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-900">
        <div class="flex items-center justify-between"><h2 class="text-lg font-semibold">Buat Resep</h2><button @click="showCreate = false"><X class="h-5 w-5" /></button></div>
        <div class="mt-4 grid gap-3 sm:grid-cols-2">
          <label class="text-sm font-medium sm:col-span-2">Nama pasien *<input v-model="form.patient_name" class="mt-1 w-full rounded-lg border border-slate-300 p-2 dark:border-slate-700 dark:bg-slate-800"></label>
          <label class="text-sm font-medium">Usia<input v-model="form.patient_age" class="mt-1 w-full rounded-lg border border-slate-300 p-2 dark:border-slate-700 dark:bg-slate-800"></label>
          <label class="text-sm font-medium">Jenis kelamin<select v-model="form.patient_gender" class="mt-1 w-full rounded-lg border border-slate-300 p-2 dark:border-slate-700 dark:bg-slate-800"><option value="">—</option><option value="male">Laki-laki</option><option value="female">Perempuan</option></select></label>
          <label class="text-sm font-medium">Dokter<select v-model="form.doctor_id" class="mt-1 w-full rounded-lg border border-slate-300 p-2 dark:border-slate-700 dark:bg-slate-800"><option value="">— Pilih dokter —</option><option v-for="doctor in doctors" :key="doctor.id" :value="String(doctor.id)" :disabled="Number(doctor.is_active) !== 1">{{ doctor.name }}{{ Number(doctor.is_active) === 1 ? "" : " (Nonaktif)" }}</option></select></label>
          <label class="text-sm font-medium">Tanggal resep<input v-model="form.prescription_date" type="date" class="mt-1 w-full rounded-lg border border-slate-300 p-2 dark:border-slate-700 dark:bg-slate-800"></label>
          <div class="sm:col-span-2">
            <div class="mb-2 flex items-center justify-between"><span class="text-sm font-semibold">Item obat</span><button type="button" class="text-sm font-medium text-primary-600" @click="addItem"><Plus class="mr-1 inline h-4 w-4" />Tambah obat</button></div>
            <div v-for="(item, index) in form.items" :key="index" class="mb-3 grid gap-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700 sm:grid-cols-2">
              <label class="text-sm font-medium sm:col-span-2">Produk<select v-model="item.product_id" class="mt-1 w-full rounded-lg border border-slate-300 p-2 dark:border-slate-700 dark:bg-slate-800"><option value="">— Pilih produk —</option><option v-for="product in products" :key="product.id" :value="String(product.id)">{{ product.sku }} · {{ product.name }}</option></select></label>
              <label class="text-sm font-medium">Jumlah<input v-model.number="item.quantity" type="number" min="0.001" step="0.001" class="mt-1 w-full rounded-lg border border-slate-300 p-2 dark:border-slate-700 dark:bg-slate-800"></label>
              <label class="text-sm font-medium">Aturan dosis<input v-model="item.dosage_instruction" class="mt-1 w-full rounded-lg border border-slate-300 p-2 dark:border-slate-700 dark:bg-slate-800" placeholder="Sesuai resep dokter"></label>
              <label class="text-sm font-medium">Aturan pakai<input v-model="item.usage_instruction" class="mt-1 w-full rounded-lg border border-slate-300 p-2 dark:border-slate-700 dark:bg-slate-800"></label>
              <div class="flex items-end justify-end"><button v-if="form.items.length > 1" type="button" class="text-sm text-red-600" @click="removeItem(index)">Hapus item</button></div>
            </div>
          </div>
          <label class="text-sm font-medium sm:col-span-2">Catatan<textarea v-model="form.notes" rows="2" class="mt-1 w-full rounded-lg border border-slate-300 p-2 dark:border-slate-700 dark:bg-slate-800" /></label>
        </div>
        <div class="mt-5 flex justify-end gap-2"><button class="rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-700" @click="showCreate = false">Batal</button><button class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" :disabled="saving || !form.patient_name.trim() || !form.items.length || form.items.some(item => !productFor(item.product_id) || item.quantity <= 0)" @click="createPrescription">{{ saving ? 'Menyimpan...' : 'Simpan Resep' }}</button></div>
      </div>
    </div>
  </div>
</template>
