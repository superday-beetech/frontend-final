<script setup lang="ts">
import PosFeatureUnavailable from './PosFeatureUnavailable.vue'

const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <PosFeatureUnavailable
    title="Tutup Shift Kasir"
    description="Penutupan shift belum dapat diproses karena belum tersedia layanan rekonsiliasi dan penutupan sesi kasir."
    requirement="Diperlukan API untuk mengambil ringkasan penjualan, kas masuk, kas keluar, pembayaran non-tunai, menerima jumlah kas aktual, menghitung selisih, dan menutup sesi shift."
    @close="emit('close')"
  />
</template>
