<script setup lang="ts">
import { computed } from 'vue'
import PosIcon from '../shared/PosIcon.vue'
import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'
import PosPayment from '../payment/PosPayment.vue'
import PosTotalPanel from './PosTotalPanel.vue'
import PosCreditBuyer from '../payment/PosCreditBuyer.vue'
import type { SettlementMode, PaymentMethod } from '../../../types/sales.ts'

interface Props {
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
  dueDateError: string | null
  paymentReferenceNumber: string
  paymentConfirmed: boolean
  bankName: string
  accountNumber: string
  accountHolder: string
  qrisImageUrl: string | null
  needsBuyerInfo: boolean
  buyerName: string
  buyerPhone: string
  collateralNote: string
  onUpdateSettlementMode: (value: SettlementMode) => void
  onUpdatePaymentMethod: (value: PaymentMethod | null) => void
  onUpdatePaymentAmount: (value: number) => void
  onUpdateDueDate: (value: string) => void
  onUpdateReferenceNumber: (value: string) => void
  onUpdatePaymentConfirmed: (value: boolean) => void
  onUpdateBuyerName: (value: string) => void
  onUpdateBuyerPhone: (value: string) => void
  onUpdateCollateralNote: (value: string) => void
  onExact: () => void
  onReset: () => void
}

const props = defineProps<Props>()
const emit = defineEmits<{ select: [action: 'process' | 'hold' | 'close'] }>()

const isBusy = computed(() => props.processing)

const processLabel = computed(() => {
  if (props.processing) return 'Memproses...'
  if (props.isDraft) return 'Posting'
  if (props.isPosted) return 'Selesai'
  return 'Bayar & Selesai'
})

const buyerLabel = computed(() => {
  const name = props.buyerName.trim()

  if (name) return name

  return props.needsBuyerInfo ? 'Pembeli Tempo' : 'Pelanggan Umum'
})

const buyerTypeLabel = computed(() => {
  return props.needsBuyerInfo ? 'Pembeli Tempo' : 'Umum'
})

function selectAction(action: 'process' | 'hold' | 'close'): void {
  if (isBusy.value) return
  emit('select', action)
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col overflow-hidden bg-white dark:bg-slate-900">
    <!-- CONTENT -->
    <main class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div class="grid grid-cols-1 gap-2 p-2 sm:gap-3 sm:p-3 lg:grid-cols-[260px_minmax(0,1fr)]">
        <!-- LEFT: SUMMARY -->
        <aside class="flex min-w-0 flex-col gap-2">
          <section class="rounded-lg border border-slate-200 bg-slate-50 p-2.5 sm:p-3 dark:border-slate-800 dark:bg-slate-950">
            <PosTotalPanel
              :total="props.payableTotal"
              :paid="props.appliedAmount"
              :change="props.changeAmount"
              :remaining="props.remainingAmount"
              :settlement-label="props.settlementLabel"
            />
          </section>

          <!-- CUSTOMER -->
          <section class="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950">
            <div class="mb-1.5 flex items-center gap-2">
              <span
                class="flex size-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                <PosIcon name="user" :size="13" />
              </span>
              <div class="min-w-0 flex-1">
                <p class="text-[9px] font-bold uppercase tracking-wider text-slate-400">Pelanggan</p>
                <p class="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {{ buyerLabel }}
                </p>
              </div>
              <span
                class="shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold"
                :class="
                  props.needsBuyerInfo
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                "
              >
                {{ buyerTypeLabel }}
              </span>
            </div>

            <PosCreditBuyer
              v-if="props.needsBuyerInfo"
              :buyer-name="props.buyerName"
              :buyer-phone="props.buyerPhone"
              :collateral-note="props.collateralNote"
              :disabled="props.processing || props.isPosted"
              @update:buyer-name="props.onUpdateBuyerName"
              @update:buyer-phone="props.onUpdateBuyerPhone"
              @update:collateral-note="props.onUpdateCollateralNote"
            />
          </section>
        </aside>

        <!-- RIGHT: PAYMENT -->
        <section class="min-w-0 rounded-lg border border-slate-200 bg-white p-2.5 sm:p-3 dark:border-slate-800 dark:bg-slate-950">
          <PosPayment
            :mode="props.settlementMode"
            :payment-method="props.paymentMethod"
            :payment-amount="props.paymentAmount"
            :total="props.payableTotal"
            :due-date="props.dueDate"
            :due-date-error="props.dueDateError"
            :reference-number="props.paymentReferenceNumber"
            :payment-confirmed="props.paymentConfirmed"
            :disabled="props.processing || props.isPosted"
            :bank-name="props.bankName"
            :account-number="props.accountNumber"
            :account-holder="props.accountHolder"
            :qris-image-url="props.qrisImageUrl"
            @update:mode="props.onUpdateSettlementMode"
            @update:payment-method="props.onUpdatePaymentMethod"
            @update:payment-amount="props.onUpdatePaymentAmount"
            @update:due-date="props.onUpdateDueDate"
            @update:reference-number="props.onUpdateReferenceNumber"
            @update:payment-confirmed="props.onUpdatePaymentConfirmed"
            @exact="props.onExact"
            @reset="props.onReset"
          />
        </section>
      </div>
    </main>

    <!-- FOOTER: Compact -->
    <footer
      class="z-10 flex shrink-0 items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-2 py-2 sm:px-3 dark:border-slate-800 dark:bg-slate-950"
    >
      <BaseButton
        type="button"
        variant="secondary"
        size="sm"
        class="shrink-0 border-amber-300! text-amber-700! hover:bg-amber-50! dark:border-amber-800! dark:bg-slate-900! dark:text-amber-400! dark:hover:bg-amber-950!"
        :disabled="isBusy"
        @click="selectAction('hold')"
      >
        <PosIcon name="pause-circle" :size="12" />
        Tahan
      </BaseButton>

      <div class="flex min-w-0 items-center justify-end gap-1.5">
        <BaseButton
          type="button"
          variant="ghost"
          size="sm"
          :disabled="isBusy"
          @click="selectAction('close')"
        >
          Batal
        </BaseButton>

        <BaseButton
          type="button"
          variant="primary"
          size="sm"
          :loading="props.processing"
          :disabled="!props.canCheckout || props.isPosted"
          class="bg-emerald-600! hover:bg-emerald-700! active:scale-[0.98] sm:px-4!"
          @click="selectAction('process')"
        >
          <PosIcon v-if="!props.processing" name="check" :size="13" />
          <span>{{ processLabel }}</span>
          <kbd class="hidden rounded bg-emerald-700/50 px-1 py-0.5 text-[8px] sm:inline-block">F12</kbd>
        </BaseButton>
      </div>
    </footer>
  </div>
</template>
