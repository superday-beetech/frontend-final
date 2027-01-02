<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CashierShift } from '../../../services/cashierService'
import { printerConfigurationService } from '@/modules/templates/services/printerConfigurationService'
import type { PrinterProfile } from '@/modules/templates/services/printerConfigurationService'

const props = defineProps<{ shift: CashierShift }>()
const emit = defineEmits<{ close: [] }>()
const busy = ref<'print' | 'drawer' | null>(null)
const message = ref('')
const error = ref('')
const money = (value: number | string | null | undefined) => Number(value ?? 0).toLocaleString('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 2 })
const differenceLabel = computed(() => {
  const difference = Number(props.shift.cash_difference ?? 0)
  return difference > 0 ? 'Lebih' : difference < 0 ? 'Kurang' : 'Sesuai'
})
const html = computed(() => {
  const shift = props.shift
  const safe = (value: unknown) => String(value ?? '-').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char)
  const row = (label: string, value: unknown, strong = false) => '<div class="row' + (strong ? ' strong' : '') + '"><span>' + safe(label) + '</span><b>' + safe(value) + '</b></div>'
  return '<!doctype html><html><head><meta charset="utf-8"><title>Laporan Penutupan Shift ' + safe(shift.shift_number) + '</title><style>*{box-sizing:border-box}body{font:12px/1.45 Arial,sans-serif;color:#111;margin:0;padding:16px;max-width:420px}.center{text-align:center}.rule{border-top:1px dashed #555;margin:12px 0}.row{display:flex;justify-content:space-between;gap:12px;margin:5px 0}.row b{text-align:right}.strong{font-size:14px;border-top:1px dashed #333;padding-top:8px;margin-top:9px}.muted{color:#555;font-size:10px}</style></head><body><h2 class="center">LAPORAN PENUTUPAN SHIFT</h2><p class="center">' + safe(shift.shift_number) + '</p><div class="rule"></div>' +
    row('Kasir', 'User #' + shift.cashier_user_id) + row('Dibuka', shift.opened_at) + row('Ditutup', shift.closed_at) +
    '<div class="rule"></div>' + row('Saldo awal', money(shift.opening_cash)) + row('Kas masuk', money(shift.totals.cash_in)) + row('Kas keluar', money(shift.totals.cash_out)) +
    row('Kas seharusnya', money(shift.expected_cash)) + row('Kas aktual', money(shift.closing_cash), true) + row('Selisih (' + differenceLabel.value + ')', money(shift.cash_difference), true) +
    '<div class="rule"></div>' + row('Transaksi', shift.sales_summary?.transaction_count ?? 0) + row('Nilai penjualan', money(shift.sales_summary?.sales_total ?? 0)) +
    row('Non-tunai masuk', money(shift.totals.non_cash_in)) + row('Non-tunai keluar', money(shift.totals.non_cash_out)) +
    '<div class="rule"></div><p>Catatan: ' + safe((shift as CashierShift & { closing_note?: string | null }).closing_note || '-') + '</p><p class="center muted">Dokumen rekonsiliasi kasir · ACN ERP</p></body></html>'
})

function preview(): void {
  const popup = window.open('', '_blank', 'width=480,height=720')
  if (!popup) {
    error.value = 'Preview diblokir browser. Izinkan pop-up untuk situs ini.'
    return
  }
  popup.document.open()
  popup.document.write(html.value)
  popup.document.close()
  popup.focus()
}

async function printReport(): Promise<void> {
  if (busy.value) return
  busy.value = 'print'
  error.value = ''
  message.value = ''
  try {
    await printerConfigurationService.printHtmlForPurpose('report', html.value, 1)
    message.value = 'Laporan penutupan shift dikirim ke printer.'
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Gagal mencetak laporan penutupan shift.'
  } finally {
    busy.value = null
  }
}

async function openCashDrawer(): Promise<void> {
  if (busy.value) return
  if (!window.confirm('Kirim perintah buka laci kas melalui printer struk? Pastikan printer dan laci kas terhubung.')) return
  busy.value = 'drawer'
  error.value = ''
  message.value = ''
  try {
    const profile: PrinterProfile | null = await printerConfigurationService.getProfileForPurposeAsync('receipt')
    if (!profile || profile.protocol !== 'raw') {
      throw new Error('Cash drawer memerlukan profil printer struk dengan protokol RAW/ESC-P (QZ Tray). Atur profil tersebut di Pengaturan Printer.')
    }
    // ESC p m t1 t2 — pulse drawer kick on pin 2. Hardware may ignore this command.
    await printerConfigurationService.printRaw(profile, new Uint8Array([0x1b, 0x70, 0x00, 0x19, 0xfa]), 1)
    message.value = 'Perintah buka cash drawer berhasil dikirim. Respons fisik bergantung pada printer dan koneksi laci.'
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Gagal mengirim perintah cash drawer.'
  } finally {
    busy.value = null
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800">
      <div class="font-semibold">{{ shift.shift_number }}</div>
      <div class="mt-2 flex justify-between"><span>Kas seharusnya</span><strong>{{ money(shift.expected_cash) }}</strong></div>
      <div class="mt-1 flex justify-between"><span>Kas aktual</span><strong>{{ money(shift.closing_cash) }}</strong></div>
      <div class="mt-1 flex justify-between"><span>Selisih kas</span><strong>{{ money(shift.cash_difference) }} · {{ differenceLabel }}</strong></div>
    </div>
    <p class="text-xs text-slate-500">Shift sudah tersimpan sebagai ditutup. Cetak dan pembukaan laci adalah tindakan terpisah; kegagalan printer tidak akan membatalkan penutupan shift.</p>
    <p v-if="message" class="text-sm text-emerald-600">{{ message }}</p>
    <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
    <div class="flex flex-wrap justify-end gap-2">
      <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" @click="preview">Preview cetak</button>
      <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" :disabled="!!busy" @click="openCashDrawer">{{ busy === 'drawer' ? 'Mengirim…' : 'Buka cash drawer' }}</button>
      <button type="button" class="rounded-lg bg-primary-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" :disabled="!!busy" @click="printReport">{{ busy === 'print' ? 'Mencetak…' : 'Cetak laporan' }}</button>
      <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" @click="emit('close')">Selesai</button>
    </div>
  </div>
</template>
