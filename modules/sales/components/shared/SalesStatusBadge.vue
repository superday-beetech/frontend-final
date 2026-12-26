<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ status: string; label?: string; size?: 'sm' | 'md' }>()
const styles: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
  pending: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20',
  approved: 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-500/20',
  partially_fulfilled: 'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/20',
  fulfilled: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20',
  paid: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20',
  partial: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20',
  unpaid: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/20',
  rejected: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/20',
  cancelled: 'bg-slate-100 text-slate-500 ring-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700',
  in_transit: 'bg-cyan-50 text-cyan-700 ring-cyan-200 dark:bg-cyan-500/10 dark:text-cyan-300 dark:ring-cyan-500/20',
  delivered: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20',
  posted: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20',
}
const labels: Record<string, string> = {
  draft: 'Draft', pending: 'Menunggu', approved: 'Disetujui',
  partially_fulfilled: 'Dipenuhi sebagian', fulfilled: 'Terpenuhi',
  paid: 'Lunas', partial: 'Dibayar sebagian', unpaid: 'Belum dibayar',
  rejected: 'Ditolak', cancelled: 'Dibatalkan', in_transit: 'Dalam perjalanan',
  delivered: 'Diterima', posted: 'Posted',
}
const classes = computed(() => styles[props.status] ?? 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700')
const text = computed(() => props.label ?? labels[props.status] ?? props.status)
</script>

<template>
  <span class="inline-flex w-fit items-center rounded-full font-medium ring-1 ring-inset" :class="[classes, size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs']">
    <span class="mr-1.5 h-1.5 w-1.5 rounded-full bg-current opacity-70" />
    {{ text }}
  </span>
</template>
