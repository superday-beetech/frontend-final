<script setup lang="ts">
defineProps<{
  label: string
  value: string | number
  hint?: string
  tone?: 'default' | 'primary' | 'success' | 'warning'
}>()
const tones = {
  default: 'border-slate-200 dark:border-slate-800',
  primary: 'border-primary-200 dark:border-primary-900/70',
  success: 'border-emerald-200 dark:border-emerald-900/70',
  warning: 'border-amber-200 dark:border-amber-900/70',
}
</script>

<template>
  <div class="rounded-xl border bg-white p-4 shadow-sm shadow-slate-900/[0.02] dark:bg-slate-900 sm:p-5" :class="tones[tone ?? 'default']">
    <p class="text-xs font-medium text-slate-500 dark:text-slate-400">{{ label }}</p>
    <p class="mt-2 break-words text-xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-2xl">{{ value }}</p>
    <p v-if="hint" class="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{{ hint }}</p>
  </div>
</template>
