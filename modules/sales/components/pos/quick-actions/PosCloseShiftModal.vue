<script setup lang="ts">
import { computed, ref } from 'vue'
import { cashierService, type CashierShift } from '../../../services/cashierService'

const props = defineProps<{ shift: CashierShift }>()
const emit = defineEmits<{ close: []; select: [value: unknown] }>()
const closingCash = ref(Number(props.shift.expected_cash_live ?? props.shift.opening_cash))
const note = ref('')
const loading = ref(false)
const error = ref('')
const money = (value: number | string) => Number(value || 0).toLocaleString('id-ID')
const expectedCash = computed(() => Number(props.shift.expected_cash_live || 0))

async function submit(): Promise<void> {
  if (loading.value || !Number.isFinite(closingCash.value) || closingCash.value < 0) return
  loading.value = true
  error.value = ''
  try {
    const result = await cashierService.close({ shift_id: props.shift.id, closing_cash: closingCash.value, closing_note: note.value.trim() || null })
    emit('select', result.shift)
    emit('close')
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Gagal menutup shift kasir.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="submit">
    <div class="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
      <div class="flex justify-between"><span>Nomor shift</span><strong>{{ shift.shift_number }}</strong></div>
      <div class="mt-2 flex justify-between"><span>Saldo awal</span><strong>Rp {{ money(shift.opening_cash) }}</strong></div>
      <div class="mt-2 flex justify-between"><span>Kas masuk</span><strong>Rp {{ money(shift.totals.cash_in) }}</strong></div>
      <div class="mt-2 flex justify-between"><span>Kas keluar</span><strong>Rp {{ money(shift.totals.cash_out) }}</strong></div>
      <div class="mt-2 flex justify-between border-t pt-2"><span>Kas seharusnya</span><strong>Rp {{ money(expectedCash) }}</strong></div>
      <div class="mt-1 flex justify-between text-slate-500"><span>Non-tunai masuk / keluar</span><span>Rp {{ money(shift.totals.non_cash_in) }} / Rp {{ money(shift.totals.non_cash_out) }}</span></div>
    </div>
    <div>
      <label class="mb-1 block text-sm font-semibold text-slate-700">Kas aktual saat tutup (Rp)</label>
      <input v-model.number="closingCash" type="number" min="0" step="100" required class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
    </div>
    <div>
      <label class="mb-1 block text-sm font-semibold text-slate-700">Catatan penutupan</label>
      <textarea v-model="note" rows="2" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Opsional" />
    </div>
    <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
    <div class="flex justify-end gap-2">
      <button type="button" class="rounded-lg border px-4 py-2 text-sm" @click="emit('close')">Batal</button>
      <button type="submit" :disabled="loading" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{{ loading ? 'Memproses…' : 'Tutup & Rekonsiliasi' }}</button>
    </div>
  </form>
</template>
