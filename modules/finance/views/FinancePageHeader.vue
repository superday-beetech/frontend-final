<script setup lang="ts">
import { WalletCards } from '@lucide/vue'

defineProps<{ title: string; subtitle: string }>()
</script>

<template>
  <header class="relative isolate mb-5 overflow-hidden rounded-2xl border border-slate-200/80 bg-white px-5 py-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:px-6">
    <div class="pointer-events-none absolute -right-10 -top-16 -z-10 h-48 w-48 rounded-full bg-primary-500/[0.07] blur-2xl" />
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex min-w-0 items-start gap-3">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700 ring-1 ring-primary-100 dark:bg-primary-950/50 dark:text-primary-300 dark:ring-primary-900/60">
          <WalletCards class="h-5 w-5" aria-hidden="true" />
        </span>
        <div class="min-w-0">
          <p class="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-700 dark:text-primary-300">Finance workspace</p>
          <h1 class="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">{{ title }}</h1>
          <p class="mt-1 max-w-3xl text-sm leading-6 text-slate-500 dark:text-slate-400">{{ subtitle }}</p>
        </div>
      </div>
      <div v-if="$slots.actions" class="flex shrink-0 flex-wrap items-center gap-2">
        <slot name="actions" />
      </div>
    </div>
  </header>
</template>
