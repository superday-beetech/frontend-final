<script setup lang="ts">
import { ref, watch } from 'vue'
import type { OrganizationSetting, OrganizationSettingInputType } from '../types/organization-settings.types'
import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'
import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
import { Save } from 'lucide-vue-next'

const props = defineProps<{
  modelValue: boolean // 🟢 Kontrol buka/tutup
  item: OrganizationSetting | null
  saving?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'submit', payload: Partial<OrganizationSetting>): void
}>()

// State form
const form = ref({
  name: '',
  label: '',
  input_type: 'input' as OrganizationSettingInputType,
  value: '',
  options: '',
})

// Isi form saat item berubah
watch(
  () => props.item,
  (newItem) => {
    if (newItem) {
      form.value = {
        name: newItem.name,
        label: newItem.label || '',
        input_type: newItem.input_type as OrganizationSettingInputType,
        value: newItem.value || '',
        options: newItem.options || '',
      }
    }
  },
  { immediate: true }
)

function handleSubmit() {
  if (!form.value.name.trim()) return
  emit('submit', { ...form.value })
}

function closeDrawer() {
  emit('update:modelValue', false)
}
</script>

<template>
  <!-- 🟢 Gunakan BaseOffcanvas langsung -->
  <BaseOffcanvas
    :model-value="modelValue"
    @update:model-value="emit('update:modelValue', $event)"
    title="Edit Pengaturan"
    width-class="max-w-md"
  >
    <!-- Body Form -->
    <div class="space-y-5">
      <!-- Info -->
      <div class="bg-primary-50 border border-primary-100 rounded-lg p-3 text-xs text-primary-700">
        Sedang mengedit:
        <strong>{{ form.label || form.name }}</strong>
      </div>

      <!-- Name (Disabled) -->
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Key / Name</label>
        <input
          v-model="form.name"
          disabled
          class="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500 cursor-not-allowed"
        />
      </div>

      <!-- Label -->
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Label Tampilan</label>
        <input
          v-model="form.label"
          class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
        />
      </div>

      <!-- Input Type -->
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Tipe Input</label>
        <select
          v-model="form.input_type"
          class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
        >
          <option value="input">Text (Input Pendek)</option>
          <option value="textarea">Text Panjang</option>
          <option value="radio">Radio Button</option>
          <option value="checkbox">Checkbox</option>
          <option value="dropdown">Dropdown</option>
          <option value="file">Upload File / Gambar</option>
        </select>
      </div>

      <!-- Options -->
      <div v-if="['radio', 'dropdown', 'checkbox'].includes(form.input_type)">
        <label class="block text-xs font-semibold text-slate-700 mb-1">Daftar Opsi</label>
        <textarea
          v-model="form.options"
          rows="4"
          class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono"
          placeholder="true::Aktif&#10;false::Tidak Aktif"
        ></textarea>
      </div>

      <!-- Value -->
      <div v-if="form.input_type !== 'file'">
        <label class="block text-xs font-semibold text-slate-700 mb-1">Nilai Konfigurasi</label>
        <input v-model="form.value" class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
      </div>
    </div>

    <!-- Footer (Sticky di dalam BaseOffcanvas) -->
    <template #footer>
      <div class="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50">
        <BaseButton variant="secondary" @click="closeDrawer">Batal</BaseButton>
        <BaseButton :disabled="saving" @click="handleSubmit">
          <Save class="h-4 w-4 mr-1.5" />
          {{ saving ? 'Menyimpan...' : 'Simpan Perubahan' }}
        </BaseButton>
      </div>
    </template>
  </BaseOffcanvas>
</template>
