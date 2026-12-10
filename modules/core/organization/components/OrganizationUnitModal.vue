<script setup lang="ts">
import { computed } from 'vue'
import { X } from 'lucide-vue-next'

import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'

import type { OrganizationUnit, OrganizationUnitType } from '../types/organization.types'

interface UnitForm {
  parent_id: number | null
  code: string
  name: string
  unit_type: string
  status: 'active' | 'inactive'
}

const props = defineProps<{
  modelValue: boolean
  editingId: number | null
  form: UnitForm
  units: OrganizationUnit[]
  unitTypes: OrganizationUnitType[]
  saving?: boolean
  errorMessage?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'update:form': [value: UnitForm]
  save: []
}>()

const isEditing = computed(() => props.editingId !== null)

const parentOptions = computed(() => [
  { label: 'Tidak memiliki parent', value: 0 },
  ...props.units
    .filter((unit) => unit.status === 'active' && Number(unit.id) !== Number(props.editingId))
    .map((unit) => ({
      label: `${unit.code} - ${unit.name}`,
      value: Number(unit.id),
    })),
])

const typeOptions = computed(() => {
  const options = props.unitTypes
    .filter((item) => item.status === 'active')
    .map((item) => ({ label: item.name, value: item.code }))

  if (props.form.unit_type && !options.some((item) => item.value === props.form.unit_type)) {
    options.push({
      label: `${props.form.unit_type} (jenis lama/nonaktif)`,
      value: props.form.unit_type,
    })
  }

  return options
})

function updateForm(partial: Partial<UnitForm>): void {
  emit('update:form', {
    ...props.form,
    ...partial,
  })
}

function normalizeStatus(value: string | number | null): 'active' | 'inactive' {
  return String(value) === 'inactive' ? 'inactive' : 'active'
}

function close(): void {
  if (props.saving) return

  emit('update:modelValue', false)
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="modelValue"
      class="fixed inset-0 z-100 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
      @click.self="close"
    >
      <section
        class="my-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        role="dialog"
        aria-modal="true"
        aria-labelledby="organization-unit-modal-title"
      >
        <!-- Header -->
        <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 id="organization-unit-modal-title" class="text-lg font-semibold text-slate-800 dark:text-white">
              {{ isEditing ? 'Edit Unit' : 'Tambah Unit' }}
            </h2>

            <p class="mt-1 text-xs text-slate-500">
              {{ isEditing ? `Mengubah unit #${editingId}` : 'Tambahkan unit ke struktur organisasi aktif.' }}
            </p>
          </div>

          <button
            type="button"
            class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
            :disabled="saving"
            aria-label="Tutup modal"
            @click="close"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <!-- Body -->
        <form @submit.prevent="emit('save')">
          <div class="max-h-[70vh] space-y-5 overflow-y-auto p-5">
            <div
              v-if="errorMessage"
              class="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
            >
              {{ errorMessage }}
            </div>

            <div class="grid gap-4 md:grid-cols-2">
              <BaseInput
                :model-value="form.code"
                label="Kode Unit"
                placeholder="HQ"
                maxlength="50"
                required
                @update:model-value="updateForm({ code: String($event) })"
              />

              <BaseInput
                :model-value="form.name"
                label="Nama Unit"
                placeholder="Head Office"
                maxlength="150"
                required
                @update:model-value="updateForm({ name: String($event) })"
              />

              <BaseSelect
                :model-value="form.parent_id ?? 0"
                label="Parent Unit"
                :options="parentOptions"
                placeholder="Pilih parent unit"
                @update:model-value="
                  updateForm({
                    parent_id: Number($event) > 0 ? Number($event) : null,
                  })
                "
              />

              <BaseSelect
                :model-value="form.unit_type"
                label="Jenis Unit"
                :options="typeOptions"
                placeholder="Pilih jenis unit"
                required
                @update:model-value="updateForm({ unit_type: String($event) })"
              />

              <BaseSelect
                :model-value="form.status"
                label="Status"
                :options="[
                  { label: 'Active', value: 'active' },
                  { label: 'Inactive', value: 'inactive' },
                ]"
                required
                @update:model-value="updateForm({ status: normalizeStatus($event) })"
              />
            </div>
          </div>

          <!-- Footer -->
          <div
            class="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:justify-end"
          >
            <BaseButton type="button" variant="secondary" :disabled="saving" @click="close">Batal</BaseButton>

            <BaseButton type="submit" :loading="saving">
              {{ isEditing ? 'Simpan Perubahan' : 'Tambah Unit' }}
            </BaseButton>
          </div>
        </form>
      </section>
    </div>
  </Teleport>
</template>
