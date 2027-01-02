<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import type { Sale } from '../../../types/sales'
import { formatCurrency, formatQuantity } from '../../../utils/format'
import ReceiptTemplateRenderer from '../../../../templates/components/ReceiptTemplateRenderer.vue'
import { printTemplateService, type ReceiptTemplateRow } from '../../../../templates/services/printTemplateService'
import { printerConfigurationService, type PrinterProfile } from '../../../../templates/services/printerConfigurationService'

const props = withDefaults(defineProps<{
  sale: Sale
  workspace?: string
  cashier?: string
  paperWidth?: '58' | '80'
  templateId?: number | null
  copies?: number
  autoPrint?: boolean
}>(), { paperWidth: '80', templateId: null, copies: 1, autoPrint: false })
const emit = defineEmits<{ close: [] }>()
const templateRows = ref<ReceiptTemplateRow[] | null>(null)
const templateRenderers = ref<Array<{ renderCodes: () => Promise<void> }>>([])
const templateName = ref('')
const receiptRoot = ref<HTMLElement | null>(null)
const templateLoading = ref(true)
const printerConfigLoading = ref(true)
const printing = ref(false)
const printerProfile = ref<PrinterProfile | null>(null)
const paperPadding = ref(3)

const items = computed(() => Array.isArray(props.sale.items) ? props.sale.items : [])
const charges = computed(() => Array.isArray(props.sale.additional_charges) ? props.sale.additional_charges : [])
const total = computed(() => Number(props.sale.total_amount) || 0)
const dpp = computed(() => Math.max(0,
  (Number(props.sale.subtotal) || 0)
  - items.value.reduce((sum, item) => sum + (Number(item.discount_amount) || 0), 0)
  - (Number(props.sale.discount_amount) || 0)
))
const paid = computed(() => Number(props.sale.paid_amount) || 0)
const received = computed(() => Number(props.sale.amount_received) || paid.value)
const change = computed(() => Number(props.sale.change_amount) || 0)
const balance = computed(() => Math.max(0, total.value - paid.value))
const copies = computed(() => Math.min(5, Math.max(1, Math.trunc(Number(props.copies) || 1))))
const paymentLabel = computed(() => ({
  cash: 'Tunai', transfer: 'Transfer', qris: 'QRIS', debit: 'Kartu debit', credit: 'Kartu kredit', other: 'Lainnya',
}[props.sale.payment_method || 'other']))
const settlementLabel = computed(() => ({
  paid: 'Lunas', partial: 'Pembayaran sebagian', receivable: 'Piutang',
}[props.sale.settlement_mode] || 'Pembayaran'))
const saleDate = computed(() => {
  const raw = props.sale.sale_date || props.sale.created_at
  if (!raw) return '-'
  const date = new Date(String(raw).replace(' ', 'T'))
  return Number.isNaN(date.getTime()) ? String(raw) : new Intl.DateTimeFormat('id-ID', { dateStyle: 'short', timeStyle: 'short' }).format(date)
})

async function prepareReceiptForPrint(): Promise<void> {
  await nextTick()
  await Promise.all(templateRenderers.value.map((renderer) => renderer.renderCodes()))
}

function copyComputedStyles(source: Element, target: Element): void {
  const computed = window.getComputedStyle(source)
  const inlineStyles = Array.from(computed).map((property) => property + ':' + computed.getPropertyValue(property) + ';').join('')
  target.setAttribute('style', (target.getAttribute('style') ?? '') + ';' + inlineStyles)
  const sourceChildren = Array.from(source.children)
  const targetChildren = Array.from(target.children)
  sourceChildren.forEach((child, index) => {
    const targetChild = targetChildren[index]
    if (targetChild) copyComputedStyles(child, targetChild)
  })
}

