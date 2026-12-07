/**
 * Konstanta & helper bersama untuk form Purchase Order.
 * Skala disamakan dengan ProcurementService (backend) supaya angka di layar = angka di payload = angka yang disimpan.
 */

export const MONEY_SCALE = 2
export const COST_SCALE = 4
export const QTY_SCALE = 4

export function toNumber(value: unknown): number {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

export function roundTo(value: number, scale: number): number {
  const factor = 10 ** scale
  return Math.round((value + Number.EPSILON) * factor) / factor
}

export function createItemKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }

  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function getLocalDate(): string {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

/**
 * Nomor PO usulan di sisi frontend.
 * UNIQUE INDEX dan validasi backend tetap menjadi penjaga utama.
 * Idealnya nomor dibuat di server per organisasi.
 */
export function generateOrderNumber(): string {
  const date = getLocalDate().replaceAll('-', '')
  const suffix = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0')

  return `PO-${date}-${suffix}`
}

/**
 * Stringify deterministik: key objek diurutkan alfabetis,
 * sehingga dua objek dengan isi sama menghasilkan string identik
 * meskipun urutan properti berbeda (mis. respons API tidak stabil).
 */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`

  const entries = Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`)

  return `{${entries.join(',')}}`
}
