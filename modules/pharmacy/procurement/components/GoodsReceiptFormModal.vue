<script setup lang="ts">
import GoodsReceiptFormModal from './good-receipt/form/GoodsReceiptFormModal.vue'
import type { GoodsReceiptPayload } from '../types/goodsReceipt'

const props = defineProps<{
  initialPurchaseOrderId?: number
}>()

const emit = defineEmits<{
  select: [payload: GoodsReceiptPayload]
  close: []
}>()
</script>

<template>
  <GoodsReceiptFormModal :initial-purchase-order-id="props.initialPurchaseOrderId" @select="emit('select', $event)" @close="emit('close')" />
</template>
