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
  async detect(adapter: PrintAdapter): Promise<string[]> {
    if (adapter === 'browser') return ['Browser default']
    if (adapter === 'qz') return (await printerService.listPrinters()).map(item => item.name)
    const bridge = window as Window & { electronAPI?: { printers?: { list?: () => Promise<Array<string | { name?: string }>> } } }
    if (!bridge.electronAPI?.printers?.list) throw new Error('Bridge printer Electron belum tersedia pada aplikasi desktop ini.')
    const devices = await bridge.electronAPI.printers.list()
    return devices.map(item => typeof item === 'string' ? item : String(item.name ?? '')).filter(Boolean)
  },
}