async function performPrintReceipt(): Promise<void> {
  await prepareReceiptForPrint()
  const profile = printerProfile.value
  const source = receiptRoot.value?.querySelector<HTMLElement>('.pos-receipt-print') ?? null
  if (profile && source) {
    const clone = source.cloneNode(true) as HTMLElement
    copyComputedStyles(source, clone)
    const sourceCanvases = Array.from(source.querySelectorAll('canvas'))
    const targetCanvases = Array.from(clone.querySelectorAll('canvas'))
    sourceCanvases.forEach((canvas, index) => {
      try {
        const image = document.createElement('img')
        image.src = canvas.toDataURL('image/png')
        image.style.maxWidth = '100%'
        targetCanvases[index]?.replaceWith(image)
      } catch { /* Keep the printable text if a canvas cannot be serialized. */ }
    })
    const width = profile.paperWidthMm || (props.paperWidth === '58' ? 58 : 80)
    const height = profile.paperHeightMm > 0 ? profile.paperHeightMm + 'mm' : 'auto'
    clone.style.width = width + 'mm'
    clone.style.maxWidth = 'none'
    clone.style.margin = '0'
    const html = '<!doctype html><html><head><meta charset="utf-8"><style>@page{size:' + width + 'mm ' + height + ';margin:' + profile.marginMm + 'mm}html,body{margin:0;padding:0;color:#000;background:#fff;font-family:Arial,sans-serif}.pos-receipt-print{width:' + width + 'mm;max-width:none;margin:0;padding:3mm;box-sizing:border-box}.pos-receipt-copy{break-after:page;page-break-after:always}.pos-receipt-copy:last-child{break-after:auto;page-break-after:auto}*{box-sizing:border-box}</style></head><body>' + clone.outerHTML + '</body></html>'
    try {
      await printerConfigurationService.printHtml(profile, html, 1)
    } catch (error) {
      console.error('[PosReceipt] Gagal mengirim ke printer terpetakan.', error)
      window.print()
    }
    return
  }
  window.print()
}

async function printReceipt(): Promise<void> {
  if (printing.value || templateLoading.value || printerConfigLoading.value) return
  printing.value = true
  try {
    await performPrintReceipt()
  } finally {
    printing.value = false
  }
}

onMounted(async () => {
  try {
    const template = await printTemplateService.getForPos(props.paperWidth, props.templateId)
    const rows = template?.design_json?.rows
    if (template && Array.isArray(rows) && rows.length) {
      templateRows.value = rows
      templateName.value = template.name
      const configuredPadding = Number(template.paper_config?.padding ?? template.design_json?.paperSettings?.padding)
      paperPadding.value = Number.isFinite(configuredPadding) ? Math.min(15, Math.max(0, configuredPadding)) : 3
    }
  } catch (error) {
    console.error('[PosReceipt] Gagal memuat template struk POS; menggunakan layout bawaan.', error)
  } finally {
    templateLoading.value = false
  }
  try {
    const loaded = await printerConfigurationService.loadDevice()
    const profileId = loaded.configuration.routes.receipt
    printerProfile.value = loaded.configuration.profiles.find((item) => item.id === profileId) ?? null
  } catch (error) {
    console.error('[PosReceipt] Gagal memuat pemetaan printer terminal.', error)
  } finally {
    printerConfigLoading.value = false
  }
  if (props.autoPrint) {
    await printReceipt()
  }
})
</script>

