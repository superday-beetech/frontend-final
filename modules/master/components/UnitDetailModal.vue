<script setup lang="ts">
import type { Unit } from '../services/unitService'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'

defineProps<{ unit: Unit }>()
const emit = defineEmits<{ select: [value: Unit]; close: [] }>()
</script>

<template>
  <div v-if="unit" class="space-y-5">
    <div class="border-b border-slate-200 pb-4 dark:border-slate-700">
      <h2 class="text-lg font-semibold text-slate-900 dark:text-white">{{ unit.name }}</h2>
      <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">{{ unit.abbreviation || '-' }}</p>
    </div>
    <dl class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
      <div>
        <dt class="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Nama Satuan</dt>
        <dd class="mt-1 text-sm text-slate-800 dark:text-slate-100">{{ unit.name || '-' }}</dd>
      </div>
      <div>
        <dt class="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Singkatan</dt>
        <dd class="mt-1 text-sm text-slate-800 dark:text-slate-100">{{ unit.abbreviation || '-' }}</dd>
      </div>
      <div>
        <dt class="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">ID</dt>
        <dd class="mt-1 text-sm text-slate-800 dark:text-slate-100">{{ unit.id }}</dd>
      </div>
      <div>
        <dt class="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Dibuat</dt>
        <dd class="mt-1 text-sm text-slate-800 dark:text-slate-100">{{ unit.created_at || '-' }}</dd>
      </div>
      <div>
        <dt class="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Terakhir Diperbarui</dt>
        <dd class="mt-1 text-sm text-slate-800 dark:text-slate-100">{{ unit.updated_at || '-' }}</dd>
      </div>
    </dl>
    <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
      <BaseButton variant="secondary" @click="emit('close')">Tutup</BaseButton>
      <BaseButton @click="emit('select', unit)">Ubah Satuan</BaseButton>
    </div>
  </div>
</template>
