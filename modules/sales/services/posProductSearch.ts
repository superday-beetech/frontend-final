import type { ProductSearchResult } from '../types/sales'
import productService from './productService'

const SEARCH_LIMIT = 200

function toFiniteNumber(value: unknown, fallback = 0): number {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

/** Pencarian produk POS menggunakan data terbaru dari server. */
export async function searchPosProducts(searchKeyword: string, locationId?: number): Promise<ProductSearchResult[]> {
  const keyword = searchKeyword.trim()

  if (!keyword) return []

  const response = await productService.getAll({
    page: 1,
    per_page: SEARCH_LIMIT,
    search: keyword,
    is_active: 1,
    location_id: locationId,
  })

  return response.items.map((product) => ({
    ...product,

    id: toFiniteNumber(product.id),
    sku: product.sku ?? '',
    barcode: product.barcode ?? null,
    name: product.name,

    unit_id: toFiniteNumber(product.unit_id),
    unit_name: product.unit_name ?? '',
    unit_abbreviation: product.unit_abbreviation ?? '',
    category_name: product.category_name ?? '',

    selling_price: toFiniteNumber(product.selling_price),
    stock_available: toFiniteNumber(product.stock_available),
    is_active: Number(product.is_active) === 1,

    units: (product.units ?? []).map((unit) => ({
      ...unit,
      unit_id: toFiniteNumber(unit.unit_id),
      conversion_factor: toFiniteNumber(unit.conversion_factor),
      selling_price: unit.selling_price === null || unit.selling_price === undefined ? null : toFiniteNumber(unit.selling_price),
    })),
  }))
}
