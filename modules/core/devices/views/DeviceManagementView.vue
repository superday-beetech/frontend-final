<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { Html5Qrcode } from 'html5-qrcode'
import { Activity, Camera, CheckCircle2, CircleAlert, Laptop, RefreshCw, ShieldCheck, Smartphone, Wifi, XCircle } from '@lucide/vue'
import PageHeader from '@/shared/components/ui/primitives/PageHeader.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import { useToast } from '@/shared/composables/useToast'
import { printerConfigurationService } from '@/modules/templates/services/printerConfigurationService'
import { deviceIdentityService, type PrinterDeviceIdentity } from '@/modules/core/devices/services/deviceIdentity.service'
import { deviceManagementApi, type ManagedDevice, type ManagedDeviceEvent, type ManagedDeviceStatus } from '../api/device-management.api'

const toast = useToast()
const loading = ref(false)
const changingId = ref(0)
const savingIpId = ref(0)
const assignedIpDrafts = ref<Record<number, string>>({})
const deviceNameDrafts = ref<Record<number, string>>({})
const savingNameId = ref(0)
const devices = ref<ManagedDevice[]>([])
const listPermissionDenied = ref(false)
const expandedEventsId = ref(0)
const eventRows = ref<Record<number, ManagedDeviceEvent[]>>({})
const loadingEventsId = ref(0)
const identity = ref<PrinterDeviceIdentity | null>(null)
const readiness = ref({ secureContext: false, cameraApi: false, mediaDevices: false, online: false })
const registered = ref(false)
const serverStatus = ref<ManagedDeviceStatus | 'unknown'>('unknown')
const reason = ref('')
const cameraReaderElementId = 'acn-camera-barcode-reader'
let cameraScanner: Html5Qrcode | null = null
let lastCameraScanText = ''
let lastCameraScanAt = 0
const cameraTesting = ref(false)
const cameraReady = ref(false)
const printerReady = ref(false)
const cameraError = ref('')
const barcodeDecoderAvailable = ref(false)
const cameraScanStatus = ref<'idle' | 'scanning' | 'decoded' | 'matched' | 'mismatch' | 'not_found'>('idle')
const expectedBarcode = ref('')
const cameraDecodedFormat = ref('')
const keyboardWedgeScan = ref(false)
const cameraScanHint = ref('')
let cameraScanTimer: ReturnType<typeof setTimeout> | null = null
let cameraAttempt = 0
const lastScanSource = ref('')
const scannerInput = ref('')
const lastScan = ref('')
const scannerReady = computed(() => keyboardWedgeScan.value)
async function stopCamera() {
  cameraAttempt += 1
  if (cameraScanTimer) clearTimeout(cameraScanTimer)
  cameraScanTimer = null
  cameraTesting.value = false
  cameraScanStatus.value = 'idle'
  cameraScanHint.value = ''
  const scanner = cameraScanner
  cameraScanner = null
  if (!scanner) return
  try { await scanner.stop() } catch { /* The camera may already have stopped after a permission/device error. */ }
  try { scanner.clear() } catch { /* The host element may already have been cleared. */ }
}
async function testCamera() {
  cameraError.value = ''
  cameraScanStatus.value = 'idle'
  cameraScanHint.value = ''
  cameraReady.value = false
  barcodeDecoderAvailable.value = false
  if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
    cameraError.value = 'Kamera membutuhkan browser dengan secure context (HTTPS atau localhost).'
    return
  }
  await stopCamera()
  cameraTesting.value = true
  cameraScanStatus.value = 'scanning'
  const attempt = ++cameraAttempt
  try {
    await nextTick()
    const scanner = new Html5Qrcode(cameraReaderElementId, {
      verbose: false,
      useBarCodeDetectorIfSupported: false,
    })
    cameraScanner = scanner
    await scanner.start(
      { facingMode: 'environment' },
      { fps: 10, aspectRatio: 16 / 9 },
      (decodedText, decodedResult) => {
        const now = Date.now()
        if (decodedText === lastCameraScanText && now - lastCameraScanAt < 1500) return
        lastCameraScanText = decodedText
        lastCameraScanAt = now
        lastScan.value = decodedText
        lastScanSource.value = 'Kamera · html5-qrcode'
        cameraDecodedFormat.value = decodedResult.result.format?.formatName || 'Format tidak diketahui'
        const expected = expectedBarcode.value.trim()
        if (!expected) {
          cameraScanStatus.value = 'decoded'
          cameraScanHint.value = 'Kode berhasil didekode, tetapi belum diverifikasi. Isi barcode yang diharapkan untuk memastikan hasilnya sesuai produk.'
        } else if (decodedText.trim() === expected) {
          cameraScanStatus.value = 'matched'
          cameraScanHint.value = 'Hasil decode sama persis dengan barcode yang diharapkan.'
          if (cameraScanTimer) clearTimeout(cameraScanTimer)
        } else {
          cameraScanStatus.value = 'mismatch'
          cameraScanHint.value = 'Kamera membaca kode yang berbeda. Pastikan hanya satu barcode/QR berada di area pemindaian dan arahkan ulang ke kode produk yang benar.'
        }
      },
      () => { /* A frame without a barcode is normal; keep scanning. */ },
    )
    cameraReady.value = true
    barcodeDecoderAvailable.value = true
    cameraScanTimer = setTimeout(() => {
      if (attempt !== cameraAttempt || cameraScanStatus.value !== 'scanning') return
      cameraScanStatus.value = 'not_found'
      cameraScanHint.value = 'Belum ada barcode atau QR yang berhasil didekode. Pastikan kode terlihat utuh, fokus, tidak silau, pencahayaan cukup, dan coba sesuaikan jarak kamera.'
    }, 10000)
  } catch (error) {
    const cameraFailure = error as { name?: string; message?: string }
    cameraError.value = cameraFailure?.name === 'NotAllowedError'
      ? 'Izin kamera ditolak. Izinkan akses kamera pada pengaturan situs/browser, lalu coba lagi.'
      : cameraFailure?.name === 'NotFoundError'
        ? 'Kamera tidak ditemukan. Periksa kamera laptop atau kamera eksternal.'
        : cameraFailure?.name === 'NotReadableError'
          ? 'Kamera tidak dapat digunakan. Mungkin sedang dipakai aplikasi lain.'
          : cameraFailure?.name === 'OverconstrainedError'
            ? 'Kamera tidak mendukung konfigurasi yang diminta. Coba kamera lain atau ubah pilihan kamera.'
            : cameraFailure?.message || 'Kamera gagal dibuka. Periksa izin dan perangkat kamera.'
    cameraReady.value = false
    cameraScanStatus.value = 'idle'
    cameraScanHint.value = ''
    cameraTesting.value = false
    if (cameraScanner) {
      try { cameraScanner.clear() } catch { /* Ignore cleanup errors. */ }
      cameraScanner = null
    }
  }
}
function acceptScannerInput() {
  const value = scannerInput.value.trim()
  if (!value) return
  lastScan.value = value
  lastScanSource.value = 'USB / Bluetooth keyboard-wedge'
  keyboardWedgeScan.value = true
  scannerInput.value = ''
}
let heartbeatTimer: ReturnType<typeof setInterval> | null = null

