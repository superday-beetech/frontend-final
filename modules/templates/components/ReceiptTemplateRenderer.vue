<script setup lang="ts">
import { computed, nextTick, onMounted, onUpdated, ref, watch } from 'vue'
import JsBarcode from 'jsbarcode'
import QRCode from 'qrcode'
import type { Sale } from '../../sales/types/sales'
import type { ReceiptTemplateRow, ReceiptTemplateBlock } from '../services/printTemplateService'
import { formatCurrency, formatQuantity } from '../../sales/utils/format'

const props = defineProps<{
  rows: ReceiptTemplateRow[]
  sale: Sale
  workspace?: string
  cashier?: string
}>()

const root = ref<HTMLElement | null>(null)
const items = computed(() => Array.isArray(props.sale.items) ? props.sale.items : [])
const charges = computed(() => Array.isArray(props.sale.additional_charges) ? props.sale.additional_charges : [])
const dateLabel = computed(() => {
  const value = props.sale.sale_date || props.sale.created_at
  if (!value) return '-'
  const date = new Date(String(value).replace(' ', 'T'))
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat('id-ID', { dateStyle: 'short', timeStyle: 'short' }).format(date)
})
const paid = computed(() => Number(props.sale.paid_amount) || 0)
const total = computed(() => Number(props.sale.total_amount) || 0)
const dpp = computed(() => Math.max(0,
  (Number(props.sale.subtotal) || 0)
  - items.value.reduce((sum, item) => sum + (Number(item.discount_amount) || 0), 0)
  - (Number(props.sale.discount_amount) || 0)
))
const change = computed(() => Number(props.sale.change_amount) || 0)
const balance = computed(() => Math.max(0, total.value - paid.value))
let renderPromise: Promise<void> | null = null
async function renderCodes(): Promise<void> {
  if (renderPromise) {
    await renderPromise
    // A render may have been requested while the previous pass was waiting for Vue.
  }
  renderPromise = (async () => {
    await nextTick()
    const element = root.value
    if (!element) return

    for (const canvas of Array.from(element.querySelectorAll<HTMLCanvasElement>('canvas[data-receipt-barcode]'))) {
      const value = canvas.dataset.receiptBarcode || ''
      if (!value) continue
      try {
        // Reset canvas before drawing so repeated previews never retain stale dimensions.
        canvas.width = 1
        canvas.height = 1
        JsBarcode(canvas, value, {
          format: 'CODE128',
          displayValue: true,
          text: value,
          height: 38,
          width: 1.5,
          margin: 2,
          background: '#ffffff',
          lineColor: '#000000',
        })
        canvas.style.display = 'block'
        canvas.style.maxWidth = '100%'
        canvas.style.height = 'auto'
      } catch (error) {
        console.error('Receipt barcode render failed:', error)
        canvas.replaceWith(document.createTextNode(value))
      }
    }

    for (const canvas of Array.from(element.querySelectorAll<HTMLCanvasElement>('canvas[data-receipt-qr]'))) {
      const value = canvas.dataset.receiptQr || ''
      if (!value) continue
      try {
        await QRCode.toCanvas(canvas, value, { width: 100, margin: 1, color: { dark: '#000000', light: '#ffffff' } })
      } catch (error) {
        console.error('Receipt QR render failed:', error)
        canvas.replaceWith(document.createTextNode(value))
      }
    }
  })()
  try {
    await renderPromise
  } finally {
    renderPromise = null
  }
}
onMounted(() => { void renderCodes() })
onUpdated(() => { void renderCodes() })
watch(() => props.rows, () => { void renderCodes() }, { deep: true, flush: 'post' })
watch(() => props.sale.sale_number, () => { void renderCodes() }, { flush: 'post' })
defineExpose({ renderCodes })

