<script setup lang="ts">
import { reactive, watch } from 'vue'
import type { CreateStockOpnamePayload, InventoryLocation } from '../types/inventory'
const props = defineProps<{ locations: InventoryLocation[]; saving?: boolean; initialLocationId?: number | null }>()
const emit = defineEmits<{ submit: [payload: CreateStockOpnamePayload]; cancel: [] }>()
function localDateValue(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
const form = reactive({ opname_number: '', opname_date: localDateValue(), location_id: undefined as number | undefined, notes: '' })
watch(() => props.initialLocationId, value => { if (value) form.location_id = value }, { immediate: true })
function submit() { emit('submit', { opname_number: form.opname_number.trim(), opname_date: form.opname_date, location_id: form.location_id, notes: form.notes.trim() || null }) }
</script>
<template><form class="space-y-4" @submit.prevent="submit"><label class="block text-sm font-medium">Nomor opname<input v-model="form.opname_number" required maxlength="40" class="mt-1 w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></label><label class="block text-sm font-medium">Lokasi<select v-model.number="form.location_id" required class="mt-1 w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-950"><option :value="undefined">Pilih lokasi</option><option v-for="location in locations" :key="location.id" :value="location.id">{{ location.location_name }} ({{ location.location_code }})</option></select></label><label class="block text-sm font-medium">Tanggal<input v-model="form.opname_date" type="date" required class="mt-1 w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></label><label class="block text-sm font-medium">Catatan<textarea v-model="form.notes" rows="2" class="mt-1 w-full rounded-lg border px-3 py-2 dark:border-slate-700 dark:bg-slate-950" /></label><div class="flex justify-end gap-2 border-t pt-4 dark:border-slate-800"><button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-slate-700" :disabled="saving" @click="emit('cancel')">Batal</button><button type="submit" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" :disabled="saving || !form.location_id">Buat dokumen</button></div></form></template>
