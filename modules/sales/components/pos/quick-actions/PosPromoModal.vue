<script setup lang="ts">
import PosFeatureUnavailable from './PosFeatureUnavailable.vue'

const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <PosFeatureUnavailable
    title="Manajemen Promo"
    description="Fitur promo belum terhubung dengan layanan promo backend. Modal ini belum menerapkan potongan harga ke transaksi."
    requirement="Diperlukan API untuk mengambil promo aktif, memvalidasi periode dan persyaratan promo, serta menghitung nilai diskon yang sah pada transaksi."
    @close="emit('close')"
  />
</template>