function style(block: ReceiptTemplateBlock): Record<string, string> {
  const p = block.props || {}
  const align = ['left', 'center', 'right'].includes(String(p.align)) ? String(p.align) : 'left'
  const fonts: Record<string, string> = {
    monospace: 'monospace',
    'sans-serif': 'Arial, Helvetica, sans-serif',
    serif: 'Georgia, Times New Roman, serif',
    cursive: 'cursive',
  }
  const requestedSize = Number(p.fontSize)
  const fontSize = Number.isFinite(requestedSize) ? Math.min(36, Math.max(8, requestedSize)) : 13
  const color = typeof p.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(p.color) ? p.color : '#111827'
  return {
    textAlign: align,
    fontWeight: p.bold === true ? '700' : '400',
    fontSize: fontSize + 'px',
    fontFamily: fonts[String(p.fontFamily)] || fonts.monospace,
    color,
  }
}
function paymentLabel(value?: string | null): string {
  const labels: Record<string, string> = { cash: 'Tunai', transfer: 'Transfer', qris: 'QRIS', debit: 'Kartu debit', credit: 'Kartu kredit', other: 'Lainnya' }
  return labels[value || 'other'] || 'Lainnya'
}
function display(block: ReceiptTemplateBlock): string {
  const p = block.props || {}
  if (block.type === 'company') return String(p.text || props.workspace || 'ACN')
  if (block.type === 'text') return String(p.text || block.label || '')
  return block.label || ''
}
</script>

<template>
  <div ref="root" class="receipt-template-content">
    <section v-for="row in rows" :key="row.id" class="receipt-template-row" :style="{ gridTemplateColumns: 'repeat(' + Math.max(1, row.columns.length) + ', minmax(0, 1fr))' }">
      <div v-for="column in row.columns" :key="column.id" class="receipt-template-column">
        <template v-for="block in column.blocks" :key="block.id">
          <div v-if="block.type === 'company' || block.type === 'text'" :style="style(block)" class="receipt-template-text">{{ display(block) }}</div>
          <div v-else-if="block.type === 'logo' && block.props.url" class="text-center"><img :src="String(block.props.url)" alt="Logo" class="mx-auto max-h-16 max-w-full object-contain" /></div>
          <hr v-else-if="block.type === 'divider'" class="receipt-template-divider" :class="['solid', 'dashed', 'dotted', 'double'].includes(String(block.props.style)) ? String(block.props.style) : 'solid'" />
          <div v-else-if="block.type === 'spacer'" :style="{ height: String(Number(block.props.height) || 12) + 'px' }"></div>
          <dl v-else-if="block.type === 'sale_info' || block.type === 'customer'" class="receipt-template-pairs" :style="style(block)">
            <template v-if="block.type === 'sale_info'">
              <div><dt>No. Transaksi</dt><dd>{{ sale.sale_number }}</dd></div>
              <div><dt>Tanggal</dt><dd>{{ dateLabel }}</dd></div>
              <div><dt>Kasir</dt><dd>{{ cashier || '-' }}</dd></div>
              <div v-if="sale.cashier_shift_number"><dt>Shift</dt><dd>{{ sale.cashier_shift_number }}</dd></div>
            </template>
            <template v-else>
              <div><dt>Pelanggan</dt><dd>{{ sale.customer_name || 'Umum' }}</dd></div>
            </template>
          </dl>
          <section v-else-if="block.type === 'items_table'" class="receipt-template-items" :style="style(block)">
            <div v-for="item in items" :key="item.id" class="receipt-template-item">
              <strong>{{ item.product_name || 'Produk #' + item.product_id }}</strong>
              <div><span>{{ formatQuantity(item.quantity) }} {{ item.unit_abbreviation || item.unit_name || '' }} × {{ formatCurrency(Number(item.unit_price) || 0) }}</span><b>{{ formatCurrency(Number(item.subtotal) || 0) }}</b></div>
              <small v-if="Number(item.discount_amount) > 0">Diskon item: -{{ formatCurrency(Number(item.discount_amount)) }}</small>
              <small v-if="item.notes">{{ item.notes }}</small>
            </div>
          </section>
          <section v-else-if="block.type === 'totals'" class="receipt-template-totals" :style="style(block)">
            <div><span>Subtotal</span><span>{{ formatCurrency(Number(sale.subtotal) || 0) }}</span></div>
            <div v-if="Number(sale.discount_amount) > 0"><span>Diskon transaksi</span><span>-{{ formatCurrency(Number(sale.discount_amount)) }}</span></div>
            <div><span>DPP</span><span>{{ formatCurrency(dpp) }}</span></div>
            <div v-for="charge in charges" :key="charge.id"><span>{{ charge.label }}</span><span>{{ formatCurrency(Number(charge.amount) || 0) }}</span></div>
            <div v-if="Number(sale.tax_amount) > 0"><span>Pajak</span><span>{{ formatCurrency(Number(sale.tax_amount) || 0) }}</span></div>
            <div class="receipt-template-grand"><strong>TOTAL</strong><strong>{{ formatCurrency(total) }}</strong></div>
            <div><span>Status</span><span>{{ sale.settlement_mode === 'receivable' ? 'Piutang' : sale.settlement_mode === 'partial' ? 'Sebagian' : 'Lunas' }}</span></div>
            <div><span>Metode</span><span>{{ paymentLabel(sale.payment_method) }}</span></div>
            <div><span>Dibayar</span><span>{{ formatCurrency(paid) }}</span></div>
            <div v-if="change > 0"><span>Kembalian</span><span>{{ formatCurrency(change) }}</span></div>
            <div v-if="balance > 0"><span>Sisa piutang</span><span>{{ formatCurrency(balance) }}</span></div>
            <div v-if="Number(sale.amount_received) > paid"><span>Uang diterima</span><span>{{ formatCurrency(Number(sale.amount_received)) }}</span></div>
            <div v-if="sale.reference_number"><span>Referensi</span><span>{{ sale.reference_number }}</span></div>
          </section>
          <div v-else-if="block.type === 'barcode'" class="receipt-template-code"><canvas :data-receipt-barcode="String(block.props.value || sale.sale_number)" /></div>
          <div v-else-if="block.type === 'qr_code'" class="receipt-template-qr"><canvas :data-receipt-qr="String(block.props.value || sale.sale_number)" /></div>
          <div v-else class="receipt-template-text" :style="style(block)">{{ display(block) }}</div>
        </template>
      </div>
    </section>
  </div>
