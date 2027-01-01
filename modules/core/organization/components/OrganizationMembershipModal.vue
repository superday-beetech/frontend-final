<script setup lang="ts">
import { computed, ref } from 'vue'
import { X } from '@lucide/vue'

import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseCheckbox from '@/shared/components/ui/form/BaseCheckbox.vue'

import type { OrganizationUnit, OrganizationUser } from '../types/organization.types'

interface MembershipForm {
  user_id: number
  membership_role: string
  status: 'active' | 'inactive'
  is_default: boolean
  unit_ids: number[]
  default_unit_id: number | null
}

const props = defineProps<{
  modelValue: boolean
  editingId: number | null
  form: MembershipForm
  users: OrganizationUser[]
  units: OrganizationUnit[]
  saving?: boolean
  busy?: boolean
  errorMessage?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'update:form': [value: MembershipForm]
  save: []
  toggleUnit: [unitId: number, checked: boolean]
  'search-users': [query: string]
}>()

const isEditing = computed(() => props.editingId !== null)
const userSearch = ref('')
const isBusy = computed(() => props.busy === true || props.saving === true)
const membershipStatusOptions = computed(() => props.form.status === 'inactive'
  ? [
      { label: 'Active', value: 'active' },
      { label: 'Inactive', value: 'inactive' },
    ]
  : [{ label: 'Active', value: 'active' }])

const userOptions = computed(() => [
  { label: 'Pilih user', value: 0 },
  ...props.users.map((user) => ({
    label: `${user.username} (#${user.id})`,
    value: user.id,
  })),
])

const defaultUnitOptions = computed(() => [
  { label: 'Tidak ada unit default', value: 0 },
  ...props.units
    .filter((unit) => isUnitSelected(unit.id))
    .map((unit) => ({
      label: `${unit.code} - ${unit.name}`,
      value: Number(unit.id),
    })),
])

const defaultUnitSelection = computed<number>({
  get: () => props.form.default_unit_id ?? 0,
  set: (value) => {
    updateForm({
      default_unit_id: value > 0 ? value : null,
    })
  },
})

function searchUsers(value: string | number | null): void {
  userSearch.value = String(value ?? '')
  emit('search-users', userSearch.value)
}

function updateForm(partial: Partial<MembershipForm>): void {
  emit('update:form', {
    ...props.form,
    ...partial,
  })
}
function normalizeStatus(value: string | number | null): 'active' | 'inactive' {
  return String(value) === 'inactive' ? 'inactive' : 'active'
}

function isUnitSelected(unitId: number | string): boolean {
  return props.form.unit_ids.some((id) => Number(id) === Number(unitId))
}

function toggleUnit(unitId: number | string, checked: boolean): void {
  const id = Number(unitId)

  if (!Number.isInteger(id) || id <= 0) return

  const unitIds = new Set(props.form.unit_ids.map(Number))

  if (checked) {
    unitIds.add(id)
  } else {
    unitIds.delete(id)
  }

  const normalizedUnitIds = [...unitIds]

  updateForm({
    unit_ids: normalizedUnitIds,
    default_unit_id:
      props.form.default_unit_id !== null && normalizedUnitIds.includes(Number(props.form.default_unit_id))
        ? Number(props.form.default_unit_id)
        : null,
  })
}