<template>
  <div ref="receiptRoot" class="pos-receipt-overlay" role="dialog" aria-modal="true" aria-label="Struk penjualan">
    <section class="pos-receipt-dialog">
      <header class="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div><h2 class="text-sm font-bold text-slate-900">Struk transaksi</h2><p class="text-xs text-slate-500">{{ sale.sale_number }}</p><p v-if="templateName" class="text-[11px] text-slate-500">Template: {{ templateName }}</p></div>
        <button type="button" class="pos-button pos-button-secondary pos-button-sm" @click="emit('close')">Tutup</button>
      </header>
      <div class="pos-receipt-actions flex justify-end gap-2 border-b border-slate-200 px-4 py-3">
        <button type="button" class="pos-button pos-button-primary" :disabled="templateLoading || printerConfigLoading || printing" @click="printReceipt">{{ templateLoading || printerConfigLoading ? 'Menyiapkan…' : printing ? 'Mengirim…' : 'Cetak ' + copies + ' salinan' }}</button>
      </div>
      <div class="pos-receipt-scroll">
        <div class="pos-receipt-print" :class="`paper-${paperWidth}`" :style="{ '--receipt-paper-width': paperWidth === '58' ? '58mm' : '80mm', '--receipt-paper-padding': paperPadding + 'mm' }">
          <article v-for="copy in copies" :key="copy" class="pos-receipt-copy">
            <p v-if="templateLoading" class="py-8 text-center text-xs text-slate-500">Memuat desain struk POS…</p>
            <ReceiptTemplateRenderer
              v-else-if="templateRows"
              ref="templateRenderers"
              :rows="templateRows"
              :sale="sale"
              :workspace="workspace"
              :cashier="cashier"
            />
            <template v-else>
            <header class="text-center">
              <h1 class="text-base font-black uppercase">{{ workspace || 'ACN' }}</h1>
              <p class="text-xs font-semibold">BUKTI PENJUALAN</p>
              <p class="mt-1 text-xs">{{ sale.sale_number }}</p>
              <p class="text-[11px]">{{ saleDate }}</p>
            </header>
            <div class="my-3 border-t border-dashed border-black"></div>
            <dl class="space-y-1 text-[11px]">
              <div class="flex justify-between gap-3"><dt>Kasir</dt><dd class="text-right">{{ cashier || '-' }}</dd></div>
              <div class="flex justify-between gap-3"><dt>Pelanggan</dt><dd class="text-right">{{ sale.customer_name || 'Umum' }}</dd></div>
              <div v-if="sale.cashier_shift_number" class="flex justify-between gap-3"><dt>Shift</dt><dd>{{ sale.cashier_shift_number }}</dd></div>
            </dl>
            <div class="my-3 border-t border-dashed border-black"></div>
            <section v-if="items.length" class="space-y-2 text-[11px]">
              <div v-for="item in items" :key="item.id" class="break-inside-avoid">
                <p class="font-semibold">{{ item.product_name || `Produk #${item.product_id}` }}</p>
                <p class="flex justify-between gap-2"><span>{{ formatQuantity(item.quantity) }} {{ item.unit_abbreviation || item.unit_name || '' }} × {{ formatCurrency(Number(item.unit_price) || 0) }}</span><strong>{{ formatCurrency(Number(item.subtotal) || 0) }}</strong></p>
                <p v-if="Number(item.discount_amount) > 0" class="text-right text-[10px]">Diskon item: -{{ formatCurrency(Number(item.discount_amount)) }}</p>
                <p v-if="item.notes" class="text-[10px]">Catatan: {{ item.notes }}</p>
              </div>
            </section>
            <p v-else class="text-center text-xs">Rincian item tidak tersedia.</p>
            <div class="my-3 border-t border-dashed border-black"></div>
            <dl class="space-y-1 text-[11px]">
              <div class="flex justify-between gap-3"><dt>Subtotal</dt><dd>{{ formatCurrency(Number(sale.subtotal) || 0) }}</dd></div>
              <div v-if="Number(sale.discount_amount) > 0" class="flex justify-between gap-3"><dt>Diskon transaksi</dt><dd>-{{ formatCurrency(Number(sale.discount_amount)) }}</dd></div>
              <div class="flex justify-between gap-3 font-semibold"><dt>DPP</dt><dd>{{ formatCurrency(dpp) }}</dd></div>
              <div v-for="charge in charges" :key="charge.id" class="flex justify-between gap-3"><dt>{{ charge.label }}</dt><dd>{{ formatCurrency(Number(charge.amount) || 0) }}</dd></div>
              <div v-if="Number(sale.tax_amount) > 0" class="flex justify-between gap-3"><dt>Pajak</dt><dd>{{ formatCurrency(Number(sale.tax_amount) || 0) }}</dd></div>
            </dl>
            <div class="my-2 border-t border-dashed border-black"></div>
            <div class="flex justify-between gap-3 text-sm font-black"><span>TOTAL</span><span>{{ formatCurrency(total) }}</span></div>
            <dl class="mt-2 space-y-1 text-[11px]">
              <div class="flex justify-between gap-3"><dt>Status</dt><dd>{{ settlementLabel }}</dd></div>
              <div class="flex justify-between gap-3"><dt>Metode</dt><dd>{{ paymentLabel }}</dd></div>
              <div class="flex justify-between gap-3"><dt>Dibayar</dt><dd>{{ formatCurrency(paid) }}</dd></div>
              <div v-if="received > paid" class="flex justify-between gap-3"><dt>Uang diterima</dt><dd>{{ formatCurrency(received) }}</dd></div>
              <div v-if="change > 0" class="flex justify-between gap-3 font-semibold"><dt>Kembalian</dt><dd>{{ formatCurrency(change) }}</dd></div>
              <div v-if="balance > 0" class="flex justify-between gap-3 font-semibold"><dt>Sisa piutang</dt><dd>{{ formatCurrency(balance) }}</dd></div>
              <div v-if="sale.reference_number" class="flex justify-between gap-3"><dt>Referensi</dt><dd class="break-all text-right">{{ sale.reference_number }}</dd></div>
            </dl>
            <div class="my-3 border-t border-dashed border-black"></div>
            <footer class="text-center text-[10px]"><p>Terima kasih atas transaksi Anda.</p><p>Simpan struk ini sebagai bukti pembayaran.</p></footer>
          </template>
          </article>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.pos-receipt-overlay { position: fixed; inset: 0; z-index: 10050; display: flex; align-items: center; justify-content: center; padding: 1rem; background: rgb(15 23 42 / 55%); }
