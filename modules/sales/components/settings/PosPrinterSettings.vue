<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { useToast } from '@/shared/composables/useToast'
import { printTemplateService, type PrintTemplate } from '@/modules/templates/services/printTemplateService'
import { printerConfigurationService, type PrinterConfiguration, type PrinterDeviceIdentity } from '@/modules/templates/services/printerConfigurationService'

const emit = defineEmits<{ close: [] }>()
const toast = useToast()
const LEGACY_KEY = 'pos.printer'
const LEGACY_MIGRATED_KEY = 'acn.printer.pos-legacy-migrated.v1'
let deviceIdentity: PrinterDeviceIdentity = { deviceKey: '', deviceName: 'Terminal Kasir', deviceType: 'cashier' }
let deviceConfiguration: PrinterConfiguration = { profiles: [], routes: { receipt: '', label: '', invoice: '', report: '', document: '' } }
let configVersion = 0
const savingSettings = ref(false)

interface PrinterSettings {
  paperWidth: '58' | '80'
  templateId: string
  autoPrint: boolean
  copies: number
}

function load(): PrinterSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? '{}') as Record<string, unknown>
    return {
      paperWidth: raw.paperWidth === '58' ? '58' : '80',
      templateId: raw.templateId == null ? '' : String(raw.templateId),
      autoPrint: raw.autoPrint === true,
      copies: Math.min(5, Math.max(1, Math.trunc(Number(raw.copies) || 1))),
    }
  } catch {
    return { paperWidth: '80', templateId: '', autoPrint: false, copies: 1 }
  }
}

const form = reactive<PrinterSettings>(load())
const templates = ref<PrintTemplate[]>([])
const loadingTemplates = ref(false)
const templateLoadFailed = ref(false)
const loadingDeviceSettings = ref(true)

async function loadTemplates(): Promise<void> {
  loadingTemplates.value = true
  templateLoadFailed.value = false
  try {
    templates.value = (await printTemplateService.list('pos'))
      .filter((template) => template.type === 'pos' && ['58mm', '80mm'].includes(template.paper_type) && Boolean(template.is_active))
    if (form.templateId && !templates.value.some((template) => template.id === Number(form.templateId))) {
      form.templateId = ''
    }
  } catch (error) {
    templateLoadFailed.value = true
    console.error('[POS printer] Gagal memuat template struk.', error)
  } finally {
    loadingTemplates.value = false
  }
}

watch(() => form.templateId, (id) => {
  if (!id) return
  const selected = templates.value.find((template) => template.id === Number(id))
  if (selected?.paper_type === '58mm') form.paperWidth = '58'
  if (selected?.paper_type === '80mm') form.paperWidth = '80'
})

async function loadDeviceSettings(): Promise<void> {
  loadingDeviceSettings.value = true
  try {
    const loaded = await printerConfigurationService.loadDevice()
    deviceIdentity = loaded.identity
    deviceConfiguration = loaded.configuration
    configVersion = loaded.configVersion
    if (loaded.configuration.pos) {
      form.paperWidth = loaded.configuration.pos.paperWidth
      form.templateId = loaded.configuration.pos.templateId == null ? '' : String(loaded.configuration.pos.templateId)
      form.autoPrint = loaded.configuration.pos.autoPrint
      form.copies = loaded.configuration.pos.copies
      try { localStorage.setItem(LEGACY_MIGRATED_KEY, '1') } catch { /* Server preferences remain authoritative. */ }
    } else if (localStorage.getItem(LEGACY_MIGRATED_KEY) === '1') {
      form.paperWidth = '80'
      form.templateId = ''
      form.autoPrint = false
      form.copies = 1
    }
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal memuat pengaturan printer terminal.')
  } finally {
    loadingDeviceSettings.value = false
  }
}

onMounted(async () => {
  await Promise.all([loadTemplates(), loadDeviceSettings()])
})

