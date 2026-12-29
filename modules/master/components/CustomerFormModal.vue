<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import customerService, { type Customer, type CustomerPayload, type CustomerType } from '../services/customerService'
import masterCodeService from '../services/masterCodeService'
import { useToast } from '@/shared/composables/useToast'

// ── IMPORT KOMPONEN UI KUSTOM KAMU ──
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import { createEnvelopeError, getApiErrorMessage } from '@/core/api/errors'
const toast = useToast()

const props = defineProps<{
  customer?: Customer | null
}>()

const emit = defineEmits<{
  select: [value: Customer]
  close: []
}>()

const isEdit = computed(() => Boolean(props.customer?.id))
const loading = reactive({ value: false })
const codeAuto = ref(true)
let codePreviewSequence = 0
let customerTypesSequence = 0

function markCodeManual() {
  codeAuto.value = false
}

const form = reactive<CustomerPayload>({
  code: '',
  name: '',
  customer_type: null,
  customer_type_id: null,
  phone: null,
  email: null,
  address: null,
  is_active: 1,
})

// State untuk error validasi (jika kamu ingin menampilkan error per field)
const formErrors = reactive<Record<string, string>>({})
const customerTypes = ref<CustomerType[]>([])
const customerTypeOptions = computed(() => customerTypes.value.map((item) => ({ label: item.name, value: item.id })))

// Opsi untuk BaseSelect status
const statusOptions = [
  { label: 'Aktif', value: 1 },
  { label: 'Nonaktif', value: 0 },
]

function fillForm(customer?: Customer | null) {
  form.code = customer?.code ?? ''
  form.name = customer?.name ?? ''
  form.customer_type = customer?.customer_type ?? null
  form.customer_type_id = customer?.customer_type_id ?? null
  form.phone = customer?.phone ?? null
  form.email = customer?.email ?? null
  form.address = customer?.address ?? null
  form.is_active = Number(customer?.is_active ?? 1)

  // Reset error
  Object.keys(formErrors).forEach((key) => delete formErrors[key])
}

onMounted(async () => {
  const requestId = ++customerTypesSequence
  try {
    const response = await customerService.getTypes()
    if (requestId !== customerTypesSequence) return
    if (response.data.error || !response.data.data) throw createEnvelopeError(response.data.message || 'Gagal memuat jenis customer.')
    customerTypes.value = response.data.data
  } catch (error: unknown) {
    if (requestId === customerTypesSequence) {
      toast.error(getApiErrorMessage(error, 'Gagal memuat jenis customer.'))
    }
  }
})

onBeforeUnmount(() => {
  customerTypesSequence++
  codePreviewSequence++
})

watch(
  () => props.customer,
  async (customer) => {
    const requestId = ++codePreviewSequence
    fillForm(customer)
    codeAuto.value = !customer?.id

    if (!customer?.id) {
      try {
        const generatedCode = await masterCodeService.preview('customer')
        if (requestId === codePreviewSequence && codeAuto.value && !form.code.trim()) form.code = generatedCode
      } catch (error: unknown) {
        if (requestId === codePreviewSequence) toast.error(getApiErrorMessage(error, 'Gagal mengambil kode customer otomatis.'))
      }
    }
  },
  { immediate: true }
)

async function submitForm() {
  if (loading.value) return

  // Validasi sederhana
  Object.keys(formErrors).forEach((key) => delete formErrors[key])

  if (!(form.code ?? '').trim()) {
    formErrors.code = 'Kode customer wajib diisi.'
  }
  if (!form.name.trim()) {
    formErrors.name = 'Nama customer wajib diisi.'
  }
  if (!form.customer_type_id) {
    formErrors.customer_type_id = 'Jenis customer wajib dipilih.'
  }

  if (Object.keys(formErrors).length > 0) {
    toast.warning('Mohon periksa kembali form input.')
    return
  }

  loading.value = true

  try {
    const payload: CustomerPayload = {
      code: (form.code ?? '').trim().toUpperCase(),
      code_auto: codeAuto.value,
      name: form.name.trim(),
      customer_type_id: form.customer_type_id,
      phone: form.phone?.trim() || null,
      email: form.email?.trim() || null,
      address: form.address?.trim() || null,
      is_active: Number(form.is_active),
    }

    const response = isEdit.value ? await customerService.update(props.customer!.id, payload) : await customerService.create(payload)

    const result = response.data

    if (result.error || !result.data) {
      throw new Error(Array.isArray(result.message) ? result.message.join(', ') : result.message || 'Gagal menyimpan customer.')
    }

    toast.success(isEdit.value ? 'Customer berhasil diperbarui.' : 'Customer berhasil ditambahkan.')

    emit('select', result.data)
    emit('close')
  } catch (e: unknown) {
    toast.error(getApiErrorMessage(e, 'Terjadi kesalahan saat menyimpan customer.'))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <!--
    Tambahkan id agar tombol submit di luar form bisa memicunya.
    Gunakan class space-y-4 untuk jarak antar field otomatis.
  -->
  <form id="customerForm" @submit.prevent="submitForm" class="space-y-4">
    <div class="grid grid-cols-1 md:grid-cols-12 gap-4">
      <!-- Kode Customer -->
      <div class="md:col-span-4">
        <BaseInput
          v-model="form.code"
          @input="markCodeManual"
          label="Kode Customer"
          placeholder="Kode otomatis / isi manual"
          maxlength="50"
          required
          :disabled="loading.value"
          :error="formErrors.code"
        />
      </div>

      <!-- Nama Customer -->
      <div class="md:col-span-8">
        <BaseInput
          v-model="form.name"
          label="Nama Customer"
          placeholder="Nama customer"
          maxlength="150"
          required
          :disabled="loading.value"
          :error="formErrors.name"
        />
      </div>

      <!-- Jenis Customer -->
      <div class="md:col-span-6">
        <BaseSelect
          v-model.number="form.customer_type_id"
          :options="customerTypeOptions"
          label="Jenis Customer"
          placeholder="Pilih jenis customer"
          :disabled="loading.value"
        />
      </div>

      <!-- Nomor Telepon -->
      <div class="md:col-span-6">
        <BaseInput v-model="form.phone" label="Nomor Telepon" placeholder="Nomor telepon" maxlength="30" :disabled="loading.value" />
      </div>

      <!-- Email -->
      <div class="md:col-span-12">
        <BaseInput v-model="form.email" type="email" label="Email" placeholder="Alamat email" maxlength="150" :disabled="loading.value" />
      </div>

      <!-- Alamat -->
      <div class="md:col-span-12">
        <BaseTextarea v-model="form.address" label="Alamat" placeholder="Alamat customer" :rows="3" :disabled="loading.value" />
      </div>

      <!-- Status -->
      <div class="md:col-span-6">
        <BaseSelect v-model.number="form.is_active" :options="statusOptions" label="Status" :disabled="loading.value" />
      </div>
    </div>
  </form>

  <!-- Footer Actions -->
  <div class="flex justify-end gap-2 mt-6">
    <BaseButton variant="secondary" :disabled="loading.value" @click="emit('close')">Batal</BaseButton>

    <BaseButton type="submit" form="customerForm" variant="primary" :loading="loading.value">
      {{ loading.value ? 'Menyimpan...' : 'Simpan' }}
    </BaseButton>
  </div>
</template>
