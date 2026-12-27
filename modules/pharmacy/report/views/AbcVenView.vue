<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { RefreshCw, Save, Search, ShieldCheck } from '@lucide/vue'
import { useToast } from '@/shared/composables/useToast'
import { formatCurrency, formatNumber } from '@/core/utils/formatter'
import reportService, { type AbcVenFilters, type AbcVenItem, type AbcVenReport } from '../services/reportService'
import PrintDocumentButton from '@/modules/templates/components/PrintDocumentButton.vue'
import { renderPharmacyDocument } from '@/modules/pharmacy/printing/documentRenderer'
import type { PrintDocumentData } from '@/modules/templates/types/print'

defineOptions({ name: 'PharmacyAbcVenView' })

const toast = useToast()
const loading = ref(false)
const savingId = ref<number | null>(null)
const report = ref<AbcVenReport | null>(null)
const keyword = ref('')
const dateFrom = ref('')
const dateTo = ref('')
const abcClass = ref<AbcVenFilters['abc_class']>('')
const venClass = ref<AbcVenFilters['ven_class']>('')
const drafts = reactive<Record<number, { ven_class: string; notes: string }>>({})

const items = computed(() => report.value?.items ?? [])
const summary = computed(() => report.value?.summary)
const printAbcVenDocument = computed<PrintDocumentData>(() => ({
  title: 'Analisis ABC-VEN Persediaan Farmasi',
  number: 'ABC-VEN-' + dateFrom.value + '-' + dateTo.value,
  date: new Date().toLocaleDateString('id-ID'),
  status: 'Laporan',
  metadata: [
    { label: 'Periode awal', value: dateFrom.value },
    { label: 'Periode akhir', value: dateTo.value },
    { label: 'Jumlah produk', value: summary.value?.product_count ?? 0 },
    { label: 'Nilai pemakaian', value: formatCurrency(summary.value?.total_consumption_value ?? 0) },
  ],
  columns: [
    { key: 'sku', label: 'SKU' }, { key: 'product', label: 'Produk' },
    { key: 'abc', label: 'Kelas ABC' }, { key: 'ven', label: 'Kelas VEN' },
    { key: 'quantity', label: 'Pemakaian', align: 'right' },
    { key: 'value', label: 'Nilai pemakaian', align: 'right' },
    { key: 'share', label: 'Porsi %', align: 'right' },
  ],
  rows: items.value.map(item => ({
    sku: item.sku, product: item.product_name, abc: item.abc_class,
    ven: venLabel(item.ven_class), quantity: formatNumber(item.consumed_quantity),
    value: formatCurrency(item.consumption_value), share: formatNumber(item.consumption_share_pct),
  })),
  footer: 'Analisis ABC-VEN membantu prioritas pengendalian persediaan. Klasifikasi VEN mengikuti data yang ditetapkan pengguna berwenang.',
}))


function dateValue(date: Date): string {
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10)
}

function initializeDates(): void {
  const today = new Date()
  const from = new Date(today)
  from.setDate(from.getDate() - 365)
  dateFrom.value = dateValue(from)
  dateTo.value = dateValue(today)
}

function filters(): AbcVenFilters {
  return {
    date_from: dateFrom.value,
    date_to: dateTo.value,
    keyword: keyword.value.trim() || undefined,
    abc_class: abcClass.value || undefined,
    ven_class: venClass.value || undefined,
  }
}

async function loadData(): Promise<void> {
  if (loading.value) return
  if (!dateFrom.value || !dateTo.value || dateFrom.value > dateTo.value) {
    toast.error('Periode analisis tidak valid.')
    return
  }

  loading.value = true
  try {
    report.value = await reportService.getAbcVen(filters())
    for (const item of report.value.items) {
      drafts[item.product_id] = {
        ven_class: item.ven_class ?? '',
        notes: item.ven_notes ?? '',
      }
    }
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal memuat analisis ABC-VEN.')
    report.value = null
  } finally {
    loading.value = false
  }
}

async function saveVen(item: AbcVenItem): Promise<void> {
  const draft = drafts[item.product_id]
  if (!draft?.ven_class || !['V', 'E', 'N'].includes(draft.ven_class)) {
    toast.warning('Pilih klasifikasi VEN terlebih dahulu.')
    return
  }
  if (savingId.value !== null) return

  savingId.value = item.product_id
  try {
    await reportService.saveVenClassification({
      product_id: item.product_id,
      ven_class: draft.ven_class as 'V' | 'E' | 'N',
      notes: draft.notes.trim() || undefined,
    })
    toast.success(`Klasifikasi VEN ${item.product_name} berhasil disimpan.`)
    await loadData()
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal menyimpan klasifikasi VEN.')
  } finally {
    savingId.value = null
  }
}

