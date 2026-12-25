import type { DiscountMode } from '@/shared/composables/useDiscount'

export interface SupplierOption {
  id: number
  name: string
  code?: string
}

export interface ProductOption {
  id: number
  name: string
  sku?: string
  purchase_price?: number | string
  selling_price?: number | string
}

export interface ProductUnitOption {
  unit_id: number
  unit_name: string
  abbreviation?: string
  conversion_factor: number | string
  is_purchase_unit: number | string | boolean
  is_active: number | string | boolean
}

export interface FormItem {
  _key: string
  product_id: number | ''
  unit_id: number | ''
  quantity: number
  unit_cost: number
  cost_manual: boolean
  discount_amount: number
  discount_mode: DiscountMode
  notes: string
}

export type NumberMode = 'auto' | 'manual'

export interface PurchaseOrderFormState {
  order_number: string
  supplier_id: number | ''
  order_date: string
  expected_date: string
  purchase_mode: 'delivery' | 'pickup'
  discount_amount: number
  discount_mode: DiscountMode
  tax_amount: number
  notes: string
  items: FormItem[]
}
