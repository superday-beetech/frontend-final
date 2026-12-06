import { computed, nextTick, ref, watch, type Ref } from 'vue'
import productService, {
  type Product,
  type ProductPayload,
  type ProductPricePayload,
  type ProductUnitPayload,
} from '../../services/productService'
import { BACKEND_URL, SKU_PATTERN } from '../constants/product'
import { useProductImages } from './useProductImages'
import { useProductSku } from './useProductSku'
import type { OptionItem } from '@/shared/composables/useOption'

export interface PharmacyForm {
  generic_name: string
  active_ingredient: string
  dosage_form: string
  strength: string
  drug_class: string
  bpom_number: string
  requires_prescription: number
  min_stock: number
  max_stock: number | null
  rack_location: string
  manufacturer: string
}
type ProductAttributesPayload = NonNullable<ProductPayload['attributes']>
export interface UnitConversionRow {
  unit_id: number | null
  qty: number | null
  selling_price: number | null
  is_purchase_unit: 0 | 1
  is_sale_unit: 0 | 1
}

export interface InfoRow {
  id?: number
  group: string
  title: string
  content: string
}

type TabKey = 'product' | 'attributes'
type SkuMode = 'manual' | 'auto'

interface UseProductFormOptions {
  product: Ref<Product | null | undefined>
  dosageFormOptions: Ref<OptionItem[]>
  onError?: (message: string) => void
  onSuccess?: (message: string) => void
  onWarning?: (message: string) => void
}

interface PriceKey {
  unit_id: number
  customer_type: string | null
  min_qty: number
}

const createEmptyPharmacyForm = (): PharmacyForm => ({
  generic_name: '',
  active_ingredient: '',
  dosage_form: '',
  strength: '',
  drug_class: '',
  bpom_number: '',
  requires_prescription: 0,
  min_stock: 0,
  max_stock: null,
  rack_location: '',
  manufacturer: '',
})

const createEmptyProductForm = (): ProductPayload => ({
  sku: '',
  barcode: null,
  name: '',
  category_id: 0,
  unit_id: 0,
  purchase_price: 0,
  selling_price: 0,
  description: null,
  is_active: 1,
})

const toPositiveId = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null

  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

const toFiniteNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null

  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

const normalizeCustomerType = (value: unknown): string | null => {
  if (value === null || value === undefined || value === '') return null

  const normalized = String(value).trim()
  return normalized || null
}

const makePriceKey = ({ unit_id, customer_type, min_qty }: PriceKey): string => `${unit_id}|${customer_type ?? ''}|${min_qty}`

const isFlag = (value: unknown): value is 0 | 1 => value === 0 || value === 1

