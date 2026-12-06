<script setup lang="ts">
import PosIcon from '../shared/PosIcon.vue'

defineProps<{
  title: string
  description: string
  requirement: string
}>()

const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <div class="space-y-4">
    <div
      class="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
    >
      <div class="rounded-lg bg-white/70 p-2 dark:bg-slate-900/50">
        <PosIcon name="info" :size="22" />
      </div>

      <div>
        <h3 class="text-sm font-bold">{{ title }}</h3>
        <p class="mt-1 text-sm leading-relaxed">
          {{ description }}
        </p>
      </div>
    </div>

    <div class="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
      <p class="mb-1 text-xs font-bold text-slate-700 dark:text-slate-200">Kebutuhan integrasi</p>

      <p class="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        {{ requirement }}
      </p>
    </div>

    <div class="flex justify-end">
      <button
        type="button"
        class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
        @click="emit('close')"
      >
        Tutup
      </button>
    </div>
  </div>
</template>
