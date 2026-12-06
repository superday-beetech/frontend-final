<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string
    subtitle?: string
    noPadding?: boolean
    variant?: 'default' | 'flat' | 'bordered'
  }>(),
  {
    noPadding: false,
    variant: 'default',
  }
)
</script>

<template>
  <div
    class="rounded-2xl border bg-white shadow-xs transition-colors duration-300 dark:bg-slate-900"
    :class="variant === 'flat' ? 'border-transparent shadow-none' : 'border-slate-200 dark:border-slate-800'"
  >
    <!-- Header -->
    <div
      v-if="title || subtitle || $slots.header || $slots.actions"
      class="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800"
    >
      <div class="min-w-0">
        <h3 v-if="title" class="text-sm font-semibold text-slate-800 dark:text-slate-100">
          {{ title }}
        </h3>
        <p v-if="subtitle" class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {{ subtitle }}
        </p>
        <slot name="header" />
      </div>
      <div v-if="$slots.actions" class="flex shrink-0 items-center gap-2">
        <slot name="actions" />
      </div>
    </div>

    <!-- Body -->
    <div :class="noPadding ? '' : 'p-5'">
      <slot />
    </div>

    <!-- Footer -->
    <div v-if="$slots.footer" class="border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
      <slot name="footer" />
    </div>
  </div>
</template>
