<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import cashierService, { type CashierDailySales, type CashierDailyStock, type CashierShift } from '../../../services/cashierService'

const emit = defineEmits<{ close: [] }>()
const now = new Date()
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
const dateFrom = ref(today)
const dateTo = ref(today)
const shifts = ref<CashierShift[]>([])
const dailySales = ref<CashierDailySales[]>([])
const dailyStock = ref<CashierDailyStock[]>([])
const loading = ref(false)
const error = ref('')
const allExpenses = computed(() => shifts.value.flatMap((shift) => (shift.expenses ?? []).map((expense) => ({ ...expense, shift_number: shift.shift_number, cashier_user_id: shift.cashier_user_id }))))
const money = (value: number | string) => Number(value || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 })
const expenseTotal = (shift: CashierShift) => (shift.expenses ?? []).reduce((sum, expense) => sum + Number(expense.amount || 0), 0)
const qty = (value: number | string) => Number(value || 0).toLocaleString('id-ID', { maximumFractionDigits: 3 })

async function load(): Promise<void> {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const result = await cashierService.report({ date_from: dateFrom.value, date_to: dateTo.value })
    shifts.value = result.items ?? []
    dailySales.value = result.daily_sales ?? []
    dailyStock.value = result.daily_stock_movements ?? []
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Gagal memuat laporan kasir.'
  } finally {
    loading.value = false
  }
}
onMounted(() => { void load() })
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-end gap-3">
      <label class="text-xs font-semibold text-slate-600">Dari tanggal<input v-model="dateFrom" type="date" class="mt-1 block rounded-lg border border-slate-300 px-2 py-2 text-sm"></label>
      <label class="text-xs font-semibold text-slate-600">Sampai tanggal<input v-model="dateTo" type="date" class="mt-1 block rounded-lg border border-slate-300 px-2 py-2 text-sm"></label>
      <button type="button" :disabled="loading" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" @click="load">{{ loading ? 'Memuat…' : 'Tampilkan' }}</button>
    </div>
    <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
    <div>
      <h3 class="mb-2 text-sm font-bold text-slate-800">Rekap penjualan harian</h3>
      <div class="overflow-x-auto rounded-lg border border-slate-200">
        <table class="min-w-full text-xs">
          <thead class="bg-slate-50"><tr><th class="p-2 text-left">Tanggal</th><th class="p-2 text-right">Transaksi</th><th class="p-2 text-right">Penjualan</th><th class="p-2 text-right">Kas masuk</th><th class="p-2 text-right">Non-tunai masuk</th><th class="p-2 text-right">Piutang</th></tr></thead>
          <tbody><tr v-for="row in dailySales" :key="row.report_date" class="border-t"><td class="p-2">{{ row.report_date }}</td><td class="p-2 text-right">{{ row.transaction_count }}</td><td class="p-2 text-right">Rp {{ money(row.sales_total) }}</td><td class="p-2 text-right">Rp {{ money(row.cash_in_total) }}</td><td class="p-2 text-right">Rp {{ money(row.non_cash_in_total) }}</td><td class="p-2 text-right">Rp {{ money(row.receivable_total) }}</td></tr><tr v-if="!dailySales.length"><td colspan="6" class="p-4 text-center text-slate-500">Belum ada transaksi pada rentang ini.</td></tr></tbody>
        </table>
      </div>
    </div>
    <div>
      <h3 class="mb-2 text-sm font-bold text-slate-800">Akumulasi pergerakan stok harian</h3>
      <div class="overflow-x-auto rounded-lg border border-slate-200">
        <table class="min-w-full text-xs">
          <thead class="bg-slate-50"><tr><th class="p-2 text-left">Tanggal</th><th class="p-2 text-left">Produk</th><th class="p-2 text-right">Stok masuk</th><th class="p-2 text-right">Stok keluar</th><th class="p-2 text-right">Selisih bersih</th></tr></thead>
          <tbody><tr v-for="row in dailyStock" :key="`${row.report_date}-${row.product_id}`" class="border-t"><td class="p-2">{{ row.report_date }}</td><td class="p-2">{{ row.product_name }}<div class="text-slate-500">{{ row.sku }} · {{ row.unit ?? '-' }}</div></td><td class="p-2 text-right">{{ qty(row.quantity_in) }}</td><td class="p-2 text-right">{{ qty(row.quantity_out) }}</td><td class="p-2 text-right">{{ qty(row.net_quantity) }}</td></tr><tr v-if="!dailyStock.length"><td colspan="5" class="p-4 text-center text-slate-500">Belum ada pergerakan stok pada rentang ini.</td></tr></tbody>
        </table>
      </div>
      <p class="mt-1 text-[11px] text-slate-500">Pergerakan stok ditampilkan per produk dan satuan pada unit organisasi yang sedang aktif; data tidak dibatasi hanya pada transaksi kasir.</p>
    </div>
    <div>
      <h3 class="mb-2 text-sm font-bold text-slate-800">Riwayat shift kasir</h3>
      <div class="max-h-56 overflow-auto rounded-lg border border-slate-200">
        <table class="min-w-full text-xs">
          <thead class="sticky top-0 bg-slate-50"><tr><th class="p-2 text-left">Shift / Kasir</th><th class="p-2 text-left">Mulai</th><th class="p-2 text-left">Status</th><th class="p-2 text-right">Penjualan</th><th class="p-2 text-right">Pengeluaran</th><th class="p-2 text-right">Selisih kas</th></tr></thead>
          <tbody><tr v-for="shift in shifts" :key="shift.id" class="border-t"><td class="p-2">{{ shift.shift_number }}<div class="text-slate-500">User #{{ shift.cashier_user_id }}</div></td><td class="p-2">{{ shift.opened_at }}</td><td class="p-2">{{ shift.status }}</td><td class="p-2 text-right">{{ shift.sales_summary?.transaction_count ?? 0 }} / Rp {{ money(shift.sales_summary?.sales_total ?? 0) }}</td><td class="p-2 text-right">Rp {{ money(expenseTotal(shift)) }}</td><td class="p-2 text-right">{{ shift.cash_difference == null ? '—' : 'Rp ' + money(shift.cash_difference) }}</td></tr><tr v-if="!shifts.length"><td colspan="6" class="p-4 text-center text-slate-500">Belum ada shift pada rentang ini.</td></tr></tbody>
        </table>
      </div>
    </div>
    <div>
      <h3 class="mb-2 text-sm font-bold text-slate-800">Rincian pengeluaran per kasir</h3>
      <div class="max-h-56 overflow-auto rounded-lg border border-slate-200">
        <table class="min-w-full text-xs">
          <thead class="sticky top-0 bg-slate-50"><tr><th class="p-2 text-left">Kasir / Shift</th><th class="p-2 text-left">Tanggal / Nomor</th><th class="p-2 text-left">Kategori / Keterangan</th><th class="p-2 text-left">Metode</th><th class="p-2 text-right">Nominal</th></tr></thead>
          <tbody><tr v-for="expense in allExpenses" :key="expense.id" class="border-t"><td class="p-2">User #{{ expense.cashier_user_id }}<div class="text-slate-500">{{ expense.shift_number }}</div></td><td class="p-2">{{ expense.expense_date }}<div class="text-slate-500">{{ expense.expense_number }}</div></td><td class="p-2">{{ expense.category }}<div class="text-slate-500">{{ expense.description }}</div></td><td class="p-2">{{ expense.payment_method }}</td><td class="p-2 text-right">Rp {{ money(expense.amount) }}</td></tr><tr v-if="!allExpenses.length"><td colspan="5" class="p-4 text-center text-slate-500">Belum ada pengeluaran pada rentang ini.</td></tr></tbody>
        </table>
      </div>
    </div>
    <div class="flex justify-end"><button type="button" class="rounded-lg border border-slate-300 px-4 py-2 text-sm" @click="emit('close')">Tutup</button></div>
  </div>
</template>