const checks = computed(() => [
  { label: 'Koneksi jaringan', ok: readiness.value.online, detail: readiness.value.online ? 'Perangkat sedang online' : 'Browser sedang offline', icon: Wifi },
  { label: 'HTTPS / secure context', ok: readiness.value.secureContext, detail: readiness.value.secureContext ? 'Secure context aktif' : 'Kamera membutuhkan HTTPS atau localhost', icon: ShieldCheck },
  { label: 'Kamera diuji', ok: cameraReady.value, detail: cameraReady.value ? 'Izin kamera berhasil dan stream dapat dibuka' : 'Jalankan uji kamera untuk memeriksa izin dan perangkat', icon: Camera },
  { label: 'Scanner barcode', ok: scannerReady.value, detail: scannerReady.value ? 'Data scan berhasil diterima dari input scanner' : 'Scan barcode fisik ke kolom uji untuk verifikasi', icon: Activity },
  { label: 'Printer terminal', ok: printerReady.value, detail: printerReady.value ? 'Profil printer tersimpan untuk terminal ini' : 'Belum ada profil printer untuk terminal ini', icon: Laptop },
  { label: 'Terdaftar di server', ok: registered.value, detail: registered.value ? 'Permintaan pendaftaran diterima' : 'Perangkat belum berhasil didaftarkan', icon: Activity },
  { label: 'Otorisasi perangkat', ok: serverStatus.value === 'active', detail: serverStatus.value === 'active' ? 'Disetujui admin' : serverStatus.value === 'pending' ? 'Menunggu persetujuan admin' : serverStatus.value === 'blocked' ? 'Diblokir admin' : serverStatus.value === 'revoked' ? 'Akses dicabut' : 'Belum terverifikasi', icon: ShieldCheck },
])
const readyCount = computed(() => checks.value.filter(item => item.ok).length)
const onlineCount = computed(() => devices.value.filter(item => item.last_seen_at && Date.now() - new Date(item.last_seen_at).getTime() < 90000).length)
const networkInfo = computed(() => ({ ...networkSnapshot(), online: readiness.value.online }))

