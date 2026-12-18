<script setup lang="ts">
import { ref } from 'vue'
import { cashierService } from '../../../services/cashierService'

const emit = defineEmits<{ close: []; select: [value: unknown] }>()
const openingCash = ref(0)
const note = ref('')
const loading = ref(false)
const error = ref('')

async function submit(): Promise<void> {
  if (loading.value || !Number.isFinite(openingCash.value) || openingCash.value < 0) return
  loading.value = true
  error.value = ''
  try {
    const result = await cashierService.open({ opening_cash: openingCash.value, opening_note: note.value.trim() || null })
    emit('select', result.shift)
    emit('close')
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Gagal membuka shift kasir.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="submit">
    <div>
      <label class="mb-1 block text-sm font-semibold text-slate-700">Saldo awal kas (Rp)</label>
      <input v-model.number="openingCash" type="number" min="0" step="100" required class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
    </div>
    <div>
      <label class="mb-1 block text-sm font-semibold text-slate-700">Catatan pembukaan</label>
      <textarea v-model="note" rows="2" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Opsional" />
    </div>
    <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
    <div class="flex justify-end gap-2">
      <button type="button" class="rounded-lg border px-4 py-2 text-sm" @click="emit('close')">Batal</button>
      <button type="submit" :disabled="loading" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{{ loading ? 'Memproses…' : 'Buka Shift' }}</button>
    </div>
  </form>
</template>
