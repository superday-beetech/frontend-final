<script setup lang="ts">
import GoodsReceiptFormModal from './good-receipt/form/GoodsReceiptFormModal.vue'
import type { GoodsReceiptPayload } from '../types/goodsReceipt'

const props = defineProps<{
  initialPurchaseOrderId?: number
  onOpenReceipt?: (receiptId: number) => void | Promise<void>
  returnToPurchaseOrder?: () => void | Promise<void>
}>()

const emit = defineEmits<{
  select: [payload: GoodsReceiptPayload]
  close: []
}>()
</script>

<template>
  <GoodsReceiptFormModal
    :initial-purchase-order-id="props.initialPurchaseOrderId"
    :on-open-receipt="props.onOpenReceipt"
    :on-back-to-purchase-order="props.returnToPurchaseOrder"
    @select="emit('select', $event)"
    @close="emit('close')"
  />
</template>
