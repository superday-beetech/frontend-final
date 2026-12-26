import { http } from '@/core/api/client'
import { getApiErrorMessage } from '@/core/api/errors'
import { printerService } from '@/modules/templates/services/printerService'
import { printerAdapterRegistry, type PrinterAdapterDriver } from '@/shared/platform/printer-adapter-registry'
import { useSettingsStore } from '@/shared/stores/settings.store'
import { requirePlatformCapability } from '@/shared/platform/platform-access.service'

export type PrintPurpose = 'receipt' | 'label' | 'invoice' | 'report' | 'document'
export type PrintAdapter = string
export type PrinterConnection = 'system' | 'usb' | 'bluetooth' | 'network'
export type PrinterDeviceType = 'server' | 'cashier' | 'workstation'

export interface PrinterProfile {
  id: string
  name: string
  adapter: PrintAdapter
  deviceName: string
  connection: PrinterConnection
  protocol: 'html' | 'pdf'
  paperWidthMm: number
  paperHeightMm: number
  marginMm: number
  isDefault: boolean
}
export interface PrinterPosPreferences {
  paperWidth: '58' | '80'
  templateId: number | null
  autoPrint: boolean
  copies: number
}
export interface PrinterConfiguration {
  profiles: PrinterProfile[]
  routes: Record<PrintPurpose, string>
  pos?: PrinterPosPreferences
}
export interface PrinterDeviceIdentity {
  deviceKey: string
  deviceName: string
  deviceType: PrinterDeviceType
}
export interface LoadedPrinterDevice {
  identity: PrinterDeviceIdentity
  configuration: PrinterConfiguration
  registered: boolean
  source: 'database' | 'cache'
  configVersion: number
}

const DEVICE_KEY = 'acn.printer.device.identity.v1'
const DEVICE_DB = 'acn-printer-device'
const DEVICE_STORE = 'identity'
const CACHE_KEY = 'acn.printer.configuration.cache.v1'
const LEGACY_CONFIG_KEY = 'acn.printer.configuration.v1'
interface PrinterConfigurationCache { scopeKey: string | null; deviceKey: string | null; configuration: PrinterConfiguration; configVersion: number }
const empty: PrinterConfiguration = {
  profiles: [],
  routes: { receipt: '', label: '', invoice: '', report: '', document: '' },
}

function createDeviceKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.random() * 16 | 0
    return (char === 'x' ? random : (random & 0x3 | 0x8)).toString(16)
  })
}

function normalize(value: unknown): PrinterConfiguration {
  if (!value || typeof value !== 'object') return structuredClone(empty)
  const raw = value as Partial<PrinterConfiguration>
  const profiles = Array.isArray(raw.profiles) ? raw.profiles.filter((item): item is PrinterProfile =>
    Boolean(item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.adapter === 'string' && /^[a-z][a-z0-9._-]{1,63}$/.test(item.adapter)),
  ) : []
  const routes = { ...empty.routes, ...(raw.routes ?? {}) }
  const pos = raw.pos && typeof raw.pos === 'object' ? raw.pos : undefined
  return { profiles, routes, ...(pos ? { pos } : {}) }
}

function getOfflineOrganizationScopeKey(): string | null {
  try {
    const raw = localStorage.getItem('acn:offline:organization-context')
    if (!raw) return null
    const context = JSON.parse(raw) as { activeContext?: { organization?: { id?: number }; unit?: { id?: number } | null } }
    const organizationId = Number(context.activeContext?.organization?.id ?? 0)
    const unitId = Number(context.activeContext?.unit?.id ?? 0)
    return organizationId > 0 && unitId > 0 ? organizationId + ':' + unitId : null
  } catch {
    return null
  }
}


function getDefaultPrinterAdapterId(): string {
  try {
    const policy = useSettingsStore().get<Record<string, unknown>>('Platform.runtimePolicy', {})
    const configured = policy && typeof policy.defaultPrinterAdapterId === 'string'
      ? policy.defaultPrinterAdapterId
      : ''
    if (configured && printerAdapterRegistry.get(configured)) return configured
  } catch {
    // Outside an initialized app store, use the first adapter registered by the runtime.
  }
  return printerAdapterRegistry.list()[0]?.id ?? ''
}

