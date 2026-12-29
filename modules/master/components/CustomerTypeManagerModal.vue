<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import customerService, { type CustomerType } from '../services/customerService'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import { useToast } from '@/shared/composables/useToast'
import { createEnvelopeError, getApiErrorMessage } from '@/core/api/errors'

const emit = defineEmits<{ close: [] }>()
const toast = useToast()
const items = ref<CustomerType[]>([])
const newName = ref('')
const loading = ref(false)
const saving = ref(false)
let loadSequence = 0

async function load() {
  const requestId = ++loadSequence
  loading.value = true
  try {
    const response = await customerService.getTypes(true)
    if (response.data.error || !response.data.data) throw createEnvelopeError(response.data.message || 'Gagal memuat jenis customer.')
    if (requestId !== loadSequence) return
    items.value = response.data.data
  } catch (error: unknown) {
    if (requestId === loadSequence) toast.error(getApiErrorMessage(error, 'Gagal memuat jenis customer.'))
  } finally {
    if (requestId === loadSequence) loading.value = false
  }
}

async function createType() {
  const name = newName.value.trim()
  if (!name || saving.value) return
  saving.value = true
  try {
    const response = await customerService.createType({ name })
    if (response.data.error || !response.data.data) throw createEnvelopeError(response.data.message || 'Gagal menambahkan jenis customer.')
    newName.value = ''
    toast.success('Jenis customer berhasil ditambahkan.')
    await load()
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error, 'Gagal menambahkan jenis customer.'))
  } finally {
    saving.value = false
  }
}

async function saveType(item: CustomerType) {
  if (item.is_system || saving.value) return
  saving.value = true
  try {
    const response = await customerService.updateType(item.id, { name: item.name })
    if (response.data.error) throw createEnvelopeError(response.data.message || 'Gagal memperbarui jenis customer.')
    toast.success('Jenis customer berhasil diperbarui.')
    await load()
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error, 'Gagal memperbarui jenis customer.'))
  } finally {
    saving.value = false
  }
}

async function toggleType(item: CustomerType) {
  if (item.is_system || saving.value) return
  saving.value = true
  try {
    const response = await customerService.updateType(item.id, { is_active: item.is_active ? 0 : 1 })
    if (response.data.error) throw createEnvelopeError(response.data.message || 'Gagal mengubah status jenis customer.')
    toast.success('Status jenis customer diperbarui.')
    await load()
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error, 'Gagal mengubah status jenis customer.'))
  } finally {
    saving.value = false
  }
}

onMounted(load)
onUnmounted(() => {
  loadSequence += 1
})
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col sm:flex-row gap-2">
      <div class="flex-1">
        <BaseInput v-model="newName" label="Jenis customer baru" placeholder="Contoh: Agen, Mitra, Institusi" maxlength="100" />
      </div>
      <div class="sm:pt-6">
        <BaseButton variant="primary" :disabled="saving || !newName.trim()" @click="createType">Tambah</BaseButton>
      </div>
    </div>

    <div v-if="loading" class="py-6 text-center text-sm text-slate-500">Memuat jenis customer...</div>
    <div v-else class="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
      <table class="w-full text-sm">
        <thead class="bg-slate-50 dark:bg-slate-800">
          <tr>
            <th class="px-3 py-2 text-left">Kode</th>
            <th class="px-3 py-2 text-left">Nama jenis</th>
            <th class="px-3 py-2 text-left">Sumber</th>
            <th class="px-3 py-2 text-left">Status</th>
            <th class="px-3 py-2 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id" class="border-t border-slate-100 dark:border-slate-700">
            <td class="px-3 py-2 font-mono">{{ item.code }}</td>
            <td class="px-3 py-2">
              <BaseInput
                v-model="item.name"
                :disabled="Boolean(item.is_system) || saving"
                maxlength="100"
                aria-label="Nama jenis customer"
              />
            </td>
            <td class="px-3 py-2">{{ item.is_system ? 'Bawaan' : 'Organisasi' }}</td>
            <td class="px-3 py-2">{{ item.is_active ? 'Aktif' : 'Nonaktif' }}</td>
            <td class="px-3 py-2">
              <div class="flex justify-end gap-2">
                <BaseButton v-if="!item.is_system" size="sm" variant="secondary" :disabled="saving" @click="saveType(item)">
                  Simpan
                </BaseButton>
                <BaseButton v-if="!item.is_system" size="sm" variant="ghost" :disabled="saving" @click="toggleType(item)">
                  {{ item.is_active ? 'Nonaktifkan' : 'Aktifkan' }}
                </BaseButton>
              </div>
            </td>
          </tr>
          <tr v-if="items.length === 0"><td colspan="5" class="px-3 py-6 text-center text-slate-500">Belum ada jenis customer.</td></tr>
        </tbody>
      </table>
    </div>
    <div class="flex justify-end">
      <BaseButton variant="secondary" @click="emit('close')">Tutup</BaseButton>
    </div>
  </div>
</template>
