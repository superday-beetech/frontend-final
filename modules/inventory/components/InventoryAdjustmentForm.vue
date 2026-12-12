<script setup lang="ts">
import { reactive } from 'vue'
import type { InventoryAdjustmentDraft } from '../types/inventory'
defineProps<{ locations: Array<{ id: number; location_name: string }> }>()
const emit = defineEmits<{ submit: [payload: InventoryAdjustmentDraft]; cancel: [] }>()
const form = reactive({ location_id: 0, reason: '', notes: '', product_id: 0, quantity_in: 0, quantity_out: 0 })
function submit() {
  if (
    !form.location_id ||
    !form.product_id ||
    !form.reason.trim() ||
    (form.quantity_in <= 0 && form.quantity_out <= 0) ||
    (form.quantity_in > 0 && form.quantity_out > 0)
  )
    return
  emit('submit', {
    location_id: form.location_id,
    reason: form.reason.trim(),
    notes: form.notes.trim() || null,
    items: [{ product_id: form.product_id, quantity_in: form.quantity_in || undefined, quantity_out: form.quantity_out || undefined }],
  })
}
</script>
<template>
  <form class="space-y-4" @submit.prevent="submit">
    <p class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
      Form ini menyiapkan data penyesuaian. Endpoint penyesuaian generik belum tersedia pada backend; jangan hubungkan ke API sebelum
      endpoint dan aturan audit disahkan.
    </p>
    <label class="block text-sm font-medium">
      Lokasi
      <select v-model.number="form.location_id" class="mt-1 w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
        <option :value="0">Pilih lokasi</option>
        <option v-for="location in locations" :key="location.id" :value="location.id">{{ location.location_name }}</option>
      </select>
    </label>
    <label class="block text-sm font-medium">
      ID produk
      <input
        v-model.number="form.product_id"
        type="number"
        min="1"
        class="mt-1 w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
      />
    </label>
    <div class="grid gap-3 sm:grid-cols-2">
      <label class="block text-sm font-medium">
        Stok masuk
        <input
          v-model.number="form.quantity_in"
          type="number"
          min="0"
          step="0.001"
          class="mt-1 w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
        />
      </label>
      <label class="block text-sm font-medium">
        Stok keluar
        <input
          v-model.number="form.quantity_out"
          type="number"
          min="0"
          step="0.001"
          class="mt-1 w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
        />
      </label>
    </div>
    <label class="block text-sm font-medium">
      Alasan
      <input v-model="form.reason" required class="mt-1 w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
    </label>
    <label class="block text-sm font-medium">
      Catatan
      <textarea v-model="form.notes" rows="2" class="mt-1 w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
    </label>
    <div class="flex justify-end gap-2">
      <button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-slate-700" @click="emit('cancel')">Batal</button>
      <button type="submit" class="rounded-lg bg-slate-400 px-4 py-2 text-sm font-semibold text-white" disabled>API belum tersedia</button>
    </div>
  </form>
</template>
