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
    throw new Error('Profil Browser menggunakan dialog cetak browser.')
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
