<script setup lang="ts">
import { ref } from 'vue'
import { Printer } from '@lucide/vue'
import { useToast } from '@/shared/composables/useToast'
import { printTransportService } from '@/modules/templates/services/printTransportService'
import type { PrintDocumentData, PrintRenderer } from '@/modules/templates/types/print'
import type { PrintPurpose } from '@/modules/templates/services/printerConfigurationService'

const props = withDefaults(defineProps<{
  document: PrintDocumentData
  renderer: PrintRenderer
  purpose?: PrintPurpose
  label?: string
}>(), {
  purpose: 'document',
  label: 'Cetak dokumen',
})
const toast = useToast()
const printing = ref(false)

async function print(): Promise<void> {
  if (printing.value) return
  printing.value = true
  try {
    const output = props.renderer(props.document)
    await printTransportService.print(props.purpose, output)
    toast.success('Dokumen dikirim ke printer.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Dokumen gagal dicetak.')
  } finally {
    printing.value = false
  }
}
</script>

<template>
  <button type="button" :disabled="printing" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800" @click="print">
    <Printer class="h-4 w-4" />
    {{ printing ? 'Menyiapkan…' : label }}
  </button>
</template>