function close(): void {
  if (isBusy.value) return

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
        class="my-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        role="dialog"
        aria-modal="true"
        aria-labelledby="membership-modal-title"
      >
        <!-- Header -->
        <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 id="membership-modal-title" class="text-lg font-semibold text-slate-800 dark:text-white">
              {{ isEditing ? 'Edit Membership' : 'Tambah Anggota' }}
            </h2>

            <p class="mt-1 text-xs text-slate-500">
              {{ isEditing ? `Mengubah membership #${editingId}` : 'Tambahkan pengguna ke organisasi aktif.' }}
            </p>
          </div>

          <button
            type="button"
            class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
            :disabled="isBusy"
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

            <!-- User -->
            <div class="grid gap-4 md:grid-cols-2">
              <div v-if="!isEditing" class="space-y-2">
                <BaseInput
                  :model-value="userSearch"
                  label="Cari User"
                  placeholder="Cari username..."
                  :disabled="isBusy"
                  @update:model-value="searchUsers"
                />
                <BaseSelect
                :model-value="form.user_id"
                label="User"
                :options="userOptions"
                placeholder="Pilih user"
                required
                :disabled="isBusy"
                @update:model-value="updateForm({ user_id: Number($event) })"
                />
              </div>

              <div v-else class="space-y-1.5">
                <label class="block text-sm font-medium text-slate-700 dark:text-slate-300">User</label>

                <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800">
                  <div class="font-medium text-slate-800 dark:text-white">
                    {{ users.find((user) => user.id === form.user_id)?.username ?? `User #${form.user_id}` }}
                  </div>

                  <div class="text-xs text-slate-500">ID {{ form.user_id }} · Tidak dapat diganti saat edit</div>
                </div>
              </div>

              <div class="space-y-1.5">
                <label class="block text-sm font-medium text-slate-700 dark:text-slate-300">Jenis Membership</label>
                <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {{ form.membership_role || 'member' }}
                </div>
                <p class="text-xs text-slate-500">Jenis membership dikelola oleh sistem. Hak akses pengguna ditetapkan melalui menu Role &amp; Permission Organisasi.</p>
              </div>

              <BaseSelect
                :model-value="form.status"
                label="Status"
                :options="membershipStatusOptions"
                required
                :disabled="isBusy"
                @update:model-value="
                  (value) => {
                    const status = normalizeStatus(value)
                    updateForm({ status, ...(status === 'inactive' ? { is_default: false } : {}) })
                  }
                "
              />

              <div class="flex items-center">
                <BaseCheckbox
                  :model-value="form.is_default"
                  label="Jadikan organisasi default user"
                  :disabled="isBusy || form.status === 'inactive'"
                  @update:model-value="updateForm({ is_default: Boolean($event) })"
                />
              </div>
            </div>

            <!-- Unit Assignment -->
            <div>
              <div class="mb-2 flex items-center justify-between">
                <label class="text-sm font-semibold text-slate-700 dark:text-slate-200">Penugasan Unit</label>

                <span class="text-xs text-slate-500">{{ form.unit_ids.length }} unit dipilih</span>
              </div>

              <div v-if="units.length === 0" class="rounded-lg bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-800">
                Belum ada unit aktif. Buat unit terlebih dahulu.
              </div>

              <div v-else class="grid gap-2 sm:grid-cols-2">
                <div
                  v-for="unit in units"
                  :key="unit.id"
                  class="rounded-lg border p-3 transition"
                  :class="
                    isUnitSelected(unit.id)
                      ? 'border-primary-300 bg-primary-50/50 dark:border-primary-800 dark:bg-primary-950/20'
                      : 'border-slate-200 dark:border-slate-700'
                  "
                >
                  <BaseCheckbox
                    :model-value="isUnitSelected(unit.id)"
                    :label="unit.name"
                    :description="`${unit.code} · ${unit.unit_type}`"
                    :disabled="isBusy"
                    @update:model-value="toggleUnit(unit.id, Boolean($event))"
                  />
                </div>
              </div>
            </div>

            <!-- Default Unit -->
            <BaseSelect
              v-model="defaultUnitSelection"
              label="Unit Default"
              :options="defaultUnitOptions"
              :disabled="isBusy"
              placeholder="Pilih unit default"
            />

            <p class="text-xs text-slate-500">Unit default hanya dapat dipilih dari unit yang ditugaskan.</p>
          </div>

          <!-- Footer -->
          <div
            class="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:justify-end"
          >
            <BaseButton type="button" variant="secondary" :disabled="isBusy" @click="close">Batal</BaseButton>

            <BaseButton type="submit" :loading="isBusy">
              {{ isEditing ? 'Simpan Perubahan' : 'Tambah Anggota' }}
            </BaseButton>
          </div>
        </form>
      </section>
    </div>
  </Teleport>
</template>
