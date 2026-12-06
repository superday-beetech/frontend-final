export interface OptionItem {
  value: string | number
  label: string
  description?: string
  keywords?: string
}

/**
 * Default opsi jumlah baris per halaman.
 * Modul dapat meng-override dengan opsi custom-nya sendiri.
 */
export const DEFAULT_PER_PAGE_OPTIONS: OptionItem[] = [
  { label: '10', value: 10 },
  { label: '25', value: 25 },
  { label: '50', value: 50 },
  { label: '100', value: 100 },
]
