<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Printer, RefreshCw, Plus, Save, Trash2, AlertCircle } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import { useToast } from '@/shared/composables/useToast'
import { printerConfigurationService, type PrinterProfile, type PrintAdapter, type PrintPurpose, type PrinterConfiguration, type PrinterDeviceIdentity } from '../services/printerConfigurationService'
import { printerAdapterRegistry } from '@/shared/platform/printer-adapter-registry'
import { usePlatformConfiguration } from '@/shared/platform/platform-configuration'

const toast = useToast()
const config = reactive<PrinterConfiguration>({ profiles: [], routes: { receipt: '', label: '', invoice: '', report: '', document: '' } })
const identity = reactive<PrinterDeviceIdentity>({ deviceKey: '', deviceName: 'Terminal Kasir', deviceType: 'cashier' })
const registered = ref(false)
const loadingDevice = ref(true)
const deviceSource = ref<'database' | 'cache'>('cache')
let configVersion = 0
const saving = ref(false)
async function reloadDeviceConfiguration(): Promise<void> {
  loadingDevice.value = true
  try {
    const loaded = await printerConfigurationService.loadDevice()
    Object.assign(identity, loaded.identity)
    config.profiles.splice(0, config.profiles.length, ...loaded.configuration.profiles)
    Object.assign(config.routes, loaded.configuration.routes)
    if (loaded.configuration.pos) config.pos = loaded.configuration.pos
    else delete config.pos
    configVersion = loaded.configVersion
    registered.value = loaded.registered
    deviceSource.value = loaded.source
  } finally {
    loadingDevice.value = false
  }
}
onMounted(async () => {
  try { await reloadDeviceConfiguration() }
  catch (error) { toast.error(error instanceof Error ? error.message : 'Gagal memuat konfigurasi printer terminal.') }
})
const platformConfiguration = usePlatformConfiguration()
const adapterOptions = computed(() => {
  if (!platformConfiguration.initialized.value) return []
  return printerAdapterRegistry.list().filter((driver) =>
    platformConfiguration.resolve(undefined, ['printer.adapter.' + driver.id]) !== null,
  )
})
const adapter = ref<PrintAdapter>('')
watch(adapterOptions, (options) => {
  if (!options.some((driver) => driver.id === adapter.value)) {
    const preferred = platformConfiguration.policy.value.defaultPrinterAdapterId
    adapter.value = options.find((driver) => driver.id === preferred)?.id ?? options[0]?.id ?? ''
  }
}, { immediate: true })
const detected = ref<string[]>([])
const selectedDevices = ref<string[]>([])
const detecting = ref(false)
const detectionError = ref('')
watch(adapter, () => { detected.value = []; selectedDevices.value = []; detectionError.value = '' })
const purposes: Array<{ value: PrintPurpose; label: string; description: string }> = [
  { value: 'receipt', label: 'Struk transaksi', description: 'POS dan kasir' },
  { value: 'label', label: 'Label produk', description: 'Barcode, QR, label harga' },
  { value: 'invoice', label: 'Invoice', description: 'Penjualan dan pembelian' },
  { value: 'report', label: 'Laporan', description: 'Laporan operasional dan keuangan' },
  { value: 'document', label: 'Dokumen lainnya', description: 'Dokumen umum' },
]
function createProfileId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.random() * 16 | 0
    return (char === 'x' ? random : (random & 0x3 | 0x8)).toString(16)
  })
}
function isAdapterAvailable(profile: PrinterProfile): boolean {
  return platformConfiguration.resolve(undefined, ['printer.adapter.' + profile.adapter]) !== null
}
function profilesForPurpose(purpose: PrintPurpose): PrinterProfile[] {
  const protocol = purpose === 'receipt' || purpose === 'label' ? 'html' : purpose === 'invoice' || purpose === 'report' ? 'pdf' : null
  return config.profiles.filter((profile) => {
    const driver = printerAdapterRegistry.get(profile.adapter)
    return Boolean(driver && isAdapterAvailable(profile) && (!protocol || driver.protocols.includes(protocol)))
  })
}
const selectedCount = computed(() => config.profiles.length)
const testingProfileId = ref('')
const testingPurpose = ref('')
async function testProfile(profile: PrinterProfile): Promise<void> {
  if (!isAdapterAvailable(profile)) { toast.warning('Adapter printer tidak diizinkan atau tidak tersedia pada runtime ini.'); return }
  testingProfileId.value = profile.id
  try { await printerConfigurationService.testProfile(profile, 'Uji profil printer'); toast.success('Perintah test print dikirim. Periksa hasil cetak pada perangkat.') }
  catch (error) { toast.error(error instanceof Error ? error.message : 'Test print gagal.') }
  finally { testingProfileId.value = '' }
}
async function testPurpose(purpose: PrintPurpose, label: string): Promise<void> {
  testingPurpose.value = purpose
  const profileId = config.routes[purpose]
  const profile = config.profiles.find(item => item.id === profileId) ?? null
  if (profile && !isAdapterAvailable(profile)) {
    toast.warning('Pemetaan memakai adapter yang tidak tersedia atau tidak diizinkan pada runtime ini.')
    testingPurpose.value = ''
    return
  }
  try { await printerConfigurationService.testProfile(profile, label); toast.success(profile ? 'Perintah test print pemetaan dikirim. Periksa printer tujuan.' : 'Dialog test print adapter default dibuka.') }
  catch (error) { toast.error(error instanceof Error ? error.message : 'Test print pemetaan gagal.') }
  finally { testingPurpose.value = '' }
}
function hasProfile(deviceName: string): boolean {
  return config.profiles.some(profile => profile.adapter === adapter.value && profile.deviceName === deviceName)
}
function createProfile(deviceName: string, notify = true): boolean {
  if (!deviceName.trim() || hasProfile(deviceName)) {
    if (notify && deviceName.trim()) toast.warning('Printer tersebut sudah memiliki profil pada terminal ini.')
    return false
  }
  const driver = printerAdapterRegistry.get(adapter.value)
  if (!driver) { toast.warning('Adapter printer tidak tersedia pada runtime ini.'); return false }
  const protocol = driver.protocols.includes('html') ? 'html' : 'pdf'
  const profile: PrinterProfile = {
    id: createProfileId(), name: deviceName, adapter: adapter.value, deviceName,
    connection: 'system', protocol, paperWidthMm: 80, paperHeightMm: 0,
    marginMm: 0, isDefault: config.profiles.length === 0,
  }
  config.profiles.push(profile)
  if (profile.isDefault) {
    if (profile.protocol === 'html') {
      config.routes.receipt = profile.id
      config.routes.label = profile.id
    } else {
      config.routes.invoice = profile.id
      config.routes.report = profile.id
      config.routes.document = profile.id
    }
  }
  if (notify) toast.success('Profil ' + deviceName + ' ditambahkan. Atur media dan tujuan cetaknya.')
  return true
}
function addSelectedDevices(): void {
  const selected = [...selectedDevices.value]
  let added = 0
  for (const device of selected) if (createProfile(device, false)) added++
  selectedDevices.value = []
  toast.success(added ? added + ' profil printer berhasil ditambahkan.' : 'Tidak ada printer baru untuk ditambahkan.')
}
function addAllDetected(): void {
  let added = 0
  for (const device of detected.value) if (createProfile(device, false)) added++
  selectedDevices.value = []
  toast.success(added ? added + ' dari ' + detected.value.length + ' printer berhasil ditambahkan.' : 'Semua printer yang terdeteksi sudah memiliki profil.')
}
async function detect(): Promise<void> {
  detecting.value = true; detectionError.value = ''; detected.value = []
  try {
    const devices = await printerConfigurationService.detect(adapter.value)
    detected.value = [...new Set(devices.map(name => name.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
    if (!detected.value.length) detectionError.value = 'Tidak ada printer yang terdeteksi.'
  }
  catch (error) { detectionError.value = error instanceof Error ? error.message : 'Deteksi printer gagal.' }
  finally { detecting.value = false }
}
function removeProfile(id: string): void {
  config.profiles.splice(0, config.profiles.length, ...config.profiles.filter(profile => profile.id !== id))
  Object.keys(config.routes).forEach(key => { if (config.routes[key as PrintPurpose] === id) config.routes[key as PrintPurpose] = '' })
}
async function save(): Promise<void> {
  if (loadingDevice.value || saving.value) return
  if (!identity.deviceKey || !identity.deviceName.trim()) { toast.warning('Identitas dan nama perangkat wajib tersedia.'); return }
  const unavailablePurposes = purposes
    .filter((purpose) => {
      const profileId = config.routes[purpose.value]
      const profile = config.profiles.find((item) => item.id === profileId)
      return Boolean(profile && !isAdapterAvailable(profile))
    })
    .map((purpose) => purpose.label)
  if (unavailablePurposes.length) {
    toast.warning('Pemetaan berikut menggunakan adapter yang tidak tersedia atau tidak diizinkan: ' + unavailablePurposes.join(', '))
    return
  }
  const incompatiblePurposes: PrintPurpose[] = (['receipt', 'label'] as const).filter(purpose => {
    const profile = config.profiles.find(item => item.id === config.routes[purpose])
    return Boolean(profile && profile.protocol !== 'html')
  })
  for (const purpose of ['report', 'invoice'] as const) {
    const profile = config.profiles.find(item => item.id === config.routes[purpose])
    if (profile && !printerAdapterRegistry.get(profile.adapter)?.protocols.includes('pdf')) incompatiblePurposes.push(purpose)
  }
  if (incompatiblePurposes.length) {
    incompatiblePurposes.forEach(purpose => { config.routes[purpose] = '' })
    toast.warning('Pemetaan yang tidak cocok dengan protokol printer dikosongkan. Periksa kembali lalu simpan.')
    return
  }
  saving.value = true
  try {
    configVersion = await printerConfigurationService.save(config, identity, configVersion)
    registered.value = true
    deviceSource.value = 'database'
    toast.success('Pengaturan printer perangkat berhasil disimpan ke database.')
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Pengaturan printer gagal disimpan ke database.'
    if (message.toLowerCase().includes('telah berubah')) {
      try {
        await reloadDeviceConfiguration()
        toast.warning('Konfigurasi terbaru dari terminal lain sudah dimuat. Periksa kembali lalu simpan ulang perubahan Anda.')
      } catch {
        toast.error(message)
      }
    } else {
      toast.error(message)
    }
  } finally {
    saving.value = false
  }
}
function adapterLabel(value: PrintAdapter): string { return printerAdapterRegistry.get(value)?.label ?? value }
function adapterDescription(value: PrintAdapter): string { return printerAdapterRegistry.get(value)?.description ?? 'Adapter belum menyediakan deskripsi.' }
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
    <header class="flex flex-wrap items-start justify-between gap-3">
      <div><div class="flex items-center gap-2 text-sm text-slate-500"><Printer class="h-4 w-4" /> Pengaturan perangkat</div><h1 class="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">Pengaturan Printer</h1><p class="mt-1 max-w-3xl text-sm text-slate-500">Kelola perangkat, metode koneksi, protokol, ukuran media, dan tentukan printer untuk setiap kebutuhan cetak. Desain template tetap terpisah dari perangkat.</p></div>
      <div class="flex flex-wrap gap-2">
        <RouterLink to="/settings/devices" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800">Perangkat & Jaringan</RouterLink>
        <button type="button" class="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700" :disabled="loadingDevice || saving" @click="save"><Save class="h-4 w-4" /> Simpan pengaturan</button>
      </div>
    </header>

    <section class="rounded-xl border border-blue-200 bg-white p-4 dark:border-blue-900 dark:bg-slate-900">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div><h2 class="font-semibold text-slate-900 dark:text-white">Identitas terminal ini</h2><p class="mt-1 text-sm text-slate-500">Setiap komputer server yang menjalankan aplikasi, komputer kasir, atau workstation memiliki identitas printer sendiri.</p></div>
        <span class="rounded-full px-3 py-1 text-xs font-medium" :class="registered ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'">{{ loadingDevice ? 'Memuat…' : registered ? 'Terdaftar di database' : deviceSource === 'cache' ? 'Belum tersinkron / offline' : 'Belum terdaftar' }}</span>
      </div>
      <div class="mt-4 grid gap-3 md:grid-cols-3">
        <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Nama terminal
          <input v-model="identity.deviceName" :disabled="saving" maxlength="120" placeholder="Contoh: Kasir 01 / Server Gudang" class="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-600 dark:bg-slate-800" />
        </label>
        <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Jenis perangkat
          <select v-model="identity.deviceType" :disabled="saving" class="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-800">
            <option value="server">Server</option><option value="cashier">Komputer kasir</option><option value="workstation">Workstation</option>
          </select>
        </label>
        <div class="text-xs font-medium text-slate-600 dark:text-slate-300">ID perangkat
          <div class="mt-1 flex h-10 items-center rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">{{ identity.deviceKey }}</div>
        </div>
      </div>
      <p class="mt-3 text-xs text-slate-500">ID dibuat dan disimpan pada browser/perangkat ini. Database mengikat profil printer ke organisasi, unit aktif, dan ID terminal tersebut. Jangan salin ID terminal ke komputer lain. Jenis Server di sini berarti terminal aplikasi pada mesin server, bukan daemon cetak backend tanpa browser.</p>
    </section>

    <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <h2 class="font-semibold text-slate-900 dark:text-white">Deteksi perangkat printer</h2>
      <p class="mt-1 text-sm text-slate-500">Pilih adapter yang telah terdaftar dan didukung oleh runtime perangkat ini. Adapter baru dapat ditambahkan tanpa mengubah halaman ini.</p>
      <div class="mt-4 grid gap-3 md:grid-cols-[220px_1fr_auto]">
        <label class="text-xs font-medium text-slate-600 dark:text-slate-300">Metode / runtime
          <select v-model="adapter" :disabled="detecting || saving" class="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-800">
            <option v-for="driver in adapterOptions" :key="driver.id" :value="driver.id">{{ driver.label }}</option>
          </select>
        </label>
        <div class="flex items-end"><div class="w-full rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"><b>{{ adapterLabel(adapter) }}</b><p class="mt-1">{{ adapterDescription(adapter) }}</p></div></div>
        <button type="button" class="inline-flex h-10 items-center justify-center gap-2 self-end rounded-lg border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600" :disabled="detecting || loadingDevice || saving || !adapter" @click="detect"><RefreshCw class="h-4 w-4" :class="detecting ? 'animate-spin' : ''" /> {{ detecting ? 'Mendeteksi…' : 'Deteksi printer' }}</button>
      </div>
      <div v-if="detected.length" class="mt-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="text-sm font-medium text-slate-700 dark:text-slate-200">{{ detected.length }} perangkat ditemukan · {{ detected.filter(hasProfile).length }} sudah memiliki profil</p>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600" :disabled="saving || !detected.some(device => !hasProfile(device))" @click="addAllDetected"><Plus class="mr-1 inline h-3 w-3" /> Tambahkan semua</button>
            <button type="button" class="rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50" :disabled="saving || !selectedDevices.some(device => !hasProfile(device))" @click="addSelectedDevices"><Plus class="mr-1 inline h-3 w-3" /> Tambahkan terpilih ({{ selectedDevices.length }})</button>
          </div>
        </div>
        <div class="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
          <label v-for="device in detected" :key="device" class="flex flex-wrap items-center justify-between gap-3 px-3 py-3 text-sm">
            <span class="flex min-w-0 items-center gap-3"><input v-model="selectedDevices" type="checkbox" :value="device" :disabled="saving || hasProfile(device)" class="h-4 w-4 rounded border-slate-300 text-blue-600" /><Printer class="h-4 w-4 shrink-0 text-slate-500" /><span class="truncate font-medium text-slate-800 dark:text-slate-100">{{ device }}</span></span>
            <span v-if="hasProfile(device)" class="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">Sudah terdaftar</span>
            <span v-else class="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">Tersedia</span>
          </label>
        </div>
      </div>
      <p v-if="detectionError" class="mt-3 flex items-center gap-2 text-sm text-amber-700"><AlertCircle class="h-4 w-4" />{{ detectionError }}</p>
    </section>

    <section class="space-y-3">
      <div class="flex items-center justify-between"><div><h2 class="font-semibold text-slate-900 dark:text-white">Profil printer terpasang</h2><p class="text-xs text-slate-500">{{ selectedCount }} profil terdaftar</p></div></div>
      <div v-if="!config.profiles.length" class="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Belum ada profil. Pilih adapter yang tersedia lalu jalankan deteksi.</div>
      <article v-for="profile in config.profiles" :key="profile.id" class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <div class="mb-4 flex flex-wrap items-start justify-between gap-3"><div class="flex items-center gap-3"><div class="rounded-lg bg-blue-50 p-2 text-blue-700"><Printer class="h-5 w-5" /></div><div><h3 class="font-semibold text-slate-900 dark:text-white">{{ profile.name }}</h3><p class="text-xs text-slate-500">{{ adapterLabel(profile.adapter) }} · {{ profile.deviceName }}</p><span v-if="profile.adapter === adapter" class="mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium" :class="detected.includes(profile.deviceName) ? 'bg-emerald-50 text-emerald-700' : detected.length ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'">{{ detected.includes(profile.deviceName) ? 'Terdeteksi' : detected.length ? 'Tidak terdeteksi pada pemindaian terakhir' : 'Status belum diperiksa' }}</span></div></div><div class="flex items-center gap-2"><button type="button" class="inline-flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50 dark:border-blue-900 dark:text-blue-300" :disabled="!!testingProfileId || !!testingPurpose || loadingDevice || saving || !isAdapterAvailable(profile)" @click="testProfile(profile)"><Printer class="h-4 w-4" />{{ testingProfileId === profile.id ? 'Mengirim…' : 'Test print' }}</button><button type="button" class="rounded-lg p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-50" title="Hapus profil" :disabled="saving" @click="removeProfile(profile.id)"><Trash2 class="h-4 w-4" /></button></div></div>
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label class="text-xs text-slate-500">Nama profil<input v-model="profile.name" :disabled="saving" class="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-white" /></label>
          <label class="text-xs text-slate-500">Jenis koneksi<select v-model="profile.connection" :disabled="saving" class="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2 text-sm dark:border-slate-600 dark:bg-slate-800"><option value="system">Driver sistem</option><option value="usb">USB</option><option value="bluetooth">Bluetooth</option><option value="network">LAN / Wi-Fi</option></select></label>
          <label class="text-xs text-slate-500">Protokol<select v-model="profile.protocol" :disabled="saving" class="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2 text-sm dark:border-slate-600 dark:bg-slate-800"><option value="html">HTML / Driver</option><option value="pdf">PDF</option><option value="raw">RAW / ESC-P (dot matrix)</option><option value="escpos" disabled>ESC/POS (belum diaktifkan)</option><option value="tspl" disabled>TSPL (belum diaktifkan)</option><option value="zpl" disabled>ZPL (belum diaktifkan)</option></select></label>
          <label class="text-xs text-slate-500">Lebar media (mm)<input v-model.number="profile.paperWidthMm" :disabled="saving" type="number" min="1" max="1000" class="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2 text-sm dark:border-slate-600 dark:bg-slate-800" /></label>
          <label class="text-xs text-slate-500">Tinggi media (mm, 0 = kontinu)<input v-model.number="profile.paperHeightMm" :disabled="saving" type="number" min="0" max="2000" class="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2 text-sm dark:border-slate-600 dark:bg-slate-800" /></label>
        </div>
        <label class="mt-3 block max-w-xs text-xs text-slate-500">Margin (mm)<input v-model.number="profile.marginMm" :disabled="saving" type="number" min="0" max="30" step="0.5" class="mt-1 h-9 w-full rounded-lg border border-slate-300 px-2 text-sm dark:border-slate-600 dark:bg-slate-800" /></label>
        <p class="mt-2 text-xs text-slate-500">Jenis koneksi adalah metadata profil. USB, Bluetooth, dan LAN/Wi-Fi harus sudah dipair atau disediakan oleh driver sistem maupun adapter perangkat yang aktif.</p>
      </article>
    </section>

    <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <div class="mb-3"><h2 class="font-semibold text-slate-900 dark:text-white">Pemetaan kebutuhan cetak</h2><p class="text-sm text-slate-500">Tentukan profil printer untuk masing-masing proses. Template tidak menyimpan pilihan perangkat.</p></div>
      <div class="divide-y divide-slate-100 dark:divide-slate-700">
        <div v-for="purpose in purposes" :key="purpose.value" class="grid gap-2 py-3 sm:grid-cols-[1fr_minmax(220px,280px)_auto] sm:items-center"><div><p class="text-sm font-medium text-slate-800 dark:text-slate-100">{{ purpose.label }}</p><p class="text-xs text-slate-500">{{ purpose.description }}</p></div><select v-model="config.routes[purpose.value]" :disabled="saving" class="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-800"><option value="">Gunakan adapter default</option><option v-for="profile in profilesForPurpose(purpose.value)" :key="profile.id" :value="profile.id">{{ profile.name }} · {{ adapterLabel(profile.adapter) }} · {{ profile.protocol.toUpperCase() }}</option></select><button type="button" class="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 text-xs font-medium hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:hover:bg-slate-800" :disabled="!!testingPurpose || !!testingProfileId || loadingDevice || saving" @click="testPurpose(purpose.value, purpose.label)"><Printer class="h-4 w-4" />{{ testingPurpose === purpose.value ? 'Mengirim…' : 'Test print' }}</button></div>
      </div>
    </section>
    <div class="flex justify-end"><button type="button" class="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700" :disabled="loadingDevice || saving" @click="save"><Save class="h-4 w-4" /> Simpan pengaturan printer</button></div>
  </div>
</template>
