<script setup lang="ts">
import { ref } from 'vue'
import PosIcon from '../shared/PosIcon.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import type { PaymentMethod } from '../../../types/sales.ts'
defineProps<{
  method: PaymentMethod
  bankName?: string
  accountNumber?: string
  accountHolder?: string
  qrisImageUrl?: string | null
  referenceNumber?: string
}>()
const emit = defineEmits<{ 'update:referenceNumber': [value: string] }>()
const qrisOpen = ref(false)
</script>

<template>
  <section v-if="method === 'transfer'" class="pos-pay-info">
    <div v-if="bankName && accountNumber" class="pos-bank-line">
      <PosIcon name="landmark" />
      <div>
        <strong>{{ bankName }} · {{ accountNumber }}</strong>
        <small>a.n. {{ accountHolder || '-' }}</small>
      </div>
    </div>
    <p v-else class="pos-notice is-warning">Rekening tujuan belum dikonfigurasi di pengaturan pembayaran.</p>
    <BaseInput
      :model-value="referenceNumber ?? ''"
      size="sm"
      aria-label="Nomor referensi transfer"
      placeholder="No. referensi transfer (jika ada)"
      @update:model-value="emit('update:referenceNumber', $event)"
    />
  </section>
  <section v-else-if="method === 'qris'" class="pos-pay-info">
    <template v-if="qrisImageUrl">
      <button type="button" class="pos-button pos-button-soft-primary pos-button-sm" @click="qrisOpen = true">
        <PosIcon name="qr-code" :size="15" />
        Tampilkan kode QRIS
      </button>
      <div
        v-if="qrisOpen"
        class="pos-qr-overlay"
        role="dialog"
        aria-modal="true"
        aria-label="Kode QRIS pembayaran"
        @click.self="qrisOpen = false"
      >
        <div class="pos-qr-card">
          <img :src="qrisImageUrl" alt="Kode QRIS pembayaran" />
          <button type="button" class="pos-button pos-button-primary" @click="qrisOpen = false">Tutup</button>
        </div>
      </div>
    </template>
    <p v-else class="pos-notice is-warning">QRIS belum dikonfigurasi di pengaturan pembayaran.</p>
  </section>
  <section v-else-if="method === 'debit' || method === 'credit'" class="pos-pay-info">
    <BaseInput
      :model-value="referenceNumber ?? ''"
      size="sm"
      aria-label="Nomor referensi atau approval mesin EDC"
      placeholder="No. referensi / approval EDC"
      @update:model-value="emit('update:referenceNumber', $event)"
    />
  </section>
</template>
