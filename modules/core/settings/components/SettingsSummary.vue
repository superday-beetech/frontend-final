<script setup lang="ts">
import { Building2, Settings2 } from 'lucide-vue-next'
import type { OrganizationSettingScope } from '../types/organization-settings.types'

defineProps<{
  total: number
  categories: number
  scope: OrganizationSettingScope
  scopeLabel: string
}>()
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-3">
    <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div class="flex items-center justify-between">
        <p class="text-xs font-medium text-slate-500">Total Pengaturan</p>
        <Settings2 class="h-4 w-4 text-slate-400" />
      </div>
      <p class="mt-2 text-2xl font-bold text-slate-800">{{ total }}</p>
      <p class="mt-1 text-xs text-slate-400">Seluruh konfigurasi yang tersedia</p>
    </div>

    <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div class="flex items-center justify-between">
        <p class="text-xs font-medium text-slate-500">Kategori</p>
        <Settings2 class="h-4 w-4 text-slate-400" />
      </div>
      <p class="mt-2 text-2xl font-bold text-slate-800">{{ categories }}</p>
      <p class="mt-1 text-xs text-slate-400">Kelompok pengaturan tersedia</p>
    </div>

    <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div class="flex items-center justify-between">
        <p class="text-xs font-medium text-slate-500">Scope Penyimpanan</p>
        <Building2 class="h-4 w-4 text-slate-400" />
      </div>
      <p class="mt-2 text-lg font-bold text-slate-800">
        {{ scope === 'unit' ? 'Unit' : 'Organization' }}
      </p>
      <p class="mt-1 truncate text-xs text-slate-400">{{ scopeLabel }}</p>
    </div>
  </div>
</template>