export function useProductForm(options: UseProductFormOptions) {
  const { product, dosageFormOptions, onError, onSuccess, onWarning } = options

  const activeTab = ref<TabKey>('product')
  const saving = ref(false)
  const skuMode = ref<SkuMode>('manual')

  const attributesLoaded = ref(false)
  let attributeLoadVersion = 0

  const form = ref<ProductPayload>(createEmptyProductForm())
  const pharmacyForm = ref<PharmacyForm>(createEmptyPharmacyForm())
  const pharmacyAttributeId = ref<number | null>(null)

  const unitConversions = ref<UnitConversionRow[]>([])
  const productInfos = ref<InfoRow[]>([])

  const sku = useProductSku({
    initialSku: () => form.value.sku,
    onError,
  })

  const images = useProductImages({
    onError,
    onSuccess,
    onWarning,
  })

  watch(sku.sku, (value) => {
    form.value.sku = value
  })

  function focusAndOpenOptionSelect(id: string): void {
    requestAnimationFrame(() => {
      const trigger = document.getElementById(`${id}-trigger`) as HTMLButtonElement | null

      if (trigger && trigger.getClientRects().length > 0) {
        trigger.scrollIntoView({ behavior: 'smooth', block: 'center' })
        trigger.focus()

        if (trigger.getAttribute('aria-expanded') !== 'true') {
          trigger.click()
        }

        return
      }

      const nativeSelect = document.getElementById(`${id}-native`) as HTMLSelectElement | null

      nativeSelect?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      nativeSelect?.focus()
      nativeSelect?.click()
    })
  }

  async function setSkuMode(mode: SkuMode): Promise<void> {
    skuMode.value = mode
    sku.reset(sku.sku.value)

    if (mode === 'manual') return

    if (!toPositiveId(form.value.category_id)) {
      activeTab.value = 'product'
      onWarning?.('Silakan pilih kategori produk terlebih dahulu.')

      await nextTick()
      focusAndOpenOptionSelect('product-category')
      return
    }

    const dosageForm = pharmacyForm.value.dosage_form.trim()

    if (!dosageForm) {
      activeTab.value = 'attributes'
      onWarning?.('Silakan pilih bentuk sediaan terlebih dahulu.')

      await nextTick()
      focusAndOpenOptionSelect('dosage-form')
      return
    }

    await sku.generate(Number(form.value.category_id), dosageForm)
  }

  watch([() => form.value.category_id, () => pharmacyForm.value.dosage_form, skuMode], async ([categoryId, dosageForm, mode]) => {
    if (mode !== 'auto') return
    if (product.value?.id || sku.manuallyEdited.value) return

    if (!toPositiveId(categoryId)) {
      activeTab.value = 'product'
      return
    }

    const normalizedDosageForm = dosageForm.trim()

    if (!normalizedDosageForm) {
      activeTab.value = 'attributes'
      return
    }

    await sku.generate(Number(categoryId), normalizedDosageForm)
  })

  const selectedDosageFormId = computed<number | string | null>(() => {
    const current = pharmacyForm.value.dosage_form.trim()
    if (!current) return null

    const match = dosageFormOptions.value.find((option) => String(option.label).toLowerCase() === current.toLowerCase())

    return match?.value ?? null
  })

  function onDosageFormChange(value: number | string | null): void {
    if (value == null || value === '') {
      pharmacyForm.value.dosage_form = ''
      return
    }

    const match = dosageFormOptions.value.find((option) => String(option.value) === String(value))

    pharmacyForm.value.dosage_form = match ? String(match.label) : ''
  }

  function getGeneralUnitPrice(productData: Product | null | undefined, unitId: number | null | undefined): number | null {
    if (!productData || unitId == null) return null

    const price = productData.prices?.find(
      (item) =>
        Number(item.unit_id) === Number(unitId) &&
        item.customer_type == null &&
        Number(item.min_qty) === 1 &&
        Number(item.is_active ?? 1) === 1
    )?.price

    return toFiniteNumber(price)
  }

  function mapUnitConversions(productData: Product | null | undefined): UnitConversionRow[] {
    return (productData?.units ?? [])
      .filter((unit) => Number(unit.is_base) === 0 && Number(unit.is_active) === 1)
      .map((unit) => ({
        unit_id: toPositiveId(unit.unit_id),
        qty: toFiniteNumber(unit.conversion_factor),
        selling_price: getGeneralUnitPrice(productData, unit.unit_id),
        is_purchase_unit: Number(unit.is_purchase_unit) === 1 ? 1 : 0,
        is_sale_unit: Number(unit.is_sale_unit) === 1 ? 1 : 0,
      }))
  }

  function reset(productData?: Product | null): void {
    attributeLoadVersion++
    attributesLoaded.value = !productData?.id

    form.value = {
      sku: productData?.sku ?? '',
      barcode: productData?.barcode ?? null,
      name: productData?.name ?? '',
      category_id: productData?.category_id ?? 0,
      unit_id: productData?.unit_id ?? 0,
      purchase_price: Number(productData?.purchase_price ?? 0),
      selling_price: Number(productData?.selling_price ?? 0),
      description: productData?.description ?? null,
      is_active: Number(productData?.is_active ?? 1) === 0 ? 0 : 1,
    }

    skuMode.value = 'manual'
    sku.reset(productData?.sku ?? '')

    const baseUnitId = toPositiveId(productData?.unit_id)
    const basePrice = getGeneralUnitPrice(productData, baseUnitId)

    if (basePrice !== null) {
      form.value.selling_price = basePrice
    }

    pharmacyAttributeId.value = null
    pharmacyForm.value = createEmptyPharmacyForm()
    unitConversions.value = mapUnitConversions(productData)

    images.reset([])
    productInfos.value = []
    activeTab.value = 'product'
  }

  function validate(): boolean {
    const fail = (message: string, tab: TabKey = 'product'): false => {
      onWarning?.(message)
      activeTab.value = tab
      return false
    }

    const { sku: skuValue, barcode, name, category_id, unit_id, purchase_price, selling_price } = form.value

    const normalizedSku = String(skuValue ?? '').trim()
    const normalizedName = String(name ?? '').trim()

    if (normalizedSku && !SKU_PATTERN.test(normalizedSku)) {
      return fail('Format SKU tidak valid. Contoh: OBT-TAB-001.')
    }

    if (normalizedSku.length > 50) {
      return fail('SKU maksimal 50 karakter.')
    }

    if (barcode && barcode.trim().length > 100) {
      return fail('Barcode maksimal 100 karakter.')
    }

    if (!normalizedName) {
      return fail('Nama produk wajib diisi.')
    }

    if (normalizedName.length < 2 || normalizedName.length > 180) {
      return fail('Nama produk harus 2–180 karakter.')
    }

    if (!toPositiveId(category_id)) {
      return fail('Silakan pilih kategori.')
    }

    if (!toPositiveId(unit_id)) {
      return fail('Silakan pilih satuan.')
    }

    const purchasePrice = toFiniteNumber(purchase_price)

    if (purchasePrice === null || purchasePrice < 0) {
      return fail('Harga beli tidak valid.')
    }

    const baseSellingPrice = toFiniteNumber(selling_price)

    if (baseSellingPrice === null || baseSellingPrice < 0) {
      return fail('Harga jual tidak valid.')
    }

    const baseUnitId = Number(unit_id)
    const seenUnitIds = new Set<number>()

    for (const row of unitConversions.value) {
      const rowUnitId = toPositiveId(row.unit_id)
      const quantity = toFiniteNumber(row.qty)
      const unitPrice = toFiniteNumber(row.selling_price)
      const isPurchase = Number(row.is_purchase_unit)
      const isSale = Number(row.is_sale_unit)

      const isEmpty =
        row.unit_id == null &&
        row.qty == null &&
        row.selling_price == null &&
        Number(row.is_purchase_unit) === 0 &&
        Number(row.is_sale_unit) === 0

      if (isEmpty) continue

      if (rowUnitId === null) {
        return fail('Satuan konversi wajib dipilih.', 'attributes')
      }

      if (rowUnitId === baseUnitId) {
        return fail('Satuan tambahan tidak boleh sama dengan satuan dasar.', 'attributes')
      }

      if (seenUnitIds.has(rowUnitId)) {
        return fail('Satuan yang sama tidak boleh dipilih lebih dari sekali.', 'attributes')
      }

      if (quantity === null || quantity <= 0) {
        return fail('Faktor konversi harus lebih besar dari 0.', 'attributes')
      }

      if (!isFlag(isPurchase) || !isFlag(isSale)) {
        return fail('Status satuan pembelian dan penjualan tidak valid.', 'attributes')
      }

      if (isPurchase === 0 && isSale === 0) {
        return fail('Satuan harus digunakan untuk pembelian, penjualan, atau keduanya.', 'attributes')
      }

      if (isSale === 1 && (unitPrice === null || unitPrice < 0)) {
        return fail('Harga jual satuan tambahan wajib diisi dan tidak boleh negatif.', 'attributes')
      }

      seenUnitIds.add(rowUnitId)
    }

    if (skuMode.value === 'auto' && !pharmacyForm.value.dosage_form.trim()) {
      return fail('Bentuk sediaan wajib dipilih untuk SKU otomatis.', 'attributes')
    }

    return true
  }

  /**
   * Payload harga merupakan daftar seluruh harga aktif yang dipertahankan.
   * Harga khusus pelanggan dan minimum kuantitas tetap dipertahankan
   * selama satuannya masih aktif dan masih dapat dijual.
   */
  function buildPrices(): ProductPricePayload[] {
    const baseUnitId = toPositiveId(form.value.unit_id)

    if (!baseUnitId) return []

    const retainedSaleUnitIds = new Set<number>([baseUnitId])

    for (const row of unitConversions.value) {
      const unitId = toPositiveId(row.unit_id)

      if (unitId && Number(row.is_sale_unit) === 1) {
        retainedSaleUnitIds.add(unitId)
      }
    }

    const priceMap = new Map<string, ProductPricePayload>()

    // Pertahankan harga khusus yang sudah tersimpan.
    const existingPrices = product.value?.prices ?? []

    for (const existing of existingPrices) {
      const unitId = toPositiveId(existing.unit_id)
      const minQty = toFiniteNumber(existing.min_qty)
      const priceValue = toFiniteNumber(existing.price)
      const customerType = normalizeCustomerType(existing.customer_type)

      if (
        Number(existing.is_active ?? 1) !== 1 ||
        unitId === null ||
        !retainedSaleUnitIds.has(unitId) ||
        minQty === null ||
        minQty < 1 ||
        priceValue === null ||
        priceValue < 0
      ) {
        continue
      }

      // Harga umum min_qty 1 akan dibangun ulang dari form.
      if (customerType === null && minQty === 1) {
        continue
      }

      const payload: ProductPricePayload = {
        unit_id: unitId,
        customer_type: customerType,
        min_qty: minQty,
        price: priceValue,
        is_active: 1,
      }

      priceMap.set(makePriceKey(payload), payload)
    }

    // Harga umum satuan dasar.
    const basePrice: ProductPricePayload = {
      unit_id: baseUnitId,
      customer_type: null,
      min_qty: 1,
      price: Number(form.value.selling_price),
      is_active: 1,
    }

    priceMap.set(makePriceKey(basePrice), basePrice)

    // Harga umum setiap satuan tambahan.
    for (const row of unitConversions.value) {
      const unitId = toPositiveId(row.unit_id)

      if (!unitId || Number(row.is_sale_unit) !== 1) {
        continue
      }

      const priceValue = toFiniteNumber(row.selling_price)

      if (priceValue === null || priceValue < 0) {
        continue
      }

      const payload: ProductPricePayload = {
        unit_id: unitId,
        customer_type: null,
        min_qty: 1,
        price: priceValue,
        is_active: 1,
      }

      priceMap.set(makePriceKey(payload), payload)
    }

    return [...priceMap.values()]
  }

  function buildUnitPayload(): ProductUnitPayload[] {
    return unitConversions.value
      .filter((row) => {
        return toPositiveId(row.unit_id) !== null && toFiniteNumber(row.qty) !== null && Number(row.qty) > 0
      })
      .map((row, index) => ({
        unit_id: Number(row.unit_id),
        conversion_factor: Number(row.qty),
        is_base: 0,
        is_purchase_unit: Number(row.is_purchase_unit) as 0 | 1,
        is_sale_unit: Number(row.is_sale_unit) as 0 | 1,
        is_active: 1,
        sort_order: index + 1,
      }))
  }

  function buildPharmacyAttributes(): ProductAttributesPayload {
    const pharmacy = pharmacyForm.value

    const profile = {
      generic_name: pharmacy.generic_name.trim() || null,
      active_ingredient: pharmacy.active_ingredient.trim() || null,
      dosage_form: pharmacy.dosage_form.trim() || null,
      strength: pharmacy.strength.trim() || null,
      drug_class: pharmacy.drug_class.trim() || null,
      bpom_number: pharmacy.bpom_number.trim() || null,
      requires_prescription: Number(pharmacy.requires_prescription),
      min_stock: Number(pharmacy.min_stock ?? 0),
      max_stock: pharmacy.max_stock != null ? Number(pharmacy.max_stock) : null,
      rack_location: pharmacy.rack_location.trim() || null,
      manufacturer: pharmacy.manufacturer.trim() || null,
    }

    const hasProfile = Object.entries(profile).some(([key, value]) => {
      if (key === 'requires_prescription' || key === 'min_stock') {
        return Number(value) !== 0
      }

      return value !== null && value !== ''
    })

    if (!hasProfile) return []

    return [
      {
        ...(pharmacyAttributeId.value ? { id: pharmacyAttributeId.value } : {}),
        attr_type: 'pharmacy',
        attr_group: 'profile',
        title: 'Profil Farmasi',
        value_json: profile,
        is_active: 1,
        sort_order: 1,
      },
    ]
  }

  /**
   * Backend ProductCatalogService membaca attr_type "Master"
   * untuk mendapatkan dosage_form ketika membuat SKU.
   */
  /*   function buildAttributes(): ProductAttributesPayload {
    const dosageForm = pharmacyForm.value.dosage_form.trim()

    if (!dosageForm) return []

    return [
      {
        attr_type: 'Master',
        attr_group: 'product',
        title: 'Master Product',
        value_json: {
          dosage_form: dosageForm,
        },
        is_active: 1,
        sort_order: 0,
      },
    ]
  }
 */
  function buildMediaAttributes(): ProductAttributesPayload {
    return images.images.value
      .filter((image) => Boolean(image.url) && !image.uploading)
      .map((image, index) => ({
        ...(image.id ? { id: image.id } : {}),
        attr_type: 'image',
        value_json: {
          url: image.url.startsWith(BACKEND_URL) ? image.url.slice(BACKEND_URL.length) : image.url,
        },
        is_primary: image.isPrimary ? 1 : 0,
        is_active: 1,
        sort_order: index + 1,
      }))
  }

  function buildInfoAttributes(): ProductAttributesPayload {
    return productInfos.value
      .filter((info) => info.group && info.content.trim())
      .map((info, index) => ({
        ...(info.id ? { id: info.id } : {}),
        attr_type: 'info',
        attr_group: info.group,
        title: info.title.trim() || null,
        content: info.content.trim(),
        is_active: 1,
        sort_order: index + 1,
      }))
  }

  function buildAttributes(): ProductAttributesPayload {
    return [...buildPharmacyAttributes(), ...buildMediaAttributes(), ...buildInfoAttributes()]
  }

  function buildPayload(): ProductPayload {
    return {
      sku: form.value.sku.trim(),
      sku_auto_generated: !product.value?.id && skuMode.value === 'auto',
      barcode: form.value.barcode?.trim() || null,
      name: form.value.name.trim(),
      category_id: Number(form.value.category_id),
      unit_id: Number(form.value.unit_id),
      purchase_price: Number(form.value.purchase_price),
      selling_price: Number(form.value.selling_price),
      description: form.value.description?.trim() || null,
      is_active: Number(form.value.is_active) as 0 | 1,

      // Backend memperlakukan units sebagai full-state saat field dikirim.
      units: buildUnitPayload(),

      // Backend memperlakukan prices sebagai full-state saat field dikirim.
      prices: buildPrices(),

      // Backend memperbarui ID yang dikirim dan menonaktifkan
      // atribut aktif yang tidak lagi ada dalam payload.
      attributes: buildAttributes(),
    }
  }

  async function save(): Promise<Product | null> {
    if (saving.value) return null

    const productId = toPositiveId(product.value?.id)

    if (productId && !attributesLoaded.value) {
      onWarning?.('Atribut produk belum berhasil dimuat. Penyimpanan dibatalkan agar data lama tidak terhapus.')

      activeTab.value = 'attributes'
      return null
    }

    if (!validate()) return null

    saving.value = true

    try {
      const payload = buildPayload()

      const response = productId ? await productService.update(productId, payload) : await productService.create(payload)

      const result = response.data

      if (result.error || !result.data) {
        throw new Error(typeof result.message === 'string' ? result.message : 'Gagal menyimpan produk.')
      }

      onSuccess?.(productId ? 'Produk berhasil diperbarui.' : 'Produk berhasil ditambahkan.')

      return result.data
    } catch (error: unknown) {
      onError?.(error instanceof Error ? error.message : 'Gagal menyimpan produk.')

      return null
    } finally {
      saving.value = false
    }
  }

  async function loadAttributes(): Promise<void> {
    const productId = toPositiveId(product.value?.id)

    if (!productId) {
      attributesLoaded.value = true
      return
    }

    const requestVersion = ++attributeLoadVersion

    const isCurrentRequest = (): boolean => {
      return requestVersion === attributeLoadVersion && Number(product.value?.id) === productId
    }

    attributesLoaded.value = false

    try {
      const response = await productService.getAttributes(productId)

      if (!isCurrentRequest()) return

      if (response.error || !response.data) {
        throw new Error(typeof response.message === 'string' ? response.message : 'Gagal memuat atribut produk.')
      }

      const attributes = response.data
      const pharmacy = attributes.pharmacy?.[0]

      if (pharmacy) {
        pharmacyAttributeId.value = pharmacy.id

        const data = pharmacy.value_json

        pharmacyForm.value = {
          generic_name: data.generic_name ?? '',
          active_ingredient: data.active_ingredient ?? '',
          dosage_form: data.dosage_form ?? '',
          strength: data.strength ?? '',
          drug_class: data.drug_class ?? '',
          bpom_number: data.bpom_number ?? '',
          requires_prescription: Number(data.requires_prescription ?? 0),
          min_stock: Number(data.min_stock ?? 0),
          max_stock: data.max_stock != null ? Number(data.max_stock) : null,
          rack_location: data.rack_location ?? '',
          manufacturer: data.manufacturer ?? '',
        }
      } else {
        pharmacyAttributeId.value = null
        pharmacyForm.value = createEmptyPharmacyForm()
      }

      productInfos.value = (attributes.info ?? []).map((info) => ({
        id: info.id,
        group: info.attr_group,
        title: info.title ?? '',
        content: info.content,
      }))

      unitConversions.value = mapUnitConversions(product.value)

      images.reset(
        (attributes.image ?? [])
          .map((image) => ({
            id: image.id,
            url: image.value_json?.url
              ? image.value_json.url.startsWith('http')
                ? image.value_json.url
                : `${BACKEND_URL}${image.value_json.url}`
              : '',
            isPrimary: Number(image.is_primary) === 1,
          }))
          .filter((image) => Boolean(image.url))
      )

      attributesLoaded.value = true
    } catch (error: unknown) {
      if (!isCurrentRequest()) return

      attributesLoaded.value = false

      onWarning?.(error instanceof Error ? `Atribut produk gagal dimuat: ${error.message}` : 'Atribut produk gagal dimuat.')
    }
  }

  return {
    activeTab,
    saving,
    skuMode,
    setSkuMode,
    form,
    pharmacyForm,
    pharmacyAttributeId,
    unitConversions,
    productInfos,
    sku,
    images,
    attributesLoaded,
    selectedDosageFormId,
    onDosageFormChange,
    reset,
    save,
    loadAttributes,
  }
}
