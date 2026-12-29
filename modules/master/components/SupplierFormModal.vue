<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import supplierService, { type Supplier, type SupplierPayload } from '../services/supplierService'
import masterCodeService from '../services/masterCodeService'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'
const toast = useToast()

const props = defineProps<{
  supplier?: Supplier | null
}>()

const emit = defineEmits<{
  select: [value: Supplier]
  close: []
}>()

const isEdit = computed(() => Boolean(props.supplier?.id))
const loading = reactive({ value: false })
const codeAuto = ref(true)
let codePreviewSequence = 0

function markCodeManual() {
  codeAuto.value = false
}

const form = reactive<SupplierPayload>({
  code: '',
  name: '',
  phone: null,
  email: null,
  address: null,
  is_active: 1,
})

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
  } catch (e: unknown) {
    toast.error(getApiErrorMessage(e, 'Terjadi kesalahan saat menyimpan Supplier.'))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <form @submit.prevent="submitForm">
    <div class="modal-body">
      <div class="grid grid-cols-12">
        <div class="col-span-12 md:col-span-4 mb-3">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Kode Supplier
            <span class="text-rose-600">*</span>
          </label>
          <input
            v-model="form.code"
            @input="markCodeManual"
            type="text"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            maxlength="30"
            placeholder="Kode otomatis / isi manual"
            required
          />
        </div>

        <div class="col-span-12 md:col-span-8 mb-3">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Nama Supplier
            <span class="text-rose-600">*</span>
          </label>
          <input
            v-model="form.name"
            type="text"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            maxlength="150"
            placeholder="Nama supplier"
            required
          />
        </div>

        <div class="col-span-12 md:col-span-6 mb-3">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Nomor Telepon</label>
          <input
            v-model="form.phone"
            type="text"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            maxlength="30"
            placeholder="Nomor telepon"
          />
        </div>

        <div class="col-span-12 md:col-span-6 mb-3">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Email</label>
          <input
            v-model="form.email"
            type="email"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            maxlength="150"
            placeholder="Alamat email"
          />
        </div>

        <div class="col-span-12 mb-3">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Alamat</label>
          <textarea
            v-model="form.address"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            rows="3"
            placeholder="Alamat supplier"
          />
        </div>

        <div class="col-span-12 md:col-span-6 mb-3">
          <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Status</label>
          <select
            v-model.number="form.is_active"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option :value="1">Aktif</option>
            <option :value="0">Nonaktif</option>
          </select>
        </div>
      </div>
    </div>

    <div class="modal-footer">
      <button
        type="button"
        class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-slate-100 text-slate-700 hover:bg-slate-200"
        :disabled="loading.value"
        @click="emit('close')"
      >
        Batal
      </button>

      <button
        type="submit"
        class="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 bg-primary-600 text-white hover:bg-primary-700"
        :disabled="loading.value"
      >
        <span
          v-if="loading.value"
          class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent spinner-border-sm me-1"
        />
        {{ loading.value ? 'Menyimpan...' : 'Simpan' }}
      </button>
    </div>
  </form>
</template>
