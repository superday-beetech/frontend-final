export type PrinterProtocol = 'html' | 'pdf' | 'raw'

export interface PrinterDriverProfile {
  id: string
  name: string
  adapter: string
  deviceName: string
  connection: string
  protocol: PrinterProtocol
  paperWidthMm: number
  paperHeightMm: number
  marginMm: number
  isDefault: boolean
}

export interface PrinterAdapterDriver {
  id: string
  label: string
  description: string
  protocols: readonly PrinterProtocol[]
  detect: () => Promise<string[]>
  printHtml: (profile: PrinterDriverProfile, html: string, copies: number) => Promise<void>
  printPdf: (profile: PrinterDriverProfile, blob: Blob, fallbackWindow: Window, copies: number) => Promise<void>
  printRaw?: (profile: PrinterDriverProfile, data: string | Uint8Array, copies: number) => Promise<void>
}

const ID_PATTERN = /^[a-z][a-z0-9._-]{1,63}$/

export class PrinterAdapterRegistry {
  private readonly drivers = new Map<string, PrinterAdapterDriver>()

  register(driver: PrinterAdapterDriver): () => void {
    const id = driver.id.trim().toLowerCase()
    if (!ID_PATTERN.test(id)) throw new Error(`Invalid printer adapter id: ${driver.id}`)
    if (this.drivers.has(id)) throw new Error(`Printer adapter already registered: ${id}`)
    if (!driver.protocols.length || driver.protocols.some((item) => !['html', 'pdf', 'raw'].includes(item))) {
      throw new Error(`Printer adapter protocols are invalid: ${id}`)
    }
    const normalized = { ...driver, id, protocols: [...new Set(driver.protocols)] }
    this.drivers.set(id, normalized)
    return () => {
      if (this.drivers.get(id) === normalized) this.drivers.delete(id)
    }
  }

  get(id: string): PrinterAdapterDriver | undefined {
    return this.drivers.get(id.trim().toLowerCase())
  }

  list(): readonly PrinterAdapterDriver[] {
    return [...this.drivers.values()]
  }
}

export const printerAdapterRegistry = new PrinterAdapterRegistry()
