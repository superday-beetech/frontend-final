<script setup lang="ts">
import type { Doctor } from '../services/doctorService'
import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'

defineProps<{ doctor: Doctor }>()
const emit = defineEmits<{ select: [value: Doctor]; close: [] }>()
</script>

<template>
  <div v-if="doctor" class="space-y-4">
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Nama dokter</p>
        <p class="font-semibold text-slate-900 dark:text-white">{{ doctor.name || '-' }}</p>
      </div>
      <div>
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Nomor SIP</p>
        <p class="font-semibold text-slate-900 dark:text-white">{{ doctor.sip_number || '-' }}</p>
      </div>
      <div>
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Spesialisasi</p>
        <p>{{ doctor.specialization || '-' }}</p>
      </div>
      <div>
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Nomor kontak</p>
        <p>{{ doctor.phone || '-' }}</p>
      </div>
      <div class="sm:col-span-2">
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Alamat praktik</p>
        <p class="whitespace-pre-line">{{ doctor.address || '-' }}</p>
      </div>
      <div class="sm:col-span-2">
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Catatan</p>
        <p class="whitespace-pre-line">{{ doctor.notes || '-' }}</p>
      </div>
      <div>
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Status</p>
        <p>{{ doctor.is_active === 0 || doctor.is_active === false ? 'Nonaktif' : 'Aktif' }}</p>
      </div>
      <div>
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Diperbarui</p>
        <p>{{ doctor.updated_at || '-' }}</p>
      </div>
    </div>
    <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
      <BaseButton variant="secondary" @click="emit('close')">Tutup</BaseButton>
      <BaseButton variant="primary" @click="emit('select', doctor)">Ubah</BaseButton>
    </div>
  </div>
</template>
