import { printerService } from '@/modules/templates/services/printerService'

export type PrintPurpose = 'receipt' | 'label' | 'invoice' | 'report' | 'document'
export type PrintAdapter = 'browser' | 'electron' | 'qz'
export type PrinterConnection = 'system' | 'usb' | 'bluetooth' | 'network'
export interface PrinterProfile {
  id: string
  name: string
  adapter: PrintAdapter
  deviceName: string
  connection: PrinterConnection
  protocol: 'html' | 'escpos' | 'tspl' | 'zpl' | 'pdf'
  paperWidthMm: number
  paperHeightMm: number
  marginMm: number
  isDefault: boolean
}
export interface PrinterConfiguration {
  profiles: PrinterProfile[]
  routes: Record<PrintPurpose, string>
}
const KEY = 'acn.printer.configuration.v1'
const empty: PrinterConfiguration = {
  profiles: [],
  routes: { receipt: '', label: '', invoice: '', report: '', document: '' },
}
function normalize(value: unknown): PrinterConfiguration {
  if (!value || typeof value !== 'object') return structuredClone(empty)
  const raw = value as Partial<PrinterConfiguration>
  const profiles = Array.isArray(raw.profiles) ? raw.profiles.filter((item): item is PrinterProfile =>
    Boolean(item && typeof item.id === 'string' && typeof item.name === 'string' && ['browser', 'electron', 'qz'].includes(item.adapter)),
  ) : []
  const routes = { ...empty.routes, ...(raw.routes ?? {}) }
  return { profiles, routes }
}
export const printerConfigurationService = {
  load(): PrinterConfiguration {
    try { return normalize(JSON.parse(localStorage.getItem(KEY) ?? 'null')) }
    catch { return structuredClone(empty) }
  },
  save(configuration: PrinterConfiguration): void {
    localStorage.setItem(KEY, JSON.stringify(configuration))
  },
  getProfileForPurpose(purpose: PrintPurpose): PrinterProfile | null {
    const configuration = this.load()
    const id = configuration.routes[purpose]
    return configuration.profiles.find(profile => profile.id === id) ?? null
  },
  async printHtml(profile: PrinterProfile, html: string, copies = 1): Promise<void> {
    if (profile.adapter === 'qz') {
      await printerService.printHtml(profile.deviceName, html, profile.paperWidthMm, profile.paperHeightMm, copies)
      return
    }
    if (profile.adapter === 'electron') {
      const bridge = window as Window & { electronAPI?: { printers?: { printHtml?: (options: { printerName: string; html: string; widthMm: number; heightMm: number; marginMm: number; copies: number; protocol: string }) => Promise<void> } } }
      if (!bridge.electronAPI?.printers?.printHtml) throw new Error('Fitur cetak Electron belum tersedia. Integrasikan printers.printHtml pada preload/main process.')
      await bridge.electronAPI.printers.printHtml({ printerName: profile.deviceName, html, widthMm: profile.paperWidthMm, heightMm: profile.paperHeightMm, marginMm: profile.marginMm, copies, protocol: profile.protocol })
      return
    }
    this.printInBrowser(html)
  },
  printInBrowser(html: string): void {
    const frame = document.createElement('iframe')
    frame.setAttribute('aria-hidden', 'true')
    Object.assign(frame.style, { position: 'fixed', width: '1px', height: '1px', opacity: '0', pointerEvents: 'none', border: '0' })
    document.body.appendChild(frame)
    const doc = frame.contentDocument
    if (!doc) { frame.remove(); throw new Error('Jendela cetak Browser tidak dapat dibuat.') }
    doc.open()
    doc.write(html)
    doc.close()
    const cleanup = () => window.setTimeout(() => frame.remove(), 1000)
    frame.contentWindow?.addEventListener('afterprint', cleanup, { once: true })
    window.setTimeout(() => {
      try { frame.contentWindow?.focus(); frame.contentWindow?.print(); cleanup() }
      catch { frame.remove(); throw new Error('Dialog cetak Browser gagal dibuka.') }
    }, 250)
  },
  async testProfile(profile: PrinterProfile | null, purposeLabel: string): Promise<void> {
    const name = profile?.deviceName || 'Browser default'
    const width = profile?.paperWidthMm || 80
    const height = profile?.paperHeightMm || 0
    const printHeight = height > 0 ? height : 100
    const margin = profile?.marginMm ?? 0
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Test Printer ACN</title><style>@page{size:${width}mm ${height > 0 ? height + 'mm' : 'auto'};margin:${margin}mm}*{box-sizing:border-box}body{font:12px Arial,sans-serif;padding:4mm;color:#111}.mark{font-size:22px;font-weight:700;margin-bottom:8px}.line{border-top:1px dashed #555;margin:10px 0;padding-top:8px}small{color:#555}</style></head><body><div class="mark">ACN · TEST PRINT</div><strong>Uji koneksi printer berhasil dikirim</strong><div class="line">Tujuan: ${purposeLabel}</div><div>Profil: ${profile?.name || 'Browser default'}</div><div>Perangkat: ${name}</div><div>Media: ${width} × ${height || 'kontinu'} mm</div><div>Margin: ${margin} mm</div><div class="line">0123456789 · ABCDEFGHIJKLMNOPQRSTUVWXYZ</div><small>Jika hasil ini tercetak dengan benar, koneksi dan konfigurasi dasar dapat digunakan.</small></body></html>`
    if (!profile || profile.adapter === 'browser') this.printInBrowser(html)
    else await this.printHtml({ ...profile, paperHeightMm: printHeight }, html, 1)
  },
  async detect(adapter: PrintAdapter): Promise<string[]> {
    if (adapter === 'browser') return ['Browser default']
    if (adapter === 'qz') return (await printerService.listPrinters()).map(item => item.name)
    const bridge = window as Window & { electronAPI?: { printers?: { list?: () => Promise<Array<string | { name?: string }>> } } }
    if (!bridge.electronAPI?.printers?.list) throw new Error('Bridge printer Electron belum tersedia pada aplikasi desktop ini.')
    const devices = await bridge.electronAPI.printers.list()
    return devices.map(item => typeof item === 'string' ? item : String(item.name ?? '')).filter(Boolean)
  },
}