function detectCapabilities() {
  readiness.value = {
    secureContext: window.isSecureContext,
    cameraApi: 'mediaDevices' in navigator && typeof navigator.mediaDevices?.getUserMedia === 'function',
    mediaDevices: typeof navigator.mediaDevices?.enumerateDevices === 'function',
    online: navigator.onLine,
  }
  return {
    secure_context: readiness.value.secureContext,
    camera_api: readiness.value.cameraApi,
    media_devices: readiness.value.mediaDevices,
    online: readiness.value.online,
    barcode_decoder: 'html5-qrcode',
    barcode_decoder_ready: barcodeDecoderAvailable.value,
    camera_permission_tested: cameraReady.value,
    scanner_tested: scannerReady.value,
    printer_ready: printerReady.value,
    user_agent: navigator.userAgent.slice(0, 240),
  }
}
function networkSnapshot() {
  const connection = (navigator as Navigator & { connection?: { effectiveType?: string; type?: string } }).connection
  return { online: navigator.onLine, effective_type: connection?.effectiveType ?? null, connection_type: connection?.type ?? null, origin: location.origin }
}
async function checkPrinterReady() {
  try {
    const loaded = await printerConfigurationService.loadDevice()
    const profiles = loaded.configuration.profiles
    if (!profiles.length) { printerReady.value = false; return }
    const results = await Promise.all(profiles.map(async profile => {
      try {
        const detected = await printerConfigurationService.detect(profile.adapter)
        return detected.some(name => name === profile.deviceName || name === profile.name)
      } catch { return false }
    }))
    printerReady.value = results.some(Boolean)
  } catch { printerReady.value = false }
}
async function refreshList() {
  if (listPermissionDenied.value) return
  try {
    devices.value = await deviceManagementApi.list()
    for (const device of devices.value) {
      if (assignedIpDrafts.value[device.id] === undefined) assignedIpDrafts.value[device.id] = device.assigned_ip ?? ''
      if (deviceNameDrafts.value[device.id] === undefined) deviceNameDrafts.value[device.id] = device.device_name
    }
  }
  catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status
    if (status === 403) { listPermissionDenied.value = true; devices.value = []; return }
    toast.error(error instanceof Error ? error.message : 'Gagal memuat perangkat.')
  }
}
async function registerDevice() {
  if (!identity.value) return
  await deviceIdentityService.saveDeviceIdentity({ ...identity.value })
  loading.value = true
  try {
    const result = await deviceManagementApi.register({
      device_key: identity.value.deviceKey,
      device_token: localStorage.getItem('acn.device.token.v1') ?? undefined,
      device_name: identity.value.deviceName,
      device_type: /iPad|Tablet/i.test(navigator.userAgent) ? 'tablet' : /Android|iPhone|iPod/i.test(navigator.userAgent) ? 'mobile' : identity.value.deviceType,
      platform: navigator.platform,
      browser: navigator.userAgent.slice(0, 120),
      capabilities: detectCapabilities(),
      network: networkSnapshot(),
    })
    if (typeof result?.device_token === 'string' && /^[a-f0-9]{64}$/i.test(result.device_token)) {
      localStorage.setItem('acn.device.token.v1', result.device_token)
    }
    registered.value = true
    serverStatus.value = result?.status ?? 'pending'
    await refreshList()
    toast.success('Perangkat didaftarkan. Persetujuan admin diperlukan sebelum digunakan.')
  } catch (error) { toast.error(error instanceof Error ? error.message : 'Pendaftaran perangkat gagal.') }
  finally { loading.value = false }
}
async function heartbeat() {
  if (!identity.value || !registered.value) return
  try {
    const result = await deviceManagementApi.heartbeat({ device_key: identity.value.deviceKey, device_token: localStorage.getItem('acn.device.token.v1'), capabilities: detectCapabilities(), network: networkSnapshot() })
    serverStatus.value = result?.status ?? serverStatus.value
  } catch { /* transient connectivity errors are reflected by the online/readiness checks */ }
}
async function refreshAll() {
  loading.value = true
  try {
    detectCapabilities()
    await checkPrinterReady()
    await refreshList()
    if (registered.value) await heartbeat()
  } finally { loading.value = false }
}
async function toggleEvents(device: ManagedDevice) {
  if (expandedEventsId.value === device.id) { expandedEventsId.value = 0; return }
  expandedEventsId.value = device.id
  if (eventRows.value[device.id]) return
  loadingEventsId.value = device.id
  try { eventRows.value[device.id] = await deviceManagementApi.events(device.id) }
  catch (error) { toast.error(error instanceof Error ? error.message : 'Gagal memuat aktivitas perangkat.') }
  finally { loadingEventsId.value = 0 }
}
async function saveDeviceName(device: ManagedDevice) {
  const name = (deviceNameDrafts.value[device.id] ?? '').trim()
  if (!name) { toast.error('Nama perangkat wajib diisi.'); return }
  savingNameId.value = device.id
  try {
    await deviceManagementApi.renameDevice(device.id, name)
    await refreshList()
    toast.success('Nama perangkat berhasil diperbarui.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Nama perangkat gagal diperbarui.')
  } finally {
    savingNameId.value = 0
  }
}
async function saveAssignedIp(device: ManagedDevice) {
  savingIpId.value = device.id
  try {
    const value = (assignedIpDrafts.value[device.id] ?? '').trim()
    await deviceManagementApi.assignIp(device.id, value || null)
    await refreshList()
    toast.success('IP yang ditetapkan admin berhasil disimpan.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Pemetaan IP gagal disimpan.')
  } finally {
    savingIpId.value = 0
  }
}
async function setStatus(device: ManagedDevice, status: ManagedDeviceStatus) {
  changingId.value = device.id
  try {
    await deviceManagementApi.changeStatus(device.id, status, reason.value.trim())
    reason.value = ''
    await refreshList()
    toast.success('Status perangkat diperbarui.')
  } catch (error) { toast.error(error instanceof Error ? error.message : 'Status perangkat gagal diperbarui.') }
  finally { changingId.value = 0 }
}
function statusLabel(status: ManagedDeviceStatus) {
  return ({ pending: 'Menunggu persetujuan', active: 'Aktif', restricted: 'Dibatasi', blocked: 'Diblokir', revoked: 'Dicabut' })[status]
}
function isOnline(device: ManagedDevice) { return !!device.last_seen_at && Date.now() - new Date(device.last_seen_at).getTime() < 90000 }
onMounted(async () => {
  try {
    identity.value = await deviceIdentityService.getDeviceIdentity()
    try {
      const printerDevice = await printerConfigurationService.loadDevice()
      identity.value = printerDevice.identity
      await checkPrinterReady()
    } catch { printerReady.value = false }

    if (identity.value?.deviceKey) {
      try {
        const own = await deviceManagementApi.current(identity.value.deviceKey)
        if (own) { registered.value = true; serverStatus.value = own.status }
      } catch { /* Enrollment remains available when device status cannot be loaded. */ }
    }
  } catch (error) {
    identity.value = null
    printerReady.value = false
    toast.error(error instanceof Error ? error.message : 'Identitas perangkat gagal dimuat. Muat ulang halaman untuk mencoba kembali.')
  }

  detectCapabilities()
  await refreshList()
  heartbeatTimer = setInterval(() => { detectCapabilities(); void heartbeat(); void refreshList() }, 30000)
})
onBeforeUnmount(() => { if (heartbeatTimer) clearInterval(heartbeatTimer); void stopCamera() })
</script>

