<script setup lang="ts">
import { ref, watch } from 'vue'
import { useToast } from '@/shared/composables/useToast'
import { getApiErrorMessage } from '@/core/api/errors'
import doctorService, { type Doctor, type DoctorPayload } from '../services/doctorService'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'

const props = defineProps<{ doctor?: Doctor | null }>()
const emit = defineEmits<{ select: [value: Doctor]; close: [] }>()
const toast = useToast()
const saving = ref(false)
const formErrors = ref<Record<string, string>>({})
const form = ref<DoctorPayload>({
  name: '',
  sip_number: '',
  specialization: '',
  phone: '',
  address: '',
  notes: '',
})

watch(() => props.doctor, (doctor) => {
  form.value = {
    name: doctor?.name ?? '',
    sip_number: doctor?.sip_number ?? '',
    specialization: doctor?.specialization ?? '',
    phone: doctor?.phone ?? '',
    address: doctor?.address ?? '',
    notes: doctor?.notes ?? '',
  }
  formErrors.value = {}
}, { immediate: true })

function validate(): boolean {
  formErrors.value = {}
  if (form.value.name.trim().length < 2) formErrors.value.name = 'Nama dokter minimal 2 karakter.'
  if (form.value.name.trim().length > 100) formErrors.value.name = 'Nama dokter maksimal 100 karakter.'
  if (form.value.sip_number.length > 100) formErrors.value.sip_number = 'Nomor SIP maksimal 100 karakter.'
  if (form.value.specialization.length > 100) formErrors.value.specialization = 'Spesialisasi maksimal 100 karakter.'
  if (form.value.phone.length > 30) formErrors.value.phone = 'Nomor kontak maksimal 30 karakter.'
  if (form.value.address.length > 500) formErrors.value.address = 'Alamat maksimal 500 karakter.'
  if (form.value.notes.length > 1000) formErrors.value.notes = 'Catatan maksimal 1.000 karakter.'
  return Object.keys(formErrors.value).length === 0
}

async function save(): Promise<void> {
  if (saving.value || !validate()) return
  saving.value = true
  const payload: DoctorPayload = {
    name: form.value.name.trim(),
    sip_number: form.value.sip_number.trim(),
    specialization: form.value.specialization.trim(),
    phone: form.value.phone.trim(),
    address: form.value.address.trim(),
    notes: form.value.notes.trim(),
  }
  try {
    const response = props.doctor
      ? await doctorService.update(props.doctor.id, payload)
      : await doctorService.create(payload)
    const result = response.data
    if (result.error || !result.data) {
      throw new Error(typeof result.message === 'string' ? result.message : 'Gagal menyimpan dokter.')
    }
    toast.success(props.doctor ? 'Data dokter berhasil diperbarui.' : 'Dokter berhasil ditambahkan.')
    emit('select', result.data)
    emit('close')
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form id="doctorForm" class="space-y-4" @submit.prevent="save">
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <BaseInput id="doctor-name" v-model="form.name" label="Nama dokter" placeholder="Nama lengkap" maxlength="100" required :disabled="saving" :error="formErrors.name" />
      <BaseInput id="doctor-sip" v-model="form.sip_number" label="Nomor SIP" placeholder="Nomor izin praktik" maxlength="100" :disabled="saving" :error="formErrors.sip_number" />
      <BaseInput id="doctor-specialization" v-model="form.specialization" label="Spesialisasi" placeholder="Contoh: Dokter umum" maxlength="100" :disabled="saving" :error="formErrors.specialization" />
      <BaseInput id="doctor-phone" v-model="form.phone" label="Nomor kontak" placeholder="Nomor telepon" maxlength="30" :disabled="saving" :error="formErrors.phone" />
      <div class="sm:col-span-2">
        <BaseTextarea id="doctor-address" v-model="form.address" label="Alamat praktik" placeholder="Alamat praktik dokter" :rows="3" :disabled="saving" :error="formErrors.address" />
      </div>
      <div class="sm:col-span-2">
        <BaseTextarea id="doctor-notes" v-model="form.notes" label="Catatan" placeholder="Catatan tambahan (opsional)" :rows="3" :disabled="saving" :error="formErrors.notes" />
      </div>
    </div>
  </form>
  <div class="flex justify-end gap-2 pt-5">
    <BaseButton variant="secondary" :disabled="saving" @click="emit('close')">Batal</BaseButton>
    <BaseButton type="submit" form="doctorForm" variant="primary" :loading="saving">
      {{ saving ? 'Menyimpan...' : 'Simpan dokter' }}
    </BaseButton>
  </div>
</template>
