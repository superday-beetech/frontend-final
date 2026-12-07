<script setup lang="ts">
import GoodsReceiptFormModal from './good-receipt/form/GoodsReceiptFormModal.vue'
import type { GoodsReceiptPayload } from '../types/goodsReceipt'

const emit = defineEmits<{
  select: [payload: GoodsReceiptPayload]
  close: []
}>()
</script>

<template>
  <GoodsReceiptFormModal @select="emit('select', $event)" @close="emit('close')" />
</template>
