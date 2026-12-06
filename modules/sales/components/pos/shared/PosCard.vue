<script setup lang="ts">
defineProps<{
  title?: string
  subtitle?: string
  noPadding?: boolean
}>()
</script>

<template>
  <div class="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs transition-colors duration-300">
    <!-- Header -->
    <div
      v-if="title || $slots.header || $slots.actions"
      class="flex items-center justify-between gap-3 border-b border-slate-100 px-3 py-2 dark:border-slate-800"
    >
      <div>
        <h3 v-if="title" class="text-xs font-semibold text-slate-800 dark:text-slate-100">{{ title }}</h3>
        <p v-if="subtitle" class="text-[10px] text-slate-500 mt-0.5 dark:text-slate-400">{{ subtitle }}</p>
        <slot name="header" />
      </div>
      <div v-if="$slots.actions" class="flex items-center gap-1.5">
        <slot name="actions" />
      </div>
    </div>

    <!-- Body -->
    <div :class="noPadding ? '' : 'p-3'">
      <slot />
    </div>
  </div>
</template>