async function save(): Promise<void> {
  if (loadingDeviceSettings.value || savingSettings.value) { toast.warning('Tunggu sampai proses pengaturan terminal selesai.'); return }
  if (!deviceIdentity.deviceKey) { toast.error('Identitas terminal belum tersedia. Muat ulang pengaturan printer terlebih dahulu.'); return }
  const selected = form.templateId
    ? templates.value.find((template) => template.id === Number(form.templateId))
    : undefined
  if (form.templateId && !selected) {
    toast.warning('Template yang dipilih tidak tersedia. Muat ulang daftar template atau pilih otomatis.')
    return
  }
  deviceConfiguration.pos = {
    paperWidth: form.paperWidth === '58' ? '58' : '80',
    templateId: selected?.id ?? null,
    autoPrint: Boolean(form.autoPrint),
    copies: Math.min(5, Math.max(1, Math.trunc(Number(form.copies) || 1))),
  }
  savingSettings.value = true
  try {
    configVersion = await printerConfigurationService.save(deviceConfiguration, deviceIdentity, configVersion)
    try { localStorage.setItem(LEGACY_MIGRATED_KEY, '1') } catch { /* The database save has already succeeded. */ }
    toast.success('Pengaturan POS disimpan ke database untuk terminal ini.')
    emit('close')
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan pengaturan POS ke database.'
    if (message.toLowerCase().includes('telah berubah')) {
      await loadDeviceSettings()
      toast.warning('Pengaturan terminal berubah di tab lain. Data terbaru dimuat; periksa kembali sebelum menyimpan.')
    } else {
      toast.error(message)
    }
  } finally {
    savingSettings.value = false
  }
}
</script>

<template>
  <form class="flex flex-col gap-4" @submit.prevent="save">
    <div class="space-y-1.5">
      <label class="pos-label" for="pos-paper">Lebar kertas printer</label>
      <select id="pos-paper" v-model="form.paperWidth" class="pos-select" :disabled="loadingDeviceSettings || savingSettings">
        <option value="58">58 mm</option>
        <option value="80">80 mm</option>
      </select>
    </div>

    <div class="space-y-1.5">
      <label class="pos-label" for="pos-receipt-template">Template struk POS</label>
      <select id="pos-receipt-template" v-model="form.templateId" class="pos-select" :disabled="loadingTemplates || loadingDeviceSettings || savingSettings">
        <option value="">Otomatis berdasarkan lebar kertas</option>
        <option v-for="template in templates" :key="template.id" :value="String(template.id)">
          {{ template.name }} · {{ template.paper_type.toUpperCase() }}{{ template.is_default ? ' · Default' : '' }}
        </option>
      </select>
      <p v-if="loadingTemplates" class="text-xs text-slate-500">Memuat template dari Templates Designer…</p>
      <p v-else-if="templateLoadFailed" class="text-xs text-amber-600">Daftar template belum dapat dimuat. Pengaturan otomatis tetap dapat digunakan.</p>
      <p v-else-if="!templates.length" class="text-xs text-slate-500">Belum ada template POS aktif. Buat dan aktifkan template melalui Templates Designer.</p>
      <p v-else class="text-xs text-slate-500">Template yang dipilih digunakan pada preview dan cetak struk transaksi. Mode otomatis memilih template aktif sesuai lebar kertas.</p>
    </div>

    <label class="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-200">
      <input id="pos-autoprint" v-model="form.autoPrint" :disabled="loadingDeviceSettings || savingSettings" type="checkbox" class="pos-checkbox" />
      <span>Cetak struk otomatis setelah transaksi dikonfirmasi server</span>
    </label>
    <div class="space-y-1.5">
      <label class="pos-label" for="pos-copies">Jumlah salinan</label>
      <input id="pos-copies" v-model.number="form.copies" :disabled="loadingDeviceSettings || savingSettings" type="number" min="1" max="5" class="pos-input" />
    </div>
    <p class="text-xs text-slate-500">Pengaturan lebar kertas, template, cetak otomatis, dan jumlah salinan disimpan pada database untuk terminal ini. Pilihan printer fisik diatur pada Pengaturan Printer.</p>
    <button type="submit" class="pos-button pos-button-primary w-full" :disabled="loadingDeviceSettings || savingSettings">Simpan</button>
  </form>
</template>