</template>

<style scoped>
.receipt-template-content { width: 100%; color: #111; font: 13px/1.3 monospace; overflow-wrap: anywhere; }
.receipt-template-row { display: grid; gap: 2mm; margin-bottom: 2mm; }
.receipt-template-column { min-width: 0; }
.receipt-template-text { white-space: pre-wrap; }
.receipt-template-divider { margin: 2mm 0; border: 0; border-top: 1px solid #111; }
.receipt-template-divider.dashed { border-top-style: dashed; }
.receipt-template-divider.dotted { border-top-style: dotted; }
.receipt-template-divider.double { border-top: 3px double #111; }
.receipt-template-pairs > div, .receipt-template-totals > div { display: flex; justify-content: space-between; gap: 3mm; }
.receipt-template-pairs dd { margin: 0; text-align: right; }
.receipt-template-items { display: grid; gap: 2mm; }
.receipt-template-item > div { display: flex; justify-content: space-between; gap: 2mm; }
.receipt-template-item small { display: block; }
.receipt-template-grand { border-top: 1px dashed #111; margin-top: 1.5mm; padding-top: 1.5mm; font-size: 1.15em; }
.receipt-template-code, .receipt-template-qr { display:flex; justify-content:center; padding:2mm 0; }
.receipt-template-code canvas { max-width:100%; height:auto; }
.receipt-template-qr canvas { max-width:22mm; height:auto; }
</style>