<template>
  <div class="mx-auto max-w-7xl space-y-5 p-4 md:p-6">
    <PageHeader title="Perangkat & Jaringan" subtitle="Pendaftaran terminal, kesiapan browser, pemantauan koneksi, dan otorisasi perangkat." :breadcrumbs="[{ label: 'Core' }, { label: 'Perangkat & Jaringan' }]">
      <template #actions><BaseButton variant="secondary" :disabled="loading" @click="refreshAll"><RefreshCw class="mr-2 h-4 w-4" :class="{ 'animate-spin': loading }" /> Refresh</BaseButton></template>
    </PageHeader>

    <div class="grid gap-3 sm:grid-cols-3">
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"><p class="text-xs text-slate-500">Perangkat terdaftar</p><p class="mt-1 text-2xl font-semibold">{{ devices.length }}</p></div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"><p class="text-xs text-slate-500">Heartbeat aktif (&lt; 90 detik)</p><p class="mt-1 text-2xl font-semibold">{{ onlineCount }}</p></div>
      <div class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"><p class="text-xs text-slate-500">Kesiapan browser ini</p><p class="mt-1 text-2xl font-semibold">{{ readyCount }}/{{ checks.length }}</p></div>
    </div>

    <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <div class="flex flex-wrap items-start justify-between gap-3"><div><h2 class="font-semibold">Jaringan terminal saat ini</h2><p class="mt-1 text-sm text-slate-500">Informasi aktual dari browser; aplikasi tidak mengubah koneksi Wi-Fi, hotspot, Ethernet, atau VPN sistem operasi.</p></div><span class="rounded-full px-3 py-1 text-xs font-semibold" :class="networkInfo.online ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'">{{ networkInfo.online ? 'Online' : 'Offline' }}</span></div>
      <div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p class="text-[11px] text-slate-500">Origin</p><p class="mt-1 break-all text-sm font-medium">{{ networkInfo.origin }}</p></div>
        <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p class="text-[11px] text-slate-500">Jenis koneksi</p><p class="mt-1 text-sm font-medium">{{ networkInfo.connection_type || 'Tidak dilaporkan browser' }}</p></div>
        <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p class="text-[11px] text-slate-500">Kualitas jaringan</p><p class="mt-1 text-sm font-medium">{{ networkInfo.effective_type || 'Tidak dilaporkan browser' }}</p></div>
        <div class="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p class="text-[11px] text-slate-500">Keamanan konteks</p><p class="mt-1 text-sm font-medium">{{ readiness.secureContext ? 'HTTPS / localhost' : 'HTTP tidak aman' }}</p></div>
      </div>
    </section>

    <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <div class="flex flex-wrap items-start justify-between gap-3"><div><h2 class="font-semibold">Terminal ini</h2><p class="mt-1 text-sm text-slate-500">Identitas perangkat mengikuti penyimpanan terminal printer agar konfigurasi tidak terpecah.</p></div><span class="rounded-full px-3 py-1 text-xs font-semibold" :class="serverStatus === 'active' ? 'bg-emerald-100 text-emerald-800' : serverStatus === 'blocked' || serverStatus === 'revoked' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'">{{ serverStatus === 'unknown' ? 'Belum terdaftar' : statusLabel(serverStatus) }}</span></div>
      <div class="mt-4 grid gap-3 sm:grid-cols-2">
        <label v-if="identity" class="text-xs text-slate-500">Nama perangkat<input v-model="identity.deviceName" maxlength="120" class="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-transparent px-3 text-sm text-slate-900 dark:border-slate-600 dark:text-white" /></label>
        <div v-else class="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">Identitas perangkat belum tersedia. Periksa penyimpanan browser, lalu muat ulang halaman.</div>
        <div class="text-xs text-slate-500">Identitas lokal<div class="mt-1 truncate rounded-lg bg-slate-100 p-3 font-mono text-xs dark:bg-slate-800">{{ identity?.deviceKey ? '…' + identity.deviceKey.slice(-8) : 'Identitas belum tersedia' }}</div></div>
      </div>
      <div class="mt-4 grid gap-2 md:grid-cols-2">
        <div v-for="item in checks" :key="item.label" class="flex items-center gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700"><component :is="item.icon" class="h-5 w-5 shrink-0" :class="item.ok ? 'text-emerald-600' : 'text-amber-600'" /><div class="min-w-0"><p class="text-sm font-medium">{{ item.label }}</p><p class="text-xs text-slate-500">{{ item.detail }}</p></div><CheckCircle2 v-if="item.ok" class="ml-auto h-4 w-4 text-emerald-600" /><CircleAlert v-else class="ml-auto h-4 w-4 text-amber-600" /></div>
      </div>
      <div class="mt-4 flex flex-wrap gap-2"><BaseButton :disabled="loading || !identity || serverStatus === 'blocked' || serverStatus === 'revoked'" @click="registerDevice">{{ registered ? 'Perbarui pendaftaran' : 'Daftarkan perangkat' }}</BaseButton><p class="self-center text-xs text-slate-500">Pendaftaran baru berstatus menunggu persetujuan admin.</p></div>
    </section>

    <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <h2 class="font-semibold">Uji perangkat pemindai</h2>
      <p class="mt-1 text-sm text-slate-500">Uji akses kamera secara langsung dan pastikan scanner USB/Bluetooth mode keyboard-wedge mengirimkan hasil ke kolom uji.</p>
      <div class="mt-4 grid gap-4 lg:grid-cols-2">
        <div class="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
          <div class="flex items-center justify-between gap-2"><p class="text-sm font-semibold">Kamera perangkat</p><BaseButton size="sm" :disabled="cameraTesting" @click="testCamera"><Camera class="mr-1 h-4 w-4" /> Uji kamera</BaseButton></div>
          <label class="mt-3 block text-xs font-medium text-slate-600 dark:text-slate-300">Barcode / QR yang diharapkan (opsional untuk verifikasi)
            <input v-model="expectedBarcode" placeholder="Contoh: 8991906101019" class="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-600" />
          </label>
          <div v-if="cameraTesting" :id="cameraReaderElementId" class="mt-3 min-h-56 w-full overflow-hidden rounded-lg bg-black"></div>
          <p v-else class="mt-3 rounded-lg bg-slate-50 p-5 text-center text-xs text-slate-500 dark:bg-slate-800">Preview kamera akan tampil setelah izin diberikan.</p>
          <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span v-if="cameraTesting && cameraReady" class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"><CheckCircle2 class="h-3.5 w-3.5" /> Kamera aktif</span>
            <span v-else-if="cameraTesting" class="text-xs text-amber-600">Menghubungkan kamera…</span>
            <span v-else class="text-xs text-slate-500">Kamera belum aktif</span>
            <BaseButton v-if="cameraTesting" size="sm" variant="secondary" @click="stopCamera">Tutup kamera</BaseButton>
          </div>
          <div v-if="cameraTesting && cameraReady" class="mt-3 rounded-lg border p-3" :class="cameraScanStatus === 'matched' ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30' : cameraScanStatus === 'mismatch' || cameraScanStatus === 'not_found' ? 'border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30' : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'">
            <div class="flex items-center gap-2">
              <CheckCircle2 v-if="cameraScanStatus === 'matched'" class="h-4 w-4 text-emerald-600" />
              <CircleAlert v-else class="h-4 w-4 text-amber-600" />
              <p class="text-xs font-semibold" :class="cameraScanStatus === 'matched' ? 'text-emerald-700 dark:text-emerald-300' : cameraScanStatus === 'mismatch' || cameraScanStatus === 'not_found' ? 'text-amber-700 dark:text-amber-300' : 'text-slate-700 dark:text-slate-200'">{{ cameraScanStatus === 'matched' ? 'BERHASIL · Kode cocok' : cameraScanStatus === 'mismatch' ? 'TIDAK COCOK · Hasil berbeda' : cameraScanStatus === 'decoded' ? 'TERBACA · Belum diverifikasi' : cameraScanStatus === 'not_found' ? 'BELUM TERBACA · Periksa posisi kode' : 'MENUNGGU · Arahkan barcode atau QR ke kamera' }}</p>
            </div>
            <p class="mt-1 text-xs text-slate-600 dark:text-slate-300">{{ cameraScanHint || 'Pastikan seluruh garis barcode terlihat, tidak terpotong, fokus, dan tidak terkena pantulan cahaya.' }}</p>
            <div v-if="cameraScanStatus === 'matched' || cameraScanStatus === 'mismatch' || cameraScanStatus === 'decoded'" class="mt-2 space-y-1">
              <p class="break-all rounded bg-white/70 px-2 py-1 font-mono text-sm dark:bg-black/20">{{ lastScan }}</p>
              <p class="text-[11px] text-slate-500">Format terdeteksi: {{ cameraDecodedFormat }}</p>
              <p v-if="expectedBarcode.trim()" class="break-all text-[11px] text-slate-600 dark:text-slate-300">Diharapkan: {{ expectedBarcode.trim() }}</p>
            </div>
          </div>
          <p v-if="cameraError" class="mt-2 rounded-lg bg-rose-50 p-2 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{{ cameraError }}</p>
        </div>
        <div class="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
          <p class="text-sm font-semibold">USB / Bluetooth scanner</p>
          <p class="mt-1 text-xs text-slate-500">Klik kolom lalu scan barcode fisik. Scanner keyboard-wedge biasanya mengirim karakter seperti keyboard dan Enter.</p>
          <input v-model="scannerInput" @keydown.enter.prevent="acceptScannerInput" placeholder="Fokuskan lalu scan barcode..." class="mt-3 h-10 w-full rounded-lg border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-600" />
          <div class="mt-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p class="text-[11px] text-slate-500">Hasil scan terakhir</p><p class="mt-1 break-all font-mono text-sm">{{ lastScan || 'Belum ada hasil scan' }}</p><p v-if="lastScanSource" class="mt-1 text-[11px] text-emerald-700">{{ lastScanSource }}</p></div>
        </div>
      </div>
    </section>

    <section v-if="listPermissionDenied" class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Pendaftaran terminal tersedia untuk akun ini. Untuk melihat dan mengelola daftar perangkat, minta admin memberikan izin <code>core.api.device-management.read</code>.</section>
    <section v-else class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 class="font-semibold">Perangkat dalam organisasi & unit aktif</h2><p class="text-sm text-slate-500">Daftar perangkat yang pernah mendaftarkan diri ke server. IP aktual dibaca dari koneksi ke server; IP admin adalah target tetap untuk pemetaan jaringan.</p></div><BaseButton variant="secondary" :disabled="loading" @click="refreshList"><RefreshCw class="mr-2 h-4 w-4" /> Muat ulang</BaseButton></div>
      <div v-if="!devices.length" class="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">Belum ada perangkat terdaftar pada organisasi/unit ini.</div>
      <div v-for="device in devices" :key="device.id" class="mb-3 rounded-xl border border-slate-200 p-4 last:mb-0 dark:border-slate-700">
        <div class="flex flex-wrap items-start justify-between gap-3"><div class="flex items-center gap-3"><div class="rounded-lg bg-slate-100 p-2 dark:bg-slate-800"><component :is="device.device_type === 'mobile' || device.device_type === 'tablet' ? Smartphone : Laptop" class="h-5 w-5" /></div><div><div class="flex flex-wrap items-center gap-2"><input v-model="deviceNameDrafts[device.id]" maxlength="120" :aria-label="`Nama perangkat ${device.id}`" class="h-8 max-w-56 rounded-md border border-slate-300 bg-transparent px-2 text-sm font-semibold dark:border-slate-600" /><BaseButton size="sm" variant="secondary" :disabled="savingNameId === device.id || !deviceNameDrafts[device.id]?.trim()" @click="saveDeviceName(device)">Simpan nama</BaseButton></div><p class="text-xs text-slate-500">{{ device.device_type }} · {{ device.platform || 'Platform tidak diketahui' }} · {{ device.browser || 'Browser tidak diketahui' }}</p><p class="mt-1 text-xs" :class="isOnline(device) ? 'text-emerald-600' : 'text-slate-500'">{{ isOnline(device) ? 'Terhubung' : 'Tidak ada heartbeat baru' }} · terakhir {{ device.last_seen_at || 'belum ada' }}</p></div></div><span class="rounded-full px-3 py-1 text-xs font-semibold" :class="device.status === 'active' ? 'bg-emerald-100 text-emerald-800' : device.status === 'blocked' || device.status === 'revoked' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'">{{ statusLabel(device.status) }}</span></div>
        <div class="mt-3 grid gap-3 lg:grid-cols-2">
          <div class="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
            <p class="text-xs font-semibold">Alamat jaringan</p>
            <div class="mt-2 grid gap-2 sm:grid-cols-2">
              <div class="rounded-md bg-slate-50 p-2 dark:bg-slate-800">
                <p class="text-[11px] text-slate-500">IP aktual terdeteksi server</p>
                <p class="mt-1 break-all font-mono text-sm font-semibold">{{ device.current_ip || 'Belum terdeteksi' }}</p>
                <p class="mt-1 text-[10px] text-slate-500">Terakhir diperbarui: {{ device.ip_last_seen_at || '—' }}</p>
              </div>
              <div class="rounded-md bg-slate-50 p-2 dark:bg-slate-800">
                <label class="text-[11px] text-slate-500">IP yang ditetapkan admin</label>
                <div class="mt-1 flex gap-2">
                  <input v-model="assignedIpDrafts[device.id]" inputmode="decimal" placeholder="Contoh: 192.168.1.101" class="h-9 min-w-0 flex-1 rounded-md border border-slate-300 bg-transparent px-2 font-mono text-xs dark:border-slate-600" />
                  <BaseButton size="sm" :disabled="savingIpId === device.id" @click="saveAssignedIp(device)">Simpan</BaseButton>
                </div>
                <p v-if="device.assigned_ip && device.current_ip && device.assigned_ip !== device.current_ip" class="mt-1 text-[10px] font-medium text-amber-600">IP aktual berbeda dari IP yang ditetapkan.</p>
              </div>
            </div>
          </div>
          <div class="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
            <p class="text-xs font-semibold">Pemetaan printer terminal</p>
            <p v-if="!device.printer_configuration?.registered" class="mt-2 text-xs text-slate-500">Belum ada konfigurasi printer yang tersimpan untuk perangkat ini.</p>
            <div v-else class="mt-2 grid gap-2 sm:grid-cols-2">
              <div v-for="purpose in ['receipt', 'label', 'invoice', 'report', 'document']" :key="purpose" class="rounded-md bg-slate-50 p-2 dark:bg-slate-800">
                <p class="text-[10px] uppercase tracking-wide text-slate-500">{{ ({ receipt: 'Struk', label: 'Label', invoice: 'Invoice', report: 'Laporan', document: 'Dokumen' } as Record<string, string>)[purpose] }}</p>
                <p class="mt-1 text-xs font-medium">{{ device.printer_configuration.routes?.[purpose]?.printer_name || 'Belum dipetakan' }}</p>
                <p v-if="device.printer_configuration.routes?.[purpose]" class="text-[10px] text-slate-500">{{ device.printer_configuration.routes[purpose]?.profile_name }} · {{ device.printer_configuration.routes[purpose]?.connection }}</p>
              </div>
            </div>
          </div>
        </div>
        <div class="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <div v-for="check in [
            { label: 'Jaringan', ok: device.network.online === true },
            { label: 'HTTPS', ok: device.capabilities.secure_context === true },
            { label: 'Kamera', ok: device.capabilities.camera_permission_tested === true },
            { label: 'Decoder barcode & QR', ok: device.capabilities.barcode_decoder_ready === true },
            { label: 'Scanner fisik', ok: device.capabilities.scanner_tested === true },
            { label: 'Printer', ok: device.capabilities.printer_ready === true },
          ]" :key="check.label" class="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800"><CheckCircle2 v-if="check.ok" class="h-3.5 w-3.5 text-emerald-600" /><CircleAlert v-else class="h-3.5 w-3.5 text-amber-600" /><span>{{ check.label }} · {{ check.ok ? 'Siap' : 'Belum siap / belum diuji' }}</span></div>
        </div>
        <div class="mt-3 flex flex-wrap items-center gap-2"><input v-model="reason" placeholder="Alasan perubahan status (opsional)" class="h-9 min-w-48 flex-1 rounded-lg border border-slate-300 bg-transparent px-3 text-xs dark:border-slate-600" /><BaseButton size="sm" :disabled="changingId === device.id || device.status === 'active'" @click="setStatus(device, 'active')">Setujui / Aktifkan</BaseButton><BaseButton size="sm" variant="secondary" :disabled="changingId === device.id || device.status === 'restricted'" @click="setStatus(device, 'restricted')">Batasi</BaseButton><BaseButton size="sm" variant="danger" :disabled="changingId === device.id || device.status === 'blocked'" @click="setStatus(device, 'blocked')"><XCircle class="mr-1 h-3.5 w-3.5" /> Blokir</BaseButton><BaseButton size="sm" variant="secondary" :disabled="changingId === device.id || device.status === 'revoked'" @click="setStatus(device, 'revoked')">Cabut akses</BaseButton><BaseButton size="sm" variant="secondary" @click="toggleEvents(device)">Aktivitas</BaseButton></div>
        <div v-if="expandedEventsId === device.id" class="mt-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
          <p class="mb-2 text-xs font-semibold">Riwayat aktivitas perangkat</p>
          <p v-if="loadingEventsId === device.id" class="text-xs text-slate-500">Memuat aktivitas…</p>
          <p v-else-if="!eventRows[device.id]?.length" class="text-xs text-slate-500">Belum ada aktivitas tercatat.</p>
          <div v-for="event in eventRows[device.id] || []" :key="event.id" class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 py-2 first:border-0 dark:border-slate-700">
            <div><p class="text-xs font-medium">{{ event.event_type }}<span v-if="event.from_status || event.to_status"> · {{ event.from_status || '—' }} → {{ event.to_status || '—' }}</span></p><p v-if="event.reason" class="text-xs text-slate-500">{{ event.reason }}</p></div>
            <span class="text-[11px] text-slate-500">{{ event.created_at }} · user {{ event.actor_id ?? 'system' }}</span>
          </div>
        </div>
      </div>
    </section>
    <p class="text-xs text-slate-500">Catatan: browser tidak dapat menyapu atau menginventarisasi semua perangkat LAN. IP aktual yang tercatat adalah alamat sumber koneksi yang dilihat server (hasilnya mengikuti konfigurasi trusted proxy). IP yang ditetapkan admin hanya menjadi acuan; pengaturan DHCP reservation atau IP statis tetap dilakukan di router/perangkat. Setiap HP/laptop harus membuka aplikasi dan mendaftarkan diri. Status kamera diuji dengan izin dan stream langsung. Kamera menggunakan html5-qrcode untuk format barcode 1D/2D yang didukung library, termasuk QR Code. Hasil decode tanpa kode pembanding berstatus belum diverifikasi; USB/Bluetooth tetap diuji melalui keyboard-wedge.</p>
  </div>
</template>