function createPrinterTestPdf(): Blob {
  const stream = 'BT /F1 22 Tf 50 780 Td (ACN TEST PRINT) Tj 0 -32 Td /F1 12 Tf (PDF printer profile verification) Tj 0 -22 Td (If this page is readable, the PDF path is working.) Tj ET'
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '5 0 obj << /Length ' + stream.length + ' >> stream\n' + stream + '\nendstream endobj',
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  for (const object of objects) {
    offsets.push(pdf.length)
    pdf += object + '\n'
  }
  const xrefOffset = pdf.length
  pdf += 'xref\n0 6\n0000000000 65535 f \n'
  for (const offset of offsets.slice(1)) pdf += String(offset).padStart(10, '0') + ' 00000 n \n'
  pdf += 'trailer << /Size 6 /Root 1 0 R >>\nstartxref\n' + xrefOffset + '\n%%EOF'
  return new Blob([pdf], { type: 'application/pdf' })
}

export const printerConfigurationService = {
  async getDeviceIdentity(): Promise<PrinterDeviceIdentity> {
    const valid = (value: unknown): value is PrinterDeviceIdentity => {
      if (!value || typeof value !== 'object') return false
      const item = value as Partial<PrinterDeviceIdentity>
      return typeof item.deviceKey === 'string' && /^[a-f0-9-]{32,64}$/i.test(item.deviceKey)
        && typeof item.deviceName === 'string'
        && ['server', 'cashier', 'workstation'].includes(String(item.deviceType))
    }
    if (typeof indexedDB !== 'undefined') {
      try {
        const identity = await new Promise<PrinterDeviceIdentity>((resolve, reject) => {
          const request = indexedDB.open(DEVICE_DB, 1)
          request.onupgradeneeded = () => {
            const db = request.result
            if (!db.objectStoreNames.contains(DEVICE_STORE)) db.createObjectStore(DEVICE_STORE)
          }
          request.onerror = () => reject(request.error ?? new Error('Gagal membuka penyimpanan identitas perangkat.'))
          request.onsuccess = () => {
            const db = request.result
            const transaction = db.transaction(DEVICE_STORE, 'readwrite')
            const store = transaction.objectStore(DEVICE_STORE)
            let selected: PrinterDeviceIdentity | null = null
            const get = store.get('current')
            get.onsuccess = () => {
              if (valid(get.result)) {
                selected = get.result
              } else {
                let legacy: unknown = null
                try { legacy = JSON.parse(localStorage.getItem(DEVICE_KEY) ?? 'null') } catch { /* Ignore invalid legacy storage. */ }
                selected = valid(legacy) ? legacy : {
                  deviceKey: createDeviceKey(),
                  deviceName: 'Terminal Kasir',
                  deviceType: 'cashier',
                }
                store.put(selected, 'current')
              }
            }
            transaction.oncomplete = () => {
              db.close()
              if (selected) resolve(selected)
              else reject(new Error('Identitas perangkat tidak dapat dibuat.'))
            }
            transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Gagal menyimpan identitas perangkat.')) }
            transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Penyimpanan identitas perangkat dibatalkan.')) }
          }
        })
        try { localStorage.setItem(DEVICE_KEY, JSON.stringify(identity)) } catch { /* IndexedDB remains the persistent identity store. */ }
        return identity
      } catch { /* Fall back to local storage when IndexedDB is unavailable. */ }
    }

    try {
      const saved = JSON.parse(localStorage.getItem(DEVICE_KEY) ?? 'null') as Partial<PrinterDeviceIdentity> | null
      if (valid(saved)) return saved
    } catch { /* Create a fresh local identity when storage is unreadable. */ }
    const identity: PrinterDeviceIdentity = { deviceKey: createDeviceKey(), deviceName: 'Terminal Kasir', deviceType: 'cashier' }
    try {
      localStorage.setItem(DEVICE_KEY, JSON.stringify(identity))
    } catch {
      throw new Error('Browser tidak menyediakan penyimpanan identitas terminal. Aktifkan penyimpanan situs agar konfigurasi printer dapat dipertahankan.')
    }
    return identity
  },
  async saveDeviceIdentity(identity: PrinterDeviceIdentity): Promise<void> {
    try { localStorage.setItem(DEVICE_KEY, JSON.stringify(identity)) } catch { /* IndexedDB is the primary store. */ }
    if (typeof indexedDB === 'undefined') return
    try { await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(DEVICE_DB, 1)
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(DEVICE_STORE)) request.result.createObjectStore(DEVICE_STORE)
      }
      request.onerror = () => reject(request.error ?? new Error('Gagal membuka penyimpanan identitas perangkat.'))
      request.onsuccess = () => {
        const db = request.result
        const transaction = db.transaction(DEVICE_STORE, 'readwrite')
        transaction.objectStore(DEVICE_STORE).put(identity, 'current')
        transaction.oncomplete = () => { db.close(); resolve() }
        transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Gagal memperbarui identitas perangkat.')) }
        transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Pembaruan identitas perangkat dibatalkan.')) }
      }
    }) } catch { /* The server remains authoritative; localStorage is the compatibility fallback. */ }
  },
  readCache(): PrinterConfigurationCache | null {
    try {
      const raw = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null')
      if (raw && typeof raw === 'object' && raw.configuration && typeof raw.scopeKey === 'string') {
        return { scopeKey: raw.scopeKey, deviceKey: typeof raw.deviceKey === 'string' ? raw.deviceKey : null, configuration: normalize(raw.configuration), configVersion: Number.isSafeInteger(raw.configVersion) && raw.configVersion >= 0 ? raw.configVersion : 0 }
      }
      if (raw && typeof raw === 'object') return { scopeKey: null, deviceKey: null, configuration: normalize(raw), configVersion: 0 }
      const legacy = JSON.parse(localStorage.getItem(LEGACY_CONFIG_KEY) ?? 'null')
      return legacy && typeof legacy === 'object' ? { scopeKey: null, deviceKey: null, configuration: normalize(legacy), configVersion: 0 } : null
    } catch { return null }
  },
  loadCache(): PrinterConfiguration {
    return this.readCache()?.configuration ?? structuredClone(empty)
  },
  async loadDevice(): Promise<LoadedPrinterDevice> {
    const identity = await this.getDeviceIdentity()
    let data: { data?: Record<string, unknown> }
    try {
      const response = await http.get('/core/printer-devices/current', { params: { device_key: identity.deviceKey } })
      data = response.data
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status
      if (typeof status === 'number') throw new Error(getApiErrorMessage(error, 'Gagal memuat konfigurasi printer terminal.'))
      const cached = this.readCache()
      const activeScopeKey = getOfflineOrganizationScopeKey()
      const safeCache = cached && activeScopeKey && cached.scopeKey === activeScopeKey && (!cached.deviceKey || cached.deviceKey === identity.deviceKey) ? cached : null
      return {
        identity,
        configuration: safeCache?.configuration ?? structuredClone(empty),
        registered: false,
        source: 'cache',
        configVersion: safeCache?.configVersion ?? 0,
      }
    }

    const payload = data?.data ?? {}
    const scope = payload.scope as { organization_id?: number; unit_id?: number } | undefined
    if (!scope?.organization_id || !scope?.unit_id) {
      throw new Error('Konteks organisasi/unit tidak tersedia pada respons printer. Cache lokal tidak digunakan.')
    }
    const scopeKey = String(scope.organization_id) + ':' + String(scope.unit_id)
    const cached = this.readCache()
    const cachedForScope = cached && (cached.scopeKey === null || cached.scopeKey === scopeKey) && (!cached.deviceKey || cached.deviceKey === identity.deviceKey) ? cached : null
    const remoteVersion = Number.isSafeInteger(payload.config_version) && Number(payload.config_version) >= 0 ? Number(payload.config_version) : 0
    // A response from an older in-flight GET must not roll back a save already committed by another tab.
    const cacheIsNewer = Boolean(cachedForScope && cachedForScope.scopeKey === scopeKey && cachedForScope.configVersion > remoteVersion)
    const remoteIdentity: PrinterDeviceIdentity = {
      deviceKey: identity.deviceKey,
      deviceName: cacheIsNewer ? identity.deviceName : String(payload.device_name || identity.deviceName),
      deviceType: ['server', 'cashier', 'workstation'].includes(String(payload.device_type)) ? payload.device_type as PrinterDeviceType : identity.deviceType,
    }
    const configuration = cacheIsNewer
      ? cachedForScope!.configuration
      : payload.registered
        ? normalize(payload.configuration)
        : cachedForScope?.configuration ?? structuredClone(empty)
    const configVersion = cacheIsNewer ? cachedForScope!.configVersion : remoteVersion
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ scopeKey, deviceKey: identity.deviceKey, configuration, configVersion })) } catch { /* Cache is optional; the database remains authoritative. */ }
    return { identity: remoteIdentity, configuration, registered: Boolean(payload.registered || cacheIsNewer), source: 'database', configVersion }
  },
  async save(configuration: PrinterConfiguration, identity: PrinterDeviceIdentity, expectedVersion: number): Promise<number> {
    const normalized = normalize(configuration)
    let data: { error?: boolean; message?: string; data?: Record<string, unknown> }
    try {
      const response = await http.put('/core/printer-devices/current', {
        device_key: identity.deviceKey,
        device_name: identity.deviceName,
        device_type: identity.deviceType,
        configuration: normalized,
        expected_version: expectedVersion,
      })
      data = response.data
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Pengaturan printer gagal disimpan ke database.'))
    }
    if (data?.error === true) throw new Error(data?.message || 'Pengaturan printer gagal disimpan.')
    const payload = data?.data
    const scope = payload?.scope as { organization_id?: number; unit_id?: number } | undefined
    if (!scope?.organization_id || !scope?.unit_id) throw new Error('Server tidak mengembalikan scope perangkat setelah penyimpanan.')
    await this.saveDeviceIdentity(identity)
    const scopeKey = String(scope.organization_id) + ':' + String(scope.unit_id)
    const configVersion = Number(payload?.config_version)
    if (!Number.isSafeInteger(configVersion) || configVersion < 1) throw new Error('Server tidak mengembalikan versi konfigurasi yang valid.')
    const latestCache = this.readCache()
    if (!(latestCache?.scopeKey === scopeKey && latestCache.configVersion > configVersion)) {
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ scopeKey, deviceKey: identity.deviceKey, configuration: normalized, configVersion })) } catch { /* A cache failure must not mask a committed database save. */ }
    }
    return configVersion
  },
  getProfileForPurpose(purpose: PrintPurpose): PrinterProfile | null {
    const cached = this.readCache()
    const activeScopeKey = getOfflineOrganizationScopeKey()
    let localIdentity: Partial<PrinterDeviceIdentity> | null = null
    try { localIdentity = JSON.parse(localStorage.getItem(DEVICE_KEY) ?? 'null') as Partial<PrinterDeviceIdentity> | null } catch { /* No trusted local identity. */ }
    if (!cached || !activeScopeKey || cached.scopeKey !== activeScopeKey
      || !localIdentity?.deviceKey || cached.deviceKey !== localIdentity.deviceKey) return null
    const id = cached.configuration.routes[purpose]
    return cached.configuration.profiles.find(profile => profile.id === id) ?? null
  },
  async printPdfForPurpose(purpose: PrintPurpose, blob: Blob, fallbackWindow: Window, copies = 1): Promise<void> {
    let profile: PrinterProfile | null = null
    try {
      const loaded = await this.loadDevice()
      const profileId = loaded.configuration.routes[purpose]
      profile = loaded.configuration.profiles.find(item => item.id === profileId) ?? null
    } catch {
      // Never use a cache when tenant scope cannot be verified; use the configured default adapter.
    }
    await this.printPdf(profile, blob, fallbackWindow, copies)
  },
  async printPdf(profile: PrinterProfile | null, blob: Blob, fallbackWindow: Window, copies = 1): Promise<void> {
    const selected = profile ?? {
      id: 'default-fallback', name: 'Default printer', adapter: getDefaultPrinterAdapterId(), deviceName: 'Default printer',
      connection: 'system', protocol: 'pdf' as const, paperWidthMm: 80, paperHeightMm: 0, marginMm: 0, isDefault: true,
    }
    try {
      await requirePlatformCapability('printer.adapter.' + selected.adapter)
    } catch (error) {
      fallbackWindow.close()
      throw error
    }
    const driver = printerAdapterRegistry.get(selected.adapter)
    if (!driver || !driver.protocols.includes('pdf')) {
      throw new Error('Adapter printer ' + selected.adapter + ' tidak tersedia atau tidak mendukung PDF pada runtime ini.')
    }
    await driver.printPdf(selected, blob, fallbackWindow, copies)
  },
  async printHtml(profile: PrinterProfile, html: string, copies = 1): Promise<void> {
    await requirePlatformCapability('printer.adapter.' + profile.adapter)
    const driver = printerAdapterRegistry.get(profile.adapter)
    if (!driver || !driver.protocols.includes('html')) {
      throw new Error('Adapter printer ' + profile.adapter + ' tidak tersedia atau tidak mendukung HTML pada runtime ini.')
    }
    await driver.printHtml(profile, html, copies)
  },
  async printInBrowser(html: string): Promise<void> {
    const frame = document.createElement('iframe')
    frame.setAttribute('aria-hidden', 'true')
    frame.title = 'ACN print document'
    Object.assign(frame.style, { position: 'fixed', left: '-10000px', top: '0', width: '100vw', height: '100vh', pointerEvents: 'none', border: '0' })
    document.body.appendChild(frame)
    try {
      const doc = frame.contentDocument
      const win = frame.contentWindow
      if (!doc || !win) throw new Error('Frame cetak Browser tidak dapat dibuat.')
      doc.open()
      doc.write(html)
      doc.close()
      await new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()))
      })
      if (doc.fonts?.ready) await doc.fonts.ready
      await Promise.all(Array.from(doc.images).map((img) => img.complete
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            img.addEventListener('load', () => resolve(), { once: true })
            img.addEventListener('error', () => resolve(), { once: true })
          })))
      win.focus()
      win.print()
    } catch (error) {
      throw error instanceof Error ? error : new Error('Dialog cetak Browser gagal dibuka.')
    } finally {
      frame.remove()
    }
  },
  async testProfile(profile: PrinterProfile | null, purposeLabel: string): Promise<void> {
    if (profile?.protocol === 'pdf') {
      const fallbackWindow = window.open('', '_blank')
      if (!fallbackWindow) throw new Error('Jendela test PDF diblokir browser. Izinkan pop-up untuk situs ini.')
      try {
        await this.printPdf(profile, createPrinterTestPdf(), fallbackWindow, 1)
      } catch (error) {
        fallbackWindow.close()
        throw error
      }
      return
    }
    const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character] ?? character)
    const name = profile?.deviceName || 'Default printer'
    const profileName = profile?.name || 'Default printer'
    const safePurpose = escapeHtml(purposeLabel)
    const safeProfileName = escapeHtml(profileName)
    const safeDeviceName = escapeHtml(name)
    const width = profile?.paperWidthMm || 80
    const height = profile?.paperHeightMm || 0
    const printHeight = height > 0 ? height : 100
    const margin = profile?.marginMm ?? 0
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Test Printer ACN</title><style>@page{size:${width}mm ${height > 0 ? height + 'mm' : 'auto'};margin:${margin}mm}*{box-sizing:border-box}body{font:12px Arial,sans-serif;padding:4mm;color:#111}.mark{font-size:22px;font-weight:700;margin-bottom:8px}.line{border-top:1px dashed #555;margin:10px 0;padding-top:8px}small{color:#555}</style></head><body><div class="mark">ACN · TEST PRINT</div><strong>Halaman uji cetak ACN</strong><div class="line">Tujuan: ${safePurpose}</div><div>Profil: ${safeProfileName}</div><div>Perangkat: ${safeDeviceName}</div><div>Media: ${width} × ${height || 'kontinu'} mm</div><div>Margin: ${margin} mm</div><div class="line">0123456789 · ABCDEFGHIJKLMNOPQRSTUVWXYZ</div><small>Jika hasil ini tercetak dengan benar, koneksi dan konfigurasi dasar dapat digunakan.</small></body></html>`
    const defaultAdapterId = getDefaultPrinterAdapterId()
    const defaultDriver = printerAdapterRegistry.get(defaultAdapterId)
    const selected = profile ?? {
      id: 'default-test', name: 'Default printer', adapter: defaultAdapterId,
      deviceName: 'Default printer', connection: 'system',
      protocol: defaultDriver?.protocols.includes('html') ? 'html' as const : 'pdf' as const,
      paperWidthMm: width, paperHeightMm: printHeight, marginMm: margin, isDefault: true,
    }
    if (!selected.adapter || !printerAdapterRegistry.get(selected.adapter)) throw new Error('Belum ada adapter printer default yang terdaftar.')
    await requirePlatformCapability('printer.adapter.' + selected.adapter)
    if (selected.protocol === 'pdf') {
      const fallbackWindow = window.open('', '_blank')
      if (!fallbackWindow) throw new Error('Jendela test PDF diblokir browser. Izinkan pop-up untuk situs ini.')
      await this.printPdf(selected, createPrinterTestPdf(), fallbackWindow, 1)
    } else {
      await this.printHtml({ ...selected, paperHeightMm: printHeight }, html, 1)
    }
  },
  async detect(adapter: PrintAdapter): Promise<string[]> {
    await requirePlatformCapability('printer.adapter.' + adapter)
    const driver = printerAdapterRegistry.get(adapter)
    if (!driver) throw new Error('Adapter printer ' + adapter + ' belum terdaftar pada runtime ini.')
    return driver.detect()
  },
}

