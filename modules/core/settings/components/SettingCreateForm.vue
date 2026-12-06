<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Plus, X } from 'lucide-vue-next'
import type { OrganizationSettingInputType, OrganizationSettingScope } from '../types/organization-settings.types'
import { validateSettingName } from '../utils/setting-name'
import SettingValueInput from './SettingValueInput.vue'

interface FormModel {
  name: string
  label: string
  value: string
  type: string
  input_type: OrganizationSettingInputType
}

const form = defineModel<FormModel>('form', { required: true })

const props = defineProps<{
  creating: boolean
  scope: OrganizationSettingScope
  activeType: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'submit'): void
}>()

const canSubmit = computed(() => form.value.name.trim().length > 0 && !props.creating)
const nameError = computed(() => (form.value.name ? (validateSettingName(form.value.name) ?? '') : ''))

const inputTypeOptions: { value: OrganizationSettingInputType; label: string }[] = [
  { value: 'input', label: 'Text Input' },
  { value: 'textarea', label: 'Textarea' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'radio', label: 'Radio' },
  { value: 'timezones', label: 'Timezones' },
  { value: 'file', label: 'File' },
]

/* Escape key + body scroll lock */
const open = ref(true)
watch(open, (v) => {
  document.body.style.overflow = v ? 'hidden' : ''
})

function close(): void {
  if (props.creating) return
  open.value = false
  setTimeout(() => emit('close'), 200) // tunggu animasi selesai
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') close()
}

watch(open, () => {}, { immediate: true })
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div v-if="open" class="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm" @click="close" />
    </Transition>

    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-x-full"
      enter-to-class="translate-x-0"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="translate-x-0"
      leave-to-class="translate-x-full"
      @after-leave="emit('close')"
    >
      <aside
        v-if="open"
        class="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-setting-title"
        tabindex="-1"
        @keydown="onKeydown"
      >
        <header class="flex items-center justify-between border-b border-slate-100 p-5">
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
              <Plus class="h-5 w-5" />
            </div>
            <div>
              <h2 id="create-setting-title" class="text-sm font-bold text-slate-800">Buat Pengaturan Baru</h2>
              <p class="mt-0.5 text-xs text-slate-500">Scope: {{ scope === 'unit' ? 'Unit' : 'Organization' }}</p>
            </div>
          </div>
          <button
            type="button"
            :disabled="creating"
            class="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
            aria-label="Tutup"
            @click="close"
          >
            <X class="h-5 w-5" />
          </button>
        </header>

        <form class="flex-1 space-y-4 overflow-y-auto p-5" @submit.prevent="canSubmit && emit('submit')">
          <div>
            <label class="mb-1.5 block text-xs font-semibold text-slate-600">Nama Setting (key)</label>
            <input
              v-model="form.name"
              type="text"
              placeholder="mis. app.timezone"
              :disabled="creating"
              class="w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
            />
            <p v-if="nameError && form.name" class="mt-1 text-xs text-rose-600">{{ nameError }}</p>
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-semibold text-slate-600">Label</label>
            <input
              v-model="form.label"
              type="text"
              placeholder="Label yang tampil ke pengguna"
              :disabled="creating"
              class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="mb-1.5 block text-xs font-semibold text-slate-600">Kategori</label>
              <input
                v-model="form.type"
                type="text"
                :placeholder="activeType || 'general'"
                :disabled="creating"
                class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
              />
            </div>
            <div>
              <label class="mb-1.5 block text-xs font-semibold text-slate-600">Input Type</label>
              <select
                v-model="form.input_type"
                :disabled="creating"
                class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
              >
                <option v-for="opt in inputTypeOptions" :key="opt.value" :value="opt.value">
                  {{ opt.label }}
                </option>
              </select>
            </div>
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-semibold text-slate-600">Nilai Awal</label>
            <div v-if="form.input_type === 'file'" class="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4">
              <p class="text-sm font-medium text-slate-700">File diunggah setelah setting dibuat.</p>
              <p class="mt-1 text-xs text-slate-500">Simpan dulu, lalu unggah lewat tabel.</p>
            </div>
            <SettingValueInput
              v-else
              :type="form.input_type"
              :model-value="form.value"
              :options="[]"
              :disabled="creating"
              @update:model-value="(v) => (form.value = v)"
            />
            <p v-if="['dropdown', 'radio', 'timezones'].includes(form.input_type)" class="mt-1.5 text-xs text-amber-600">
              Jenis input ini butuh konfigurasi options dari backend.
            </p>
          </div>
        </form>

        <footer class="flex items-center justify-end gap-2 border-t border-slate-100 p-5">
          <button
            type="button"
            :disabled="creating"
            class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            @click="close"
          >
            Batal
          </button>
          <button
            type="submit"
            :disabled="!canSubmit"
            class="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
            @click.prevent="emit('submit')"
          >
            <Plus class="h-3.5 w-3.5" />
            {{ creating ? 'Menyimpan...' : 'Buat Pengaturan' }}
          </button>
        </footer>
      </aside>
    </Transition>
  </Teleport>
</template>
