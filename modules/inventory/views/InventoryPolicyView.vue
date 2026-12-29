<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Save, RefreshCw, ShieldCheck, Boxes, CalendarClock, Calculator } from '@lucide/vue'
import { inventoryService } from '../services/inventoryService'
import { organizationSettingsApi } from '@/modules/core/settings/api/organization-settings.api'
import { useOrganizationContext } from '@/modules/core/settings/composables/useOrganizationContext'
import type { OrganizationSettingInputType, OrganizationSettingScope } from '@/modules/core/settings/types/organization-settings.types'
import type { InventoryPolicyConfigurationResponse } from '../types/inventory'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'

interface PolicyField {
  name: string
  key: string
  label: string
  description: string
  type: string
  input: string
  value: string
  globalValue: string
  parentValue: string
  options: Array<{ label: string; value: string }>
}

const toast = useToast()
const context = useOrganizationContext()
const scope = ref<OrganizationSettingScope>('organization')
const loading = ref(false)
const saving = ref(false)
const configuration = ref<InventoryPolicyConfigurationResponse | null>(null)
const fields = ref<PolicyField[]>([])

const scopeLabel = computed(() => scope.value === 'organization' ? context.organizationName.value : context.unitName.value)

function applyScopeValues(): void {
  if (!configuration.value) return

  const values = configuration.value.values[scope.value]
  fields.value = configuration.value.fields.map(field => ({
    name: field.name,
    key: field.key,
    label: field.label,
    description: field.description,
    type: field.type,
    input: field.input,
    value: String(values[field.key] ?? field.default ?? ''),
    globalValue: String(field.values.global ?? field.default ?? ''),
    parentValue: String((scope.value === 'unit' ? field.values.organization : field.values.global) ?? field.default ?? ''),
    options: field.options.map(option => ({
      label: option.label,
      value: String(option.value),
    })),
  }))
}

function getValue(key: string): string {
  return fields.value.find(field => field.key === key)?.value ?? ''
}

function settingInputType(input: string): OrganizationSettingInputType {
  if (input === 'select') return 'dropdown'
  if (input === 'switch') return 'checkbox'
  if (input === 'number' || input === 'text') return 'input'

  const supported: OrganizationSettingInputType[] = [
    'input', 'textarea', 'radio', 'checkbox', 'dropdown', 'timezones', 'file',
  ]
  return supported.includes(input as OrganizationSettingInputType)
    ? input as OrganizationSettingInputType
    : 'input'
}

async function load(): Promise<void> {
  loading.value = true
  try {
    await context.ensureInitialized()
    configuration.value = await inventoryService.getPolicyConfiguration()
    applyScopeValues()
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
  if (fields.value.length === 0) {
    toast.error('Definisi kebijakan inventory belum tersedia.')
    return
  }

  const tracking = getValue('tracking_method')
  const issue = getValue('issue_strategy')
  const expiry = ['1', 'true'].includes(getValue('requires_expiry').toLowerCase())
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
      if (field.value === field.parentValue) {
        await organizationSettingsApi.deleteSettingIfExists({ name: field.name, scope: scope.value })
        continue
      }
      await organizationSettingsApi.save({
        name: field.name,
        value: field.value,
        scope: scope.value,
        label: field.label,
        type: 'inventory',
        input_type: settingInputType(field.input),
        options: JSON.stringify(field.options),
        help_text: field.description,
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

watch(scope, () => applyScopeValues())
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
      <p class="mt-2 text-xs text-slate-500">Lingkup aktif: {{ scopeLabel }}. Nilai global dikelola melalui Sistem → Pengaturan Aplikasi; organisasi dan unit hanya menyimpan override.</p>
    </section>

    <div v-if="loading" class="rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-slate-800">Memuat kebijakan inventory...</div>
    <div v-else class="grid gap-3 lg:grid-cols-2">
      <article v-for="field in fields" :key="field.name" class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="mb-3 flex items-start gap-3">
          <div class="rounded-lg bg-primary-50 p-2 text-primary-700 dark:bg-primary-400/10 dark:text-primary-300">
            <CalendarClock v-if="field.key === 'requires_expiry'" class="size-5" />
            <Calculator v-else-if="field.key === 'costing_method'" class="size-5" />
            <Boxes v-else class="size-5" />
          </div>
          <div class="min-w-0 flex-1">
            <h2 class="font-semibold text-slate-900 dark:text-white">{{ field.label }}</h2>
            <p class="mt-1 text-xs text-slate-500">{{ field.description }}</p>
            <p class="mt-1 text-xs text-slate-400">Default platform: <span class="font-medium text-slate-600 dark:text-slate-300">{{ field.globalValue }}</span></p>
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
