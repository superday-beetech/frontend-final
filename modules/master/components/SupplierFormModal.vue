<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import supplierService, { type Supplier, type SupplierPayload } from '../services/supplierService'
import masterCodeService from '../services/masterCodeService'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'

const toast = useToast()
const props = defineProps<{ supplier?: Supplier | null }>()
const emit = defineEmits<{ select: [value: Supplier]; close: [] }>()
const isEdit = computed(() => Boolean(props.supplier?.id))
const loading = ref(false)
const codeAuto = ref(true)
let codePreviewSequence = 0

const form = reactive<SupplierPayload>({
  code: '',
  name: '',
  phone: null,
  email: null,
  address: null,
  is_active: 1,
})
const statusOptions = [
  { label: 'Aktif', value: 1 },
  { label: 'Nonaktif', value: 0 },
]

function fillForm(supplier?: Supplier | null) {
  form.code = supplier?.code ?? ''
  form.name = supplier?.name ?? ''
  form.phone = supplier?.phone ?? null
  form.email = supplier?.email ?? null
  form.address = supplier?.address ?? null
  form.is_active = Number(supplier?.is_active ?? 1)
}

watch(
  () => props.supplier,
  async (supplier) => {
    const requestId = ++codePreviewSequence
    fillForm(supplier)
    codeAuto.value = !supplier?.id

    if (!supplier?.id) {
      try {
        const generatedCode = await masterCodeService.preview('supplier')
        if (requestId === codePreviewSequence && codeAuto.value && !form.code.trim()) form.code = generatedCode
      } catch (error: unknown) {
        if (requestId === codePreviewSequence) toast.error(getApiErrorMessage(error, 'Gagal mengambil kode supplier otomatis.'))
      }
    }
  },
  { immediate: true }
)

function markCodeManual() {
  codeAuto.value = false
}

async function submitForm() {
  if (loading.value) return
  if (!form.code.trim() || !form.name.trim()) {
    toast.warning('Kode dan nama supplier wajib diisi.')
    return
  }

  loading.value = true
  try {
    const payload: SupplierPayload = {
      code: form.code.trim().toUpperCase(),
      code_auto: codeAuto.value,
      name: form.name.trim(),
      phone: form.phone?.trim() || null,
      email: form.email?.trim() || null,
      address: form.address?.trim() || null,
      is_active: Number(form.is_active),
    }
    const response = isEdit.value ? await supplierService.update(props.supplier!.id, payload) : await supplierService.create(payload)
    const result = response.data

    if (result.error || !result.data) {
      throw new Error(Array.isArray(result.message) ? result.message.join(', ') : result.message || 'Gagal menyimpan supplier.')
    }

    toast.success(isEdit.value ? 'Supplier berhasil diperbarui.' : 'Supplier berhasil ditambahkan.')
    emit('select', result.data)
    emit('close')
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error, 'Terjadi kesalahan saat menyimpan supplier.'))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <form class="space-y-5" @submit.prevent="submitForm">
    <div class="grid grid-cols-1 gap-4 md:grid-cols-12">
      <div class="md:col-span-4">
        <BaseInput
          v-model="form.code"
          label="Kode Supplier"
          placeholder="Kode otomatis / isi manual"
          maxlength="30"
          required
          :disabled="loading"
          @input="markCodeManual"
        />
      </div>
      <div class="md:col-span-8">
        <BaseInput v-model="form.name" label="Nama Supplier" placeholder="Nama supplier" maxlength="150" required :disabled="loading" />
      </div>
      <div class="md:col-span-6">
        <BaseInput v-model="form.phone" label="Nomor Telepon" placeholder="Nomor telepon" maxlength="30" :disabled="loading" />
      </div>
      <div class="md:col-span-6">
        <BaseInput v-model="form.email" type="email" label="Email" placeholder="Alamat email" maxlength="150" :disabled="loading" />
      </div>
      <div class="md:col-span-12">
        <BaseTextarea v-model="form.address" label="Alamat" placeholder="Alamat supplier" :rows="3" :disabled="loading" />
      </div>
      <div class="md:col-span-6">
        <BaseSelect v-model.number="form.is_active" :options="statusOptions" label="Status" :disabled="loading" :searchable="false" />
      </div>
    </div>
    <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
      <BaseButton variant="secondary" :disabled="loading" @click="emit('close')">Batal</BaseButton>
      <BaseButton type="submit" :loading="loading">{{ isEdit ? 'Simpan Perubahan' : 'Simpan Supplier' }}</BaseButton>
    </div>
  </form>
</template>
