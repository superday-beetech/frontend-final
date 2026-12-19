<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Save, RefreshCw, ShieldCheck, Boxes, CalendarClock, Calculator } from 'lucide-vue-next'
import { organizationSettingsApi } from '@/modules/core/settings/api/organization-settings.api'
import { useOrganizationContext } from '@/modules/core/settings/composables/useOrganizationContext'
import type { OrganizationSettingScope } from '@/modules/core/settings/types/organization-settings.types'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'

type SettingName =
  | 'inventory.tracking_method'
  | 'inventory.issue_strategy'
  | 'inventory.costing_method'
  | 'inventory.requires_expiry'
  | 'inventory.allow_negative_stock'
  | 'inventory.stock_managed'

interface PolicyField {
  name: SettingName
  label: string
  description: string
  value: string
  options?: Array<{ label: string; value: string }>
}

const toast = useToast()
const context = useOrganizationContext()
const scope = ref<OrganizationSettingScope>('organization')
const loading = ref(false)
const saving = ref(false)
const fields = ref<PolicyField[]>([
  { name: 'inventory.tracking_method', label: 'Metode tracking', description: 'Identitas stok yang dilacak.', value: 'lot', options: [{ label: 'Tanpa tracking', value: 'none' }, { label: 'Lot / Batch', value: 'lot' }, { label: 'Serial', value: 'serial' }] },
  { name: 'inventory.issue_strategy', label: 'Strategi pengeluaran', description: 'Urutan pemilihan stok saat dikonsumsi.', value: 'fifo', options: [{ label: 'FIFO', value: 'fifo' }, { label: 'FEFO', value: 'fefo' }, { label: 'Manual', value: 'manual' }] },
  { name: 'inventory.costing_method', label: 'Metode costing', description: 'Metode penilaian biaya persediaan.', value: 'fifo', options: [{ label: 'FIFO', value: 'fifo' }, { label: 'Weighted Average', value: 'weighted_average' }] },
  { name: 'inventory.requires_expiry', label: 'Wajib tanggal kedaluwarsa', description: 'Mewajibkan tanggal kedaluwarsa pada penerimaan stok.', value: '0', options: [{ label: 'Tidak', value: '0' }, { label: 'Ya', value: '1' }] },
  { name: 'inventory.allow_negative_stock', label: 'Izinkan stok negatif', description: 'Mengizinkan transaksi ketika stok tersedia tidak mencukupi.', value: '0', options: [{ label: 'Tidak', value: '0' }, { label: 'Ya', value: '1' }] },
  { name: 'inventory.stock_managed', label: 'Kelola kuantitas stok', description: 'Aktifkan pengelolaan saldo persediaan untuk produk.', value: '1', options: [{ label: 'Aktif', value: '1' }, { label: 'Nonaktif', value: '0' }] },
])

const scopeLabel = computed(() => scope.value === 'organization' ? context.organizationName.value : context.unitName.value)

async function load(): Promise<void> {
  loading.value = true
  try {
    await context.ensureInitialized()
    const result = await organizationSettingsApi.index()
    const stored = new Map((result.settings ?? []).map(item => [item.name, String(item.value ?? '')]))
    fields.value = fields.value.map(field => ({ ...field, value: stored.get(field.name) || field.value }))
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error))
  } finally {
    loading.value = false
  }
}

async function save(): Promise<void> {
  if (saving.value || !context.ready.value) {
    if (!context.ready.value) toast.error('Organisasi aktif belum tersedia.')
    return
  }
  if (scope.value === 'unit' && !context.unitId.value) {
    toast.error('Pilih unit aktif sebelum menyimpan pengaturan unit.')
    return
  }

  const tracking = fields.value.find(field => field.name === 'inventory.tracking_method')?.value
  const issue = fields.value.find(field => field.name === 'inventory.issue_strategy')?.value
  const expiry = fields.value.find(field => field.name === 'inventory.requires_expiry')?.value === '1'
  if (expiry && tracking === 'none') {
    toast.error('Tanggal kedaluwarsa wajib memerlukan tracking Lot atau Serial.')
    return
  }
  if (issue !== 'fifo' && tracking === 'none') {
    toast.error('Strategi FEFO atau Manual memerlukan tracking Lot atau Serial.')
    return
  }

  saving.value = true
  try {
    for (const field of fields.value) {
      await organizationSettingsApi.save({
        name: field.name,
        value: field.value,
        scope: scope.value,
        label: field.label,
        type: 'inventory',
        input_type: 'dropdown',
        options: JSON.stringify(field.options ?? []),
      })
    }
    toast.success('Kebijakan inventory berhasil disimpan.')
    await load()
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error))
  } finally {
    saving.value = false
  }
}

onMounted(() => { void load() })
</script>

<template>
  <section class="space-y-5">
    <header class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <div class="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary-600"><ShieldCheck class="size-4" /> Inventory Settings</div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white">Inventory Policy</h1>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Atur kebijakan tracking, pengeluaran, costing, expiry, dan kontrol stok berdasarkan organisasi atau unit.</p>
      </div>
      <button type="button" :disabled="loading || saving" class="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50" @click="save">
        <Save class="size-4" /> {{ saving ? 'Menyimpan...' : 'Simpan kebijakan' }}
      </button>
    </header>

    <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Lingkup pengaturan</label>
      <select v-model="scope" :disabled="loading || saving" class="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white">
        <option value="organization">Organisasi — {{ context.organizationName }}</option>
        <option value="unit" :disabled="!context.unitId">Unit — {{ context.unitName }}</option>
      </select>
      <p class="mt-2 text-xs text-slate-500">Lingkup aktif: {{ scopeLabel }}. Pengaturan unit menjadi override dari organisasi.</p>
    </section>

    <div v-if="loading" class="rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-slate-800">Memuat kebijakan inventory...</div>
    <div v-else class="grid gap-3 lg:grid-cols-2">
      <article v-for="field in fields" :key="field.name" class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="mb-3 flex items-start gap-3">
          <div class="rounded-lg bg-primary-50 p-2 text-primary-700 dark:bg-primary-400/10 dark:text-primary-300">
            <CalendarClock v-if="field.name === 'inventory.requires_expiry'" class="size-5" />
            <Calculator v-else-if="field.name === 'inventory.costing_method'" class="size-5" />
            <Boxes v-else class="size-5" />
          </div>
          <div class="min-w-0 flex-1">
            <h2 class="font-semibold text-slate-900 dark:text-white">{{ field.label }}</h2>
            <p class="mt-1 text-xs text-slate-500">{{ field.description }}</p>
          </div>
        </div>
        <select v-model="field.value" :disabled="saving" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white">
          <option v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </article>
    </div>
    <p class="text-xs text-slate-500">Kebijakan ini menjadi default organisasi/unit. Pengaturan per produk tetap dapat menjadi override melalui konfigurasi inventory produk.</p>
    <div class="flex justify-end">
      <button type="button" :disabled="loading || saving" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200" @click="load"><RefreshCw class="size-4" /> Muat ulang</button>
    </div>
  </section>
</template>
