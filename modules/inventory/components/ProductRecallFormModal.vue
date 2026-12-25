<script setup lang="ts">
import { computed, ref } from 'vue'
import { AlertTriangle, PackageSearch } from '@lucide/vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseCheckbox from '@/shared/components/ui/form/BaseCheckbox.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import type { ProductBatch } from '../types/inventory'

const props = defineProps<{ batches: ProductBatch[] }>()
const emit = defineEmits<{ select: [value: { recall_number: string; reason: string; severity: string; source: string; notes: string; batch_ids: number[] }]; close: [] }>()
const form = ref({ recall_number: '', reason: '', severity: 'medium', source: '', notes: '' })
const selectedBatchIds = ref<number[]>([])
const error = ref('')
const options = [{ label: 'Rendah', value: 'low' }, { label: 'Sedang', value: 'medium' }, { label: 'Tinggi', value: 'high' }, { label: 'Kritis', value: 'critical' }]
const available = computed(() => props.batches.filter(batch => batch.status !== 'recalled' && Number(batch.quantity_remaining) > 0))
function toggleBatch(id: number, checked: boolean | number | string) {
  selectedBatchIds.value = checked ? [...new Set([...selectedBatchIds.value, id])] : selectedBatchIds.value.filter(value => value !== id)
}
function submit() {
  error.value = ''
  if (!form.value.recall_number.trim() || !form.value.reason.trim()) { error.value = 'Nomor dan alasan recall wajib diisi.'; return }
  if (selectedBatchIds.value.length === 0) { error.value = 'Pilih minimal satu batch terdampak.'; return }
  emit('select', { ...form.value, batch_ids: selectedBatchIds.value })
}
</script>

<template>
  <form class="space-y-5" @submit.prevent="submit">
    <div class="flex gap-3 rounded-xl bg-amber-50 p-3 text-amber-800 dark:bg-amber-950/30 dark:text-amber-200"><AlertTriangle class="mt-0.5 size-5 shrink-0" /><p class="text-xs leading-relaxed">Pembuatan recall mencatat batch terdampak. Karantina stok dilakukan melalui tindakan Terapkan Recall setelah dokumen dibuat.</p></div>
    <div class="grid gap-3 sm:grid-cols-2">
      <BaseInput v-model="form.recall_number" label="Nomor recall" placeholder="RCL-20261226-001" required maxlength="100" />
      <BaseSelect v-model="form.severity" label="Tingkat risiko" :options="options" />
    </div>
    <BaseInput v-model="form.reason" label="Alasan recall" placeholder="Jelaskan alasan penarikan..." required />
    <BaseInput v-model="form.source" label="Sumber informasi" placeholder="Supplier, regulator, laporan pelanggan..." maxlength="150" />
    <BaseInput v-model="form.notes" label="Catatan" placeholder="Catatan tambahan (opsional)" />
    <div class="space-y-2">
      <div class="flex items-center justify-between"><p class="text-sm font-semibold text-slate-800 dark:text-white">Pilih batch terdampak</p><span class="text-xs text-slate-500">{{ selectedBatchIds.length }} dipilih</span></div>
      <div class="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-3 dark:border-slate-700">
        <div v-for="batch in available" :key="batch.id" class="rounded-lg border border-slate-100 p-3 dark:border-slate-800">
          <BaseCheckbox :model-value="selectedBatchIds.includes(Number(batch.id))" :label="batch.product_name" :description="batch.sku || undefined" @update:model-value="value => toggleBatch(Number(batch.id), value)" />
          <p class="ml-8 mt-1 text-xs text-slate-500">Batch {{ batch.batch_number || '#' + batch.id }} · Sisa {{ batch.quantity_remaining }} · Kedaluwarsa {{ batch.expired_at || '—' }}</p>
        </div>
        <div v-if="available.length === 0" class="py-8 text-center text-sm text-slate-500"><PackageSearch class="mx-auto mb-2 size-6" />Tidak ada batch tersedia untuk dipilih.</div>
      </div>
    </div>
    <p v-if="error" class="text-sm text-rose-600" role="alert">{{ error }}</p>
    <div class="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800"><BaseButton variant="secondary" @click="emit('close')">Batal</BaseButton><BaseButton type="submit" :disabled="available.length === 0">Buat Recall</BaseButton></div>
  </form>
</template>
