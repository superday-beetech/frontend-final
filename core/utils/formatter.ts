/**
 * Helper format tunggal untuk seluruh modul.
 * Letakkan di `src/utils/format.ts` (sesuaikan path import bila struktur proyek berbeda).
 */

// -----------------------------------------------------------------------------
// Intl formatter (di-cache sekali, aman dipakai berulang)
// -----------------------------------------------------------------------------

const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const numberFormatter = new Intl.NumberFormat('id-ID')

const shortDateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const shortDateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'short',
  timeStyle: 'short',
})

// -----------------------------------------------------------------------------
// Konversi angka
// -----------------------------------------------------------------------------

/** Ubah nilai apa pun menjadi angka hingga; NaN/Infinity/null/undefined menjadi 0. */
export function toNumber(value: unknown): number {
  const number = Number(value ?? 0)
  return Number.isFinite(number) ? number : 0
}

// -----------------------------------------------------------------------------
// Angka & mata uang
// -----------------------------------------------------------------------------

/** 1500000 -> "Rp 1.500.000" */
export function formatCurrency(value: number | string | null | undefined): string {
  return idrFormatter.format(toNumber(value))
}

/** Alias `formatCurrency` untuk kompatibilitas pemanggil lama. */
export const formatIDR = formatCurrency

/** 1500000 -> "1.500.000" */
export function formatNumber(value: number | string | null | undefined): string {
  return numberFormatter.format(toNumber(value))
}

// -----------------------------------------------------------------------------
// Tanggal
// -----------------------------------------------------------------------------

/**
 * Parse tanggal.
 * - 'YYYY-MM-DD' diparse sebagai tanggal LOKAL (bukan UTC) agar tidak mundur sehari di WIB.
 * - String lain (ISO datetime) diparse oleh `Date`.
 */
function parseDate(value: string): Date {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (dateOnly) {
    return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
  }
  return new Date(value)
}

/**
 * Tanggal singkat: "19 Nov 2026".
 * - null/undefined/kosong -> "-"
 * - Tanggal tidak valid -> "-"
 */
export function formatDate(value?: string | null): string {
  if (!value) return '-'
  const date = parseDate(value)
  return Number.isNaN(date.getTime()) ? '-' : shortDateFormatter.format(date)
}

/**
 * Tanggal + waktu singkat: "19/11/26 14.30".
 * - null/undefined/kosong -> "-"
 * - Tanggal tidak valid -> "-"
 */
export function formatDateTime(value?: string | null): string {
  if (!value) return '-'
  const date = parseDate(value)
  return Number.isNaN(date.getTime()) ? '-' : shortDateTimeFormatter.format(date)
}

// -----------------------------------------------------------------------------
// Helper tanggal hari ini
// -----------------------------------------------------------------------------

/** Konversi Date ke YYYY-MM-DD berdasarkan zona waktu lokal, bukan UTC. */
export function toLocalISO(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

/** Tanggal lokal hari ini dalam format YYYY-MM-DD (bukan UTC, agar tidak mundur sehari di WIB). */
export function getToday(): string {
  const date = new Date()

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}
