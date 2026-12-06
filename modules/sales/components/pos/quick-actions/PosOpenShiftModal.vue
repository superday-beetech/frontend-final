<script setup lang="ts">
import PosFeatureUnavailable from './PosFeatureUnavailable.vue'

const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <PosFeatureUnavailable
    title="Buka Shift Kasir"
    description="Pembukaan shift belum dapat diproses karena layanan shift kasir belum tersedia pada backend yang diperiksa."
    requirement="Diperlukan API untuk membuat sesi shift berdasarkan kasir dan unit organisasi, mencatat saldo awal kas, serta waktu pembukaan shift."
    @close="emit('close')"
  />
</template>