function abcClassName(value: string): string {
  return value === 'A'
    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
    : value === 'B'
      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
}

function venLabel(value: string | null): string {
  if (value === 'V') return 'Vital'
  if (value === 'E') return 'Essential'
  if (value === 'N') return 'Non-essential'
  return 'Belum diklasifikasikan'
}

function matrixCount(abc: string, ven: string): number {
  return summary.value?.matrix[`${abc}${ven}`] ?? 0
}

onMounted(() => {
  initializeDates()
  void loadData()
})
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold text-slate-900 dark:text-slate-100">Analisis ABC-VEN</h1>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Prioritas pengendalian persediaan berdasarkan nilai pemakaian dan tingkat kepentingan klinis.
        </p>
      </div>
      <div class="flex items-center gap-2"><PrintDocumentButton :renderer="renderPharmacyDocument" :document="printAbcVenDocument" purpose="report" label="Cetak laporan" /><button type="button" class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50" :disabled="loading" @click="loadData">
        <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': loading }" />
        Perbarui analisis
      </button>
      </div>
    </div>

    <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="grid grid-cols-1 gap-3 md:grid-cols-12">
        <label class="text-sm md:col-span-3">
          Tanggal mulai
          <input v-model="dateFrom" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
        </label>
        <label class="text-sm md:col-span-3">
          Tanggal akhir
          <input v-model="dateTo" type="date" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
        </label>
        <label class="text-sm md:col-span-3">
          Cari produk
          <input v-model="keyword" type="search" placeholder="Nama, SKU, barcode" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" @keyup.enter="loadData" />
        </label>
        <div class="flex items-end md:col-span-3">
          <button type="button" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" :disabled="loading" @click="loadData">
            <Search class="mr-1 inline h-4 w-4" />
            Terapkan filter
          </button>
        </div>
        <label class="text-sm md:col-span-3">
          Kelas ABC
          <select v-model="abcClass" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
            <option value="">Semua kelas</option>
            <option value="A">A — nilai tinggi</option>
            <option value="B">B — nilai menengah</option>
            <option value="C">C — nilai rendah</option>
          </select>
        </label>
        <label class="text-sm md:col-span-3">
          Kelas VEN
          <select v-model="venClass" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
            <option value="">Semua klasifikasi</option>
            <option value="V">V — Vital</option>
            <option value="E">E — Essential</option>
            <option value="N">N — Non-essential</option>
            <option value="UNCLASSIFIED">Belum diklasifikasikan</option>
          </select>
        </label>
        <div class="flex items-end text-xs text-slate-500 md:col-span-6">
          ABC dihitung dari nilai pemakaian bersih (penjualan/pengiriman dikurangi retur penjualan). Ambang A 70%, B 20% berikutnya, C sisanya.
        </div>
      </div>
    </section>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs text-slate-500">Produk dianalisis</p>
        <p class="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">{{ summary?.product_count ?? 0 }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs text-slate-500">Nilai pemakaian bersih</p>
        <p class="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100">{{ formatCurrency(summary?.total_consumption_value ?? 0) }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs text-slate-500">Sudah diklasifikasikan VEN</p>
        <p class="mt-1 text-2xl font-semibold text-emerald-600">{{ (summary?.ven.V ?? 0) + (summary?.ven.E ?? 0) + (summary?.ven.N ?? 0) }}</p>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs text-slate-500">Belum diklasifikasikan VEN</p>
        <p class="mt-1 text-2xl font-semibold text-amber-600">{{ summary?.ven.unclassified ?? 0 }}</p>
      </div>
    </div>

    <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-semibold text-slate-900 dark:text-slate-100">Matriks prioritas ABC-VEN</h2>
        <p class="text-xs text-slate-500">Jumlah produk per kombinasi kelas</p>
      </div>
      <div class="grid grid-cols-3 gap-2">
        <template v-for="abc in ['A', 'B', 'C']" :key="abc">
          <div v-for="ven in ['V', 'E', 'N']" :key="`${abc}${ven}`" class="rounded-lg border border-slate-200 p-3 text-center dark:border-slate-800">
            <div class="text-xs text-slate-500">{{ abc }}{{ ven }}</div>
            <div class="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100">{{ matrixCount(abc, ven) }}</div>
          </div>
        </template>
      </div>
      <div class="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
        <span>A: {{ summary?.abc.A.count ?? 0 }} produk</span>
        <span>B: {{ summary?.abc.B.count ?? 0 }} produk</span>
        <span>C: {{ summary?.abc.C.count ?? 0 }} produk</span>
      </div>
    </section>

    <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div>
          <h2 class="font-semibold text-slate-900 dark:text-slate-100">Daftar klasifikasi produk</h2>
          <p class="text-xs text-slate-500">Kelas ABC otomatis; kelas VEN ditetapkan dan disimpan oleh petugas farmasi.</p>
        </div>
        <span class="text-xs text-slate-500">{{ items.length }} produk</span>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
          <thead class="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-950/50">
            <tr>
              <th class="px-3 py-3 text-left">Produk</th>
              <th class="px-3 py-3 text-center">ABC</th>
              <th class="px-3 py-3 text-right">Qty pemakaian</th>
              <th class="px-3 py-3 text-right">Nilai pemakaian</th>
              <th class="px-3 py-3 text-right">Kontribusi</th>
              <th class="px-3 py-3 text-left">VEN</th>
              <th class="px-3 py-3 text-left">Catatan klinis</th>
              <th class="px-3 py-3 text-center">Simpan</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-if="loading">
              <td colspan="8" class="px-3 py-8 text-center text-slate-500">Menghitung klasifikasi persediaan...</td>
            </tr>
            <tr v-else-if="items.length === 0">
              <td colspan="8" class="px-3 py-8 text-center text-slate-500">Tidak ada produk pada filter ini.</td>
            </tr>
            <tr v-for="item in items" :key="item.product_id" class="align-top hover:bg-slate-50 dark:hover:bg-slate-800/40">
              <td class="px-3 py-3">
                <div class="font-medium text-slate-900 dark:text-slate-100">{{ item.product_name }}</div>
                <div class="text-xs text-slate-500">{{ item.sku }} · {{ item.category_name || '-' }}</div>
              </td>
              <td class="px-3 py-3 text-center">
                <span class="inline-flex rounded-full px-2.5 py-1 text-xs font-semibold" :class="abcClassName(item.abc_class)">{{ item.abc_class }}</span>
              </td>
              <td class="px-3 py-3 text-right tabular-nums">{{ formatNumber(item.consumed_quantity) }} {{ item.unit_abbreviation || '' }}</td>
              <td class="px-3 py-3 text-right tabular-nums">{{ formatCurrency(item.consumption_value) }}</td>
              <td class="px-3 py-3 text-right tabular-nums">{{ formatNumber(item.consumption_share_pct) }}%</td>
              <td class="min-w-[150px] px-3 py-3">
                <select v-model="drafts[item.product_id].ven_class" class="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
                  <option value="">Pilih VEN</option>
                  <option value="V">V — Vital</option>
                  <option value="E">E — Essential</option>
                  <option value="N">N — Non-essential</option>
                </select>
                <p class="mt-1 text-xs text-slate-500">{{ venLabel(item.ven_class) }}</p>
              </td>
              <td class="min-w-[220px] px-3 py-3">
                <textarea v-model="drafts[item.product_id].notes" rows="2" maxlength="2000" placeholder="Alasan tingkat kepentingan klinis..." class="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"></textarea>
              </td>
              <td class="px-3 py-3 text-center">
                <button type="button" class="inline-flex items-center gap-1 rounded-lg bg-primary-600 px-2.5 py-2 text-xs font-medium text-white hover:bg-primary-700 disabled:opacity-50" :disabled="savingId !== null" @click="saveVen(item)">
                  <Save class="h-3.5 w-3.5" />
                  {{ savingId === item.product_id ? 'Simpan...' : 'Simpan' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">
      <div class="flex items-start gap-2">
        <ShieldCheck class="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p class="font-semibold">Panduan penetapan VEN</p>
          <p class="mt-1">Vital: obat yang sangat penting untuk penyelamatan jiwa atau tidak memiliki alternatif memadai. Essential: obat penting untuk layanan utama dengan alternatif yang tersedia. Non-essential: obat pendukung atau non-kritis. Penetapan harus dilakukan petugas farmasi berdasarkan formularium dan kebijakan fasilitas, bukan disimpulkan otomatis dari nilai pemakaian.</p>
        </div>
      </div>
    </section>
  </div>
</template>
