<script setup lang="ts">
import { ref } from 'vue'
import { useToast } from '@/shared/composables/useToast'
import { useAuthStore } from '@/modules/auth'
import financeService from '../services/financeService'
import ExportDropdown from '@/shared/components/ui/data/ExportDropdown.vue'
import type { FinanceDateFilter } from '../types/finance'

const props = defineProps<{ kind: 'cash' | 'cash-transfer' | 'customer' | 'supplier' | 'expense'; filters?: FinanceDateFilter }>()
const toast = useToast()
const authStore = useAuthStore()
const exporting = ref(false)

function saveBlob(blob: Blob, extension: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `laporan-${props.kind}.${extension}`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function exportReport(format: 'csv' | 'excel' | 'pdf'): Promise<void> {
  if (exporting.value || !authStore.hasPermission('finance.reports.export')) return
  const printWindow = format === 'pdf' ? window.open('', '_blank') : null
  exporting.value = true
  try {
    const filters: FinanceDateFilter = { ...(props.filters ?? {}) }
    if (!filters.selected_ids?.length) delete filters.selected_ids
    if (!filters.search?.trim()) delete filters.search
    let blob: Blob
    if (props.kind === 'cash') blob = await financeService.exportCashTransactions(format, filters)
    else if (props.kind === 'cash-transfer') blob = await financeService.exportCashTransfers(format, filters)
    else if (props.kind === 'customer') blob = await financeService.exportCustomerPayments(format, filters)
    else if (props.kind === 'supplier') blob = await financeService.exportSupplierPayments(format, filters)
    else blob = await financeService.exportExpenses(format, filters)
    if (format === 'pdf') {
      const url = URL.createObjectURL(blob)
      if (printWindow) {
        printWindow.location.href = url
        window.setTimeout(() => URL.revokeObjectURL(url), 60000)
      } else {
        saveBlob(blob, 'pdf')
        URL.revokeObjectURL(url)
      }
    } else saveBlob(blob, format === 'excel' ? 'xlsx' : 'csv')
    toast.success(`Ekspor ${format.toUpperCase()} berhasil disiapkan.`)
  } catch (error: any) {
    if (printWindow && !printWindow.closed) printWindow.close()
    toast.error(error?.response?.data?.message ?? 'Gagal mengekspor laporan keuangan.')
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <ExportDropdown
    v-if="authStore.hasPermission('finance.reports.export')"
    :disabled="exporting"
    :loading="exporting"
    @select="exportReport"
  />
</template>
