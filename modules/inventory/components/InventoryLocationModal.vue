<script setup lang="ts">
import InventoryLocationForm from './InventoryLocationForm.vue'
const props = defineProps<{ open: boolean; saving?: boolean }>()
const emit = defineEmits<{ submit: [value: { location_code: string; location_name: string; location_type: string; is_default: boolean }]; close: [] }>()
</script>
<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm" @click.self="emit('close')" @keydown.esc="emit('close')">
      <section role="dialog" aria-modal="true" aria-labelledby="inventory-location-title" class="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div class="mb-5"><h2 id="inventory-location-title" class="text-lg font-semibold text-slate-900 dark:text-white">Tambah lokasi persediaan</h2><p class="mt-1 text-sm text-slate-500">Buat gudang, toko, rak, atau lokasi transit.</p></div>
        <InventoryLocationForm :saving="props.saving" @submit="emit('submit', $event)" @cancel="emit('close')" />
      </section>
    </div>
  </Teleport>
</template>
