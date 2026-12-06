<script setup lang="ts">
import { ref, watch } from 'vue'
import PosIcon from '../shared/PosIcon.vue'
import PosPayment from '../payment/PosPayment.vue'
import PosTotalPanel from '../transaction/PosTotalPanel.vue'
import PosCreditBuyer from '../payment/PosCreditBuyer.vue'
import type { SettlementMode, PaymentMethod } from '../../../types/sales.ts'

const props = defineProps<{
  processing: boolean
  isDraft: boolean
  isPosted: boolean
  canCheckout: boolean
  payableTotal: number
  appliedAmount: number
  changeAmount: number
  remainingAmount: number
  settlementLabel: string
  settlementMode: SettlementMode
  paymentMethod: PaymentMethod | null
  paymentAmount: number
  dueDate: string
  dueDateError: string
  paymentReferenceNumber: string
  paymentConfirmed: boolean
  bankName?: string
  accountNumber?: string
  accountHolder?: string
  qrisImageUrl?: string
  needsBuyerInfo: boolean
  buyerName: string
  buyerPhone: string
  collateralNote: string

  onUpdateSettlementMode: (val: SettlementMode) => void
  onUpdatePaymentMethod: (val: PaymentMethod | null) => void
  onUpdatePaymentAmount: (val: number) => void
  onUpdateDueDate: (val: string) => void
  onUpdateReferenceNumber: (val: string) => void
  onUpdatePaymentConfirmed: (val: boolean) => void
  onUpdateBuyerName: (val: string) => void
  onUpdateBuyerPhone: (val: string) => void
  onUpdateCollateralNote: (val: string) => void
  onExact: () => void
  onReset: () => void
}>()

const emit = defineEmits<{
  select: [action: string]
}>()

// Local state sinkron
const localMode = ref<SettlementMode>(props.settlementMode)
const localMethod = ref<PaymentMethod | null>(props.paymentMethod)
const localAmount = ref(props.paymentAmount)
const localDueDate = ref(props.dueDate)
const localRefNumber = ref(props.paymentReferenceNumber)
const localConfirmed = ref(props.paymentConfirmed)
const localBuyerName = ref(props.buyerName)
const localBuyerPhone = ref(props.buyerPhone)
const localCollateral = ref(props.collateralNote)

// Sinkronisasi dari parent (jika parent berubah saat modal terbuka)
watch(
  () => props.settlementMode,
  (v) => (localMode.value = v)
)
watch(
  () => props.paymentMethod,
  (v) => (localMethod.value = v)
)
watch(
  () => props.paymentAmount,
  (v) => (localAmount.value = v)
)
watch(
  () => props.dueDate,
  (v) => (localDueDate.value = v)
)
watch(
  () => props.paymentReferenceNumber,
  (v) => (localRefNumber.value = v)
)
watch(
  () => props.paymentConfirmed,
  (v) => (localConfirmed.value = v)
)
watch(
  () => props.buyerName,
  (v) => (localBuyerName.value = v)
)
watch(
  () => props.buyerPhone,
  (v) => (localBuyerPhone.value = v)
)
watch(
  () => props.collateralNote,
  (v) => (localCollateral.value = v)
)

// Handler yang memanggil callback parent
function handleModeUpdate(val: SettlementMode) {
  localMode.value = val
  props.onUpdateSettlementMode(val)
}
function handleMethodUpdate(val: PaymentMethod | null) {
  localMethod.value = val
  props.onUpdatePaymentMethod(val)
}
function handleAmountUpdate(val: number) {
  localAmount.value = val
  props.onUpdatePaymentAmount(val)
}
function handleDueDateUpdate(val: string) {
  localDueDate.value = val
  props.onUpdateDueDate(val)
}
function handleRefUpdate(val: string) {
  localRefNumber.value = val
  props.onUpdateReferenceNumber(val)
}
function handleConfirmUpdate(val: boolean) {
  localConfirmed.value = val
  props.onUpdatePaymentConfirmed(val)
}
function handleBuyerName(val: string) {
  localBuyerName.value = val
  props.onUpdateBuyerName(val)
}
function handleBuyerPhone(val: string) {
  localBuyerPhone.value = val
  props.onUpdateBuyerPhone(val)
}
function handleCollateral(val: string) {
  localCollateral.value = val
  props.onUpdateCollateralNote(val)
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <!-- BODY: 2 Kolom (Kiri Rincian, Kanan Form) -->
    <div class="flex flex-col md:flex-row gap-5">
      <!-- KIRI: Rincian Total -->
      <div class="w-full md:w-5/12 flex flex-col gap-4">
        <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <PosTotalPanel
            :total="payableTotal"
            :paid="appliedAmount"
            :change="changeAmount"
            :remaining="remainingAmount"
            :settlement-label="settlementLabel"
          />
        </div>
      </div>

      <!-- KANAN: Form Pembayaran -->
      <div class="w-full md:w-7/12 flex flex-col gap-4">
        <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <PosPayment
            :mode="localMode"
            :payment-method="localMethod"
            :payment-amount="localAmount"
            :total="payableTotal"
            :due-date="localDueDate"
            :due-date-error="dueDateError"
            :reference-number="localRefNumber"
            :payment-confirmed="localConfirmed"
            :disabled="processing || isPosted"
            :bank-name="bankName"
            :account-number="accountNumber"
            :account-holder="accountHolder"
            :qris-image-url="qrisImageUrl"
            @update:mode="handleModeUpdate"
            @update:payment-method="handleMethodUpdate"
            @update:payment-amount="handleAmountUpdate"
            @update:due-date="handleDueDateUpdate"
            @update:reference-number="handleRefUpdate"
            @update:payment-confirmed="handleConfirmUpdate"
            @exact="props.onExact"
            @reset="props.onReset"
          />
          <PosCreditBuyer
            v-if="needsBuyerInfo"
            :buyer-name="localBuyerName"
            :buyer-phone="localBuyerPhone"
            :collateral-note="localCollateral"
            :disabled="processing || isPosted"
            @update:buyer-name="handleBuyerName"
            @update:buyer-phone="handleBuyerPhone"
            @update:collateral-note="handleCollateral"
          />
        </div>
      </div>
    </div>

    <!-- FOOTER AKSI -->
    <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
      <button
        type="button"
        class="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700 hover:bg-amber-100 transition-colors dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
        :disabled="processing"
        @click="emit('select', 'hold')"
      >
        <PosIcon name="pause-circle" :size="16" />
        Tahan Transaksi
      </button>

      <div class="flex items-center gap-3">
        <button
          type="button"
          class="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          @click="emit('select', 'close')"
        >
          Batal
        </button>
        <button
          v-if="!isDraft && !isPosted"
          type="button"
          class="flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white shadow-md hover:bg-emerald-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          :disabled="!canCheckout"
          @click="emit('select', 'process')"
        >
          <span v-if="processing" class="pos-spinner pos-spinner-sm"></span>
          <PosIcon v-else name="check" :size="18" />
          Bayar &amp; Selesaikan
          <kbd class="ml-1 text-[10px] bg-emerald-700 px-1.5 py-0.5 rounded text-emerald-100">F12</kbd>
        </button>
      </div>
    </div>
  </div>
</template>