.pos-receipt-dialog { display: flex; width: min(100%, 42rem); max-height: min(90vh, 56rem); flex-direction: column; overflow: hidden; border-radius: 1rem; background: white; color: #0f172a; box-shadow: 0 24px 64px rgb(15 23 42 / 25%); }
.pos-receipt-scroll { overflow: auto; padding: 1rem; }
.pos-receipt-print { box-sizing: border-box; width: 100%; max-width: 320px; margin: 0 auto; padding: var(--receipt-paper-padding, 3mm); background: white; color: black; font-family: Arial, sans-serif; }
.pos-receipt-print.paper-58 { max-width: 220px; }
.pos-receipt-copy { padding: 0 0 1.25rem; }
.pos-receipt-copy + .pos-receipt-copy { border-top: 1px dashed #999; padding-top: 1.25rem; }
@page { margin: 3mm; }
@media print {
  :global(body *) { visibility: hidden !important; }
  :global(.pos-receipt-print), :global(.pos-receipt-print *) { visibility: visible !important; }
  :global(.pos-receipt-print) { position: absolute !important; inset: 0 auto auto 0 !important; box-sizing: border-box !important; width: var(--receipt-paper-width) !important; max-width: none !important; margin: 0 !important; padding: var(--receipt-paper-padding, 3mm) !important; }
  .pos-receipt-overlay { position: static; display: block; padding: 0; background: white; }
  .pos-receipt-dialog { display: block; width: auto; max-height: none; overflow: visible; border: 0; border-radius: 0; box-shadow: none; }
  .pos-receipt-dialog > header, .pos-receipt-actions { display: none !important; }
  .pos-receipt-scroll { overflow: visible; padding: 0; }
  .pos-receipt-copy { padding: 0 0 4mm; }
  .pos-receipt-copy + .pos-receipt-copy { break-before: page; border: 0; padding-top: 0; }
}
</style>
