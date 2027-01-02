<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'

const props = defineProps<{
  paymentNumber: string
}>()

const emit = defineEmits<{
  select: [reason: string]
}>()

const reason = ref('')
const canSubmit = computed(() => reason.value.trim().length > 0 && reason.value.trim().length <= 500)

function submit(): void {
  if (!canSubmit.value) return
  emit('select', reason.value.trim())
}
</script>

<template>
  <div class="space-y-5">
    <div class="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-sm leading-6 shadow-sm shadow-rose-950/[0.03] text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
      Pembayaran <strong>{{ props.paymentNumber }}</strong> akan dibatalkan melalui jurnal pembalik dan transaksi kas/bank pembalik. Riwayat pembayaran tetap disimpan.
    </div>

    <BaseTextarea
      v-model="reason"
      label="Alasan pembatalan"
      placeholder="Jelaskan alasan pembatalan pembayaran..."
      :rows="4"
      :maxlength="500"
      required
    />

    <div class="flex justify-end gap-2 border-t border-slate-200 pt-5 dark:border-slate-800 dark:border-slate-800">
      <BaseButton variant="secondary" @click="$emit('select', '')">Batal</BaseButton>
      <BaseButton variant="danger" :disabled="!canSubmit" @click="submit">Lanjutkan pembatalan</BaseButton>
    </div>
  </div>
</template>
