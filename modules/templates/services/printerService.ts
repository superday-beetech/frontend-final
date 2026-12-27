export type PrinterMode = 'browser' | 'qz'
export interface PrinterDevice { name: string; }
interface QzConfig { create(printer: string, options?: Record<string, unknown>): unknown }
interface QzApi {
  websocket: { isActive(): boolean; connect(options?: Record<string, unknown>): Promise<void>; disconnect(): Promise<void> }
  printers: { find(): Promise<string[]>; find(name: string): Promise<string> }
  configs: QzConfig
  print(config: unknown, data: Array<Record<string, unknown>>): Promise<void>
}
declare global { interface Window { qz?: QzApi } }

const QZ_SCRIPT = 'https://cdn.jsdelivr.net/npm/qz-tray@2.2.5/qz-tray.js'
let scriptPromise: Promise<QzApi> | null = null
let connectionPromise: Promise<QzApi> | null = null

async function loadQz(): Promise<QzApi> {
  if (window.qz) return window.qz
  if (!scriptPromise) {
    scriptPromise = new Promise<QzApi>((resolve, reject) => {
      let existing = document.querySelector<HTMLScriptElement>('script[data-acn-qz]')
      if (existing?.dataset.acnLoaded === 'true' && !window.qz) { existing.remove(); existing = null }
      const script = existing ?? document.createElement('script')
      script.src = QZ_SCRIPT
      script.async = true
      script.dataset.acnQz = 'true'
      script.onload = () => {
        if (window.qz) { script.dataset.acnLoaded = 'true'; resolve(window.qz) }
        else { script.remove(); reject(new Error('Library QZ Tray tidak tersedia.')) }
      }
      script.onerror = () => { script.remove(); reject(new Error('Gagal memuat library QZ Tray. Periksa koneksi internet.')) }
      if (!existing) document.head.appendChild(script)
    }).catch(error => { scriptPromise = null; throw error })
  }
  return scriptPromise
}

export const printerService = {
  async connect(): Promise<QzApi> {
    const qz = await loadQz()
    if (qz.websocket.isActive()) return qz
    if (!connectionPromise) {
      connectionPromise = qz.websocket.connect()
        .then(() => qz)
        .finally(() => { connectionPromise = null })
    }
    return connectionPromise
  },
  async listPrinters(): Promise<PrinterDevice[]> {
    const qz = await this.connect()
    const names = await qz.printers.find()
    return names.map(name => ({ name }))
  },
  async printHtml(printerName: string, html: string, widthMm: number, heightMm: number, copies = 1): Promise<void> {
    const qz = await this.connect()
    const options: Record<string, unknown> = {
      units: 'mm',
      margins: 0,
      orientation: 'portrait',
      copies: Math.max(1, Math.min(500, Math.floor(copies))),
    }
    // A zero height means continuous media; do not send an invalid 0 mm page height to QZ.
    if (widthMm > 0 && heightMm > 0) options.size = { width: widthMm, height: heightMm }
    const config = qz.configs.create(printerName, options)
    const dataOptions: Record<string, unknown> = {}
    if (widthMm > 0) dataOptions.pageWidth = widthMm
    await qz.print(config, [{
      type: 'pixel',
      format: 'html',
      flavor: 'plain',
      data: html,
      ...(Object.keys(dataOptions).length ? { options: dataOptions } : {}),
    }])
  },
  async printRaw(printerName: string, data: string | Uint8Array, copies = 1): Promise<void> {
    const qz = await this.connect()
    const config = qz.configs.create(printerName, {
      copies: Math.max(1, Math.min(20, Math.floor(copies))),
    })
    const isText = typeof data === 'string'
    const payload = isText ? data : Array.from(data, (byte) => byte.toString(16).padStart(2, '0')).join('')
    await qz.print(config, [{ type: 'raw', format: 'command', flavor: isText ? 'plain' : 'hex', data: payload }])
  },
  async printPdf(printerName: string, blob: Blob, widthMm: number, heightMm: number, marginMm = 0, copies = 1): Promise<void> {
    const qz = await this.connect()
    const options: Record<string, unknown> = {
      units: 'mm',
      margins: marginMm,
      orientation: 'portrait',
      copies: Math.max(1, Math.min(20, Math.floor(copies))),
    }
    if (widthMm > 0 && heightMm > 0) options.size = { width: widthMm, height: heightMm }
    const config = qz.configs.create(printerName, options)
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let binary = ''
    const chunkSize = 0x8000
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
    }
    const base64 = btoa(binary)
    await qz.print(config, [{ type: 'pixel', format: 'pdf', flavor: 'base64', data: base64 }])
  },
  async disconnect(): Promise<void> {
    if (connectionPromise) {
      try { await connectionPromise } catch { /* Nothing to disconnect after a failed connection. */ }
    }
    if (window.qz?.websocket.isActive()) await window.qz.websocket.disconnect()
  },
}
