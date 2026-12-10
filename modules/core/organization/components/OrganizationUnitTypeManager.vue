<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Pencil, Plus, Ban, X, CheckCircle2 } from 'lucide-vue-next'

import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import { useConfirm } from '@/shared/composables/useConfirm'
import type { OrganizationUnitType } from '../types/organization.types'
import { organizationUnitTypesApi } from '../api/organization-unit-type.api'

const { confirm } = useConfirm()

const props = defineProps<{
  modelValue: boolean
  organizationId: number
  types: OrganizationUnitType[]
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  changed: []
}>()

const editingId = ref<number | null>(null)
const code = ref('')
const name = ref('')
const description = ref('')
const sortOrder = ref('100')
const saving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const customTypes = computed(() => props.types.filter((item) => !item.is_system))

function reset(): void {
  editingId.value = null
  code.value = ''
  name.value = ''
  description.value = ''
  sortOrder.value = '100'
  errorMessage.value = ''
}

function close(): void {
  if (saving.value) return
  emit('update:modelValue', false)
}

function edit(item: OrganizationUnitType): void {
  editingId.value = item.id
  code.value = item.code
  name.value = item.name
  description.value = item.description ?? ''
  sortOrder.value = String(item.sort_order)
  errorMessage.value = ''
}

function getError(error: unknown): string {
  const err = error as { response?: { data?: { message?: string } }; message?: string }
  return err.response?.data?.message || err.message || 'Terjadi kesalahan.'
}

async function save(): Promise<void> {
  if (!props.organizationId) return
  if (!code.value.trim() || !name.value.trim()) {
    errorMessage.value = 'Kode dan nama jenis unit wajib diisi.'
    return
  }

  saving.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const payload = {
      code: code.value.trim().toLowerCase(),
      name: name.value.trim(),
      description: description.value.trim() || null,
      sort_order: Number(sortOrder.value),
    }

    if (editingId.value === null) {
      await organizationUnitTypesApi.create(props.organizationId, payload)
      successMessage.value = 'Jenis unit berhasil ditambahkan.'
    } else {
      await organizationUnitTypesApi.update(props.organizationId, editingId.value, payload)
      successMessage.value = 'Jenis unit berhasil diperbarui.'
    }

    reset()
    emit('changed')
  } catch (error) {
    errorMessage.value = getError(error)
  } finally {
    saving.value = false
  }
}

async function activate(item: OrganizationUnitType): Promise<void> {
  if (!props.organizationId || item.is_system) return

  saving.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await organizationUnitTypesApi.activate(props.organizationId, item.id)
    successMessage.value = 'Jenis unit berhasil diaktifkan kembali.'
    emit('changed')
  } catch (error) {
    errorMessage.value = getError(error)
  } finally {
    saving.value = false
  }
}
async function deactivate(item: OrganizationUnitType): Promise<void> {
  if (!props.organizationId || item.is_system) return
  const approved = await confirm({
    title: 'Nonaktifkan Jenis Unit',
    message: `Yakin ingin menonaktifkan jenis unit "${item.name}"?`,
    confirmText: 'Ya, Nonaktifkan',
    cancelText: 'Batal',
    variant: 'danger',
  })

  if (!approved) return

  saving.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await organizationUnitTypesApi.deactivate(props.organizationId, item.id)
    successMessage.value = 'Jenis unit berhasil dinonaktifkan.'
    if (editingId.value === item.id) reset()
    emit('changed')
  } catch (error) {
    errorMessage.value = getError(error)
  } finally {
    saving.value = false
  }
}

watch(() => props.modelValue, (opened) => {
  if (opened) {
    reset()
    successMessage.value = ''
  }
})
</script>

<template>
  <Teleport to="body">
    <div v-if="modelValue" class="fixed inset-0 z-110 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm" @click.self="close">
      <section class="my-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900" role="dialog" aria-modal="true" aria-labelledby="unit-type-manager-title">
        <header class="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 id="unit-type-manager-title" class="text-lg font-semibold text-slate-800 dark:text-white">Kelola Jenis Unit</h2>
            <p class="mt-1 text-xs text-slate-500">Jenis bawaan sistem tidak dapat diubah. Anda dapat menambahkan jenis khusus organisasi.</p>
          </div>
          <button type="button" class="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800" :disabled="saving" aria-label="Tutup" @click="close"><X class="h-5 w-5" /></button>
        </header>

        <div class="grid gap-5 p-5 md:grid-cols-[1fr_1.2fr]">
          <form class="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700" @submit.prevent="save">
            <h3 class="font-semibold text-slate-800 dark:text-white">{{ editingId === null ? 'Tambah jenis khusus' : 'Edit jenis khusus' }}</h3>
            <div v-if="errorMessage" class="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{{ errorMessage }}</div>
            <div v-if="successMessage" class="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{{ successMessage }}</div>
            <BaseInput v-model="code" label="Kode" placeholder="unit_produksi" maxlength="50" required />
            <p class="-mt-2 text-xs text-slate-500">Gunakan huruf kecil, angka, dan underscore.</p>
            <BaseInput v-model="name" label="Nama" placeholder="Unit Produksi" maxlength="100" required />
            <BaseInput v-model="description" label="Deskripsi" placeholder="Keterangan jenis unit" maxlength="255" />
            <BaseInput v-model="sortOrder" label="Urutan" type="number" />
            <div class="flex flex-wrap gap-2 pt-2">
              <BaseButton type="submit" :loading="saving"><Plus v-if="editingId === null" class="h-4 w-4" />Simpan</BaseButton>
              <BaseButton v-if="editingId !== null" type="button" variant="secondary" :disabled="saving" @click="reset">Batal edit</BaseButton>
            </div>
          </form>

          <div class="space-y-3">
            <h3 class="font-semibold text-slate-800 dark:text-white">Jenis khusus organisasi</h3>
            <div v-if="customTypes.length === 0" class="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">Belum ada jenis khusus.</div>
            <div v-else class="max-h-[55vh] space-y-2 overflow-y-auto">
              <article v-for="item in customTypes" :key="item.id" class="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <div class="min-w-0">
                  <p class="font-medium text-slate-800 dark:text-white">{{ item.name }}</p>
                  <p class="text-xs text-slate-500">{{ item.code }} · {{ item.description || 'Tanpa deskripsi' }} · {{ item.status }}</p>
                </div>
                <div class="flex shrink-0 gap-1">
                  <BaseButton size="sm" variant="ghost" title="Edit" @click="edit(item)"><Pencil class="h-4 w-4" /></BaseButton>
                  <BaseButton v-if="item.status === 'active'" size="sm" variant="danger" title="Nonaktifkan" :disabled="saving" @click="deactivate(item)"><Ban class="h-4 w-4" /></BaseButton>
                  <BaseButton v-else size="sm" variant="ghost" title="Aktifkan kembali" :disabled="saving" @click="activate(item)"><CheckCircle2 class="h-4 w-4" /></BaseButton>
                </div>
              </article>
            </div>
            <p class="text-xs text-slate-500">Jenis yang sedang dipakai oleh unit organisasi tidak dapat dinonaktifkan.</p>
          </div>
        </div>

        <footer class="flex justify-end border-t border-slate-100 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
          <BaseButton type="button" variant="secondary" @click="close">Tutup</BaseButton>
        </footer>
      </section>
    </div>
  </Teleport>
</template>
