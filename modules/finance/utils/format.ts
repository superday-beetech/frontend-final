const currencyFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

/**
 * Format finance amounts consistently across Finance views and documents.
 * Invalid or empty API values safely fall back to zero instead of rendering RpNaN.
 */
export function formatCurrency(value: number | string | null | undefined): string {
  const amount = typeof value === 'string' && value.trim() === '' ? 0 : Number(value ?? 0)
  return currencyFormatter.format(Number.isFinite(amount) ? amount : 0)
}