function openPdfInBrowser(blob: Blob, fallbackWindow: Window): void {
  const url = URL.createObjectURL(blob)
  fallbackWindow.addEventListener('beforeunload', () => URL.revokeObjectURL(url), { once: true })
  fallbackWindow.location.replace(url)
}

function registerBuiltinPrinterAdapter(driver: PrinterAdapterDriver): void {
  if (!printerAdapterRegistry.get(driver.id)) printerAdapterRegistry.register(driver)
}

registerBuiltinPrinterAdapter({
  id: 'browser',
  label: 'Browser Print',
  description: 'Menggunakan dialog cetak browser dan printer default sistem.',
  protocols: ['html', 'pdf'],
  detect: async () => ['Browser default'],
  printHtml: async (_profile, html) => printerConfigurationService.printInBrowser(html),
  printPdf: async (_profile, blob, fallbackWindow) => openPdfInBrowser(blob, fallbackWindow),
})

registerBuiltinPrinterAdapter({
  id: 'qz',
  label: 'QZ Tray',
  description: 'Mendeteksi printer sistem melalui QZ Tray yang aktif.',
  protocols: ['html', 'pdf'],
  detect: async () => (await printerService.listPrinters()).map((item) => item.name),
  printHtml: async (profile, html, copies) =>
    printerService.printHtml(profile.deviceName, html, profile.paperWidthMm, profile.paperHeightMm, copies),
  printPdf: async (profile, blob, fallbackWindow, copies) => {
    await printerService.printPdf(profile.deviceName, blob, profile.paperWidthMm, profile.paperHeightMm, profile.marginMm, copies)
    fallbackWindow.close()
  },
})

