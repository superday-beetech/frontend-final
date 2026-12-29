<script setup lang="ts">
import type { Customer } from '../services/customerService'
import BaseBadge from '@/shared/components/ui/feedback/BaseBadge.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'

defineProps<{ customer: Customer }>()
const emit = defineEmits<{ select: [value: Customer]; close: [] }>()

function formatDate(value?: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-700">
      <div class="min-w-0">
        <h2 class="text-lg font-semibold text-slate-900 dark:text-white">{{ customer.name }}</h2>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">{{ customer.code }}</p>
      </div>
      <BaseBadge :variant="Number(customer.is_active) === 1 ? 'success' : 'neutral'">
        {{ Number(customer.is_active) === 1 ? 'Aktif' : 'Nonaktif' }}
      </BaseBadge>
    </div>
    <dl class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
      <div>
        <dt class="text-xs font-medium uppercase tracking-wide text-slate-500">Kode</dt>
        <dd class="mt-1 text-sm text-slate-800 dark:text-slate-100">{{ customer.code }}</dd>
      </div>
      <div>
        <dt class="text-xs font-medium uppercase tracking-wide text-slate-500">Nama</dt>
        <dd class="mt-1 text-sm text-slate-800 dark:text-slate-100">{{ customer.name }}</dd>
      </div>
      <div>
        <dt class="text-xs font-medium uppercase tracking-wide text-slate-500">Jenis</dt>
        <dd class="mt-1 text-sm text-slate-800 dark:text-slate-100">{{ customer.customer_type || '-' }}</dd>
      </div>
      <div>
        <dt class="text-xs font-medium uppercase tracking-wide text-slate-500">Telepon</dt>
        <dd class="mt-1 text-sm text-slate-800 dark:text-slate-100">{{ customer.phone || '-' }}</dd>
      </div>
      <div>
        <dt class="text-xs font-medium uppercase tracking-wide text-slate-500">Email</dt>
        <dd class="mt-1 wrap-break-word text-sm text-slate-800 dark:text-slate-100">{{ customer.email || '-' }}</dd>
      </div>
      <div class="sm:col-span-2">
        <dt class="text-xs font-medium uppercase tracking-wide text-slate-500">Alamat</dt>
        <dd class="mt-1 whitespace-pre-line text-sm text-slate-800 dark:text-slate-100">{{ customer.address || '-' }}</dd>
      </div>
      <div>
        <dt class="text-xs font-medium uppercase tracking-wide text-slate-500">Dibuat</dt>
        <dd class="mt-1 text-sm text-slate-800 dark:text-slate-100">{{ formatDate(customer.created_at) }}</dd>
      </div>
      <div>
        <dt class="text-xs font-medium uppercase tracking-wide text-slate-500">Diperbarui</dt>
        <dd class="mt-1 text-sm text-slate-800 dark:text-slate-100">{{ formatDate(customer.updated_at) }}</dd>
      </div>
    </dl>
    <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
      <BaseButton variant="secondary" @click="emit('close')">Tutup</BaseButton>
      <BaseButton @click="emit('select', customer)">Ubah Customer</BaseButton>
    </div>
  </div>
</template>
