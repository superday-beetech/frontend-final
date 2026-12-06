<script setup lang="ts">
import { Building2, CircleHelp } from 'lucide-vue-next'

defineProps<{
  organizationId: number
  organizationName: string
  unitName: string
}>()
</script>

<template>
  <div v-if="!organizationId" class="rounded-xl border border-amber-200 bg-amber-50 p-4">
    <div class="flex items-center gap-3">
      <CircleHelp class="h-5 w-5 shrink-0 text-amber-600" />
      <div>
        <p class="text-sm font-semibold text-amber-800">Organisasi belum dipilih</p>
        <p class="mt-0.5 text-xs text-amber-700">Pilih organisasi aktif sebelum mengelola pengaturan.</p>
      </div>
    </div>
  </div>

  <div v-else class="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
      <Building2 class="h-5 w-5" />
    </div>

    <div class="min-w-0">
      <p class="text-[11px] font-medium uppercase tracking-wider text-slate-400">Organisasi Aktif</p>
      <p class="truncate text-sm font-semibold text-slate-800">{{ organizationName }}</p>
    </div>

    <div class="ml-auto border-l border-slate-200 pl-4">
      <p class="text-[11px] font-medium uppercase tracking-wider text-slate-400">Unit Aktif</p>
      <p class="text-sm font-semibold text-slate-700">{{ unitName }}</p>
    </div>
  </div>
</template>