registerBuiltinPrinterAdapter({
  id: 'electron',
  label: 'Electron Desktop',
  description: 'Menggunakan printer bridge yang disediakan host desktop Electron.',
  protocols: ['html', 'pdf'],
  detect: async () => {
    const bridge = window as Window & { electronAPI?: { printers?: { list?: () => Promise<Array<string | { name?: string }>> } } }
    if (!bridge.electronAPI?.printers?.list) throw new Error('Bridge printer Electron belum tersedia pada aplikasi desktop ini.')
    const devices = await bridge.electronAPI.printers.list()
    return devices.map((item) => typeof item === 'string' ? item : String(item.name ?? '')).filter(Boolean)
  },
  printHtml: async (profile, html, copies) => {
    const bridge = window as Window & { electronAPI?: { printers?: { printHtml?: (options: { printerName: string; html: string; widthMm: number; heightMm: number; marginMm: number; copies: number; protocol: string }) => Promise<void> } } }
    if (!bridge.electronAPI?.printers?.printHtml) {
      throw new Error('Bridge printer Electron belum tersedia pada aplikasi desktop ini.')
    }
    await bridge.electronAPI.printers.printHtml({
      printerName: profile.deviceName, html, widthMm: profile.paperWidthMm,
      heightMm: profile.paperHeightMm, marginMm: profile.marginMm, copies, protocol: profile.protocol,
    })
  },
  printPdf: async (profile, blob, fallbackWindow, copies) => {
    const bridge = window as Window & { electronAPI?: { printers?: { printPdf?: (options: { printerName: string; data: Uint8Array; widthMm: number; heightMm: number; marginMm: number; copies: number }) => Promise<void> } } }
    if (!bridge.electronAPI?.printers?.printPdf) {
      throw new Error('Bridge printer Electron belum tersedia pada aplikasi desktop ini.')
    }
    await bridge.electronAPI.printers.printPdf({
      printerName: profile.deviceName, data: new Uint8Array(await blob.arrayBuffer()),
      widthMm: profile.paperWidthMm, heightMm: profile.paperHeightMm,
      marginMm: profile.marginMm, copies: Math.max(1, Math.min(20, Math.floor(copies))),
    })
    fallbackWindow.close()
  },
})
