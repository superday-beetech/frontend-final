<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'

interface Crumb { label: string; to?: string }
withDefaults(defineProps<{
  title: string
  subtitle?: string
  eyebrow?: string
  breadcrumbs?: Crumb[]
}>(), { eyebrow: 'Sales', breadcrumbs: () => [] })
</script>

<template>
  <header class="flex flex-col gap-4 border-b border-slate-200/80 pb-5 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
    <div class="min-w-0">
      <nav v-if="breadcrumbs.length" aria-label="Breadcrumb" class="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
        <template v-for="(crumb, index) in breadcrumbs" :key="`${crumb.label}-${index}`">
          <ChevronRight v-if="index > 0" class="h-3.5 w-3.5" />
          <RouterLink v-if="crumb.to" :to="crumb.to" class="transition hover:text-primary-600">{{ crumb.label }}</RouterLink>
          <span v-else class="font-medium text-slate-600 dark:text-slate-300">{{ crumb.label }}</span>
        </template>
      </nav>
      <p v-else class="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-primary-600">{{ eyebrow }}</p>
      <h1 class="text-xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-2xl">{{ title }}</h1>
      <p v-if="subtitle" class="mt-1.5 max-w-3xl text-sm leading-6 text-slate-500 dark:text-slate-400">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="flex shrink-0 flex-wrap items-center gap-2">
      <slot name="actions" />
    </div>
  </header>
</template>
