<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Plus, Pencil, Ban, RefreshCw, Building2 } from 'lucide-vue-next'

import PageHeader from '@/shared/components/ui/primitives/PageHeader.vue'
import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'
import BaseCheckbox from '@/shared/components/ui/form/BaseCheckbox.vue'

import OrganizationUnitModal from '../components/OrganizationUnitModal.vue'
import OrganizationUnitTypeManager from '../components/OrganizationUnitTypeManager.vue'

import { useOrganizationStore } from '@/modules/auth/stores/organization.store'
import { useConfirm } from '@/shared/composables/useConfirm'

import { organizationUnitsApi } from '../api/organization-unit.api'
import { organizationUnitTypesApi } from '../api/organization-unit-type.api'

import type { OrganizationUnit, OrganizationUnitPayload, OrganizationUnitType } from '../types/organization.types'

const organizationStore = useOrganizationStore()
const { confirm } = useConfirm()

// ======================================================
// ORGANIZATION
// ======================================================

const organizationId = computed(() => Number(organizationStore.activeOrganization?.id ?? 0))

// ======================================================
// STATE
// ======================================================

const units = ref<OrganizationUnit[]>([])
const unitTypes = ref<OrganizationUnitType[]>([])
const showTypeManager = ref(false)

const loading = ref(false)
const saving = ref(false)

const showInactive = ref(false)
const showForm = ref(false)

const editingId = ref<number | null>(null)

const errorMessage = ref('')
const successMessage = ref('')

// ======================================================
// FORM
// ======================================================

const form = reactive({
  parent_id: null as number | null,
  code: '',
  name: '',
  unit_type: 'department',
  status: 'active' as 'active' | 'inactive',
})

function updateModalForm(value: typeof form): void {
  Object.assign(form, value)
}

// ======================================================
// COMPUTED
// ======================================================

const visibleUnits = computed(() => units.value)

// ======================================================
// HELPERS
// ======================================================

function getUnitTypeName(code: string): string {
  return unitTypes.value.find((item) => item.code === code)?.name ?? code
}

function getParentName(parentId: number | null): string {
  if (!parentId) return 'Unit utama'

  return units.value.find((unit) => Number(unit.id) === Number(parentId))?.name ?? 'Parent tidak ditemukan'
}

function getError(error: unknown): string {
  const err = error as {
    response?: {
      data?: {
        message?: string | string[]
        errors?: Record<string, string | string[]>
      }
    }
    message?: string
  }

  const message = err.response?.data?.message

  if (Array.isArray(message)) {
    return message.join(', ')
  }

  if (message) {
    return message
  }

  const errors = err.response?.data?.errors

  if (errors) {
    return Object.values(errors).flat().join(', ')
  }

  return err.message || 'Terjadi kesalahan.'
}

// ======================================================
// LOAD
// ======================================================

async function loadUnits(): Promise<void> {
  if (!organizationId.value) {
    units.value = []
    return
  }

  loading.value = true
  errorMessage.value = ''

  try {
    const [unitResult, typeResult] = await Promise.all([
      organizationUnitsApi.index(organizationId.value, showInactive.value),
      organizationUnitTypesApi.index(organizationId.value, true),
    ])
    units.value = unitResult
    unitTypes.value = typeResult
  } catch (error) {
    errorMessage.value = getError(error)
  } finally {
    loading.value = false
  }
}

// ======================================================
// FORM ACTIONS
// ======================================================

function resetForm(): void {
  editingId.value = null

  form.parent_id = null
  form.code = ''
  form.name = ''
  form.unit_type = 'department'
  form.status = 'active'

  showForm.value = false
}

function openCreate(): void {
  resetForm()

  errorMessage.value = ''
  successMessage.value = ''

  showForm.value = true
}

function openEdit(unit: OrganizationUnit): void {
  editingId.value = Number(unit.id)

  form.parent_id = unit.parent_id ? Number(unit.parent_id) : null

  form.code = unit.code
  form.name = unit.name
  form.unit_type = unit.unit_type
  form.status = unit.status

  errorMessage.value = ''
  successMessage.value = ''

  showForm.value = true
}

// ======================================================
// SAVE
// ======================================================

async function save(): Promise<void> {
  if (!organizationId.value) {
    errorMessage.value = 'Pilih organisasi aktif terlebih dahulu.'
    return
  }

  const code = form.code.trim().toUpperCase()
  const name = form.name.trim()
  const unitType = form.unit_type.trim()

  if (!code || !name || !unitType) {
    errorMessage.value = 'Kode, nama, dan jenis unit wajib diisi.'
    return
  }

  // Cegah unit menjadi parent dirinya sendiri.
  if (editingId.value !== null && form.parent_id !== null && Number(form.parent_id) === Number(editingId.value)) {
    errorMessage.value = 'Unit tidak dapat menjadi parent dirinya sendiri.'
    return
  }

  const payload: OrganizationUnitPayload = {
    parent_id: form.parent_id,
    code,
    name,
    unit_type: unitType,
    status: form.status,
  }

  saving.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    if (editingId.value !== null) {
      await organizationUnitsApi.update(organizationId.value, editingId.value, payload)

      successMessage.value = 'Unit berhasil diperbarui.'
    } else {
      await organizationUnitsApi.create(organizationId.value, payload)

      successMessage.value = 'Unit berhasil dibuat.'
    }

    resetForm()

    await loadUnits()
  } catch (error) {
    errorMessage.value = getError(error)
  } finally {
    saving.value = false
  }
}

// ======================================================
// DEACTIVATE
// ======================================================

async function deactivate(unit: OrganizationUnit): Promise<void> {
  if (!organizationId.value) return

  const approved = await confirm({
    title: 'Nonaktifkan Unit',
    message: `Yakin ingin menonaktifkan unit "${unit.name}"?`,
    confirmText: 'Ya, Nonaktifkan',
    cancelText: 'Batal',
    variant: 'danger',
  })

  if (!approved) return

  errorMessage.value = ''
  successMessage.value = ''

  try {
    await organizationUnitsApi.deactivate(organizationId.value, unit.id)

    successMessage.value = 'Unit berhasil dinonaktifkan.'

    await loadUnits()
  } catch (error) {
    errorMessage.value = getError(error)
  }
}

// ======================================================
// WATCHERS
// ======================================================

watch([organizationId, showInactive], () => {
  void loadUnits()
})

// ======================================================
// LIFECYCLE
// ======================================================

onMounted(async () => {
  try {
    if (!organizationStore.initialized) {
      await organizationStore.initialize()
    }

    await loadUnits()
  } catch (error) {
    errorMessage.value = getError(error)
  }
})
</script>

<template>
  <div class="space-y-5">
    <!-- Page Header -->
    <PageHeader
      title="Organization Units"
      subtitle="Kelola struktur dan unit dalam organisasi aktif."
      :breadcrumbs="[{ label: 'Core' }, { label: 'Organization', to: '/core/organizations' }, { label: 'Units' }]"
    >
      <template #actions>
        <BaseButton variant="secondary" @click="showTypeManager = true">
          Kelola Jenis Unit
        </BaseButton>

        <BaseButton variant="secondary" :loading="loading" @click="loadUnits">
          <RefreshCw class="h-4 w-4" />
          Refresh
        </BaseButton>

        <BaseButton :disabled="!organizationId" @click="openCreate">
          <Plus class="h-4 w-4" />
          Tambah Unit
        </BaseButton>
      </template>
    </PageHeader>

    <!-- Organization Warning -->
    <div v-if="!organizationId" class="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
      Pilih organisasi aktif terlebih dahulu.
    </div>

    <!-- Error Message -->
    <div v-if="errorMessage && !showForm" class="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
      {{ errorMessage }}
    </div>

    <!-- Success Message -->
    <div v-if="successMessage" class="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
      {{ successMessage }}
    </div>

    <!-- Unit Modal -->
    <OrganizationUnitTypeManager
      v-model="showTypeManager"
      :organization-id="organizationId"
      :types="unitTypes"
      @changed="loadUnits"
    />

    <OrganizationUnitModal
      v-model="showForm"
      :editing-id="editingId"
      :form="form"
      :units="units"
      :unit-types="unitTypes"
      :saving="saving"
      :error-message="errorMessage"
      @update:form="updateModalForm"
      @save="save"
    />

    <!-- Unit List -->
    <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <!-- List Header -->
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
        <div class="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
          <Building2 class="h-4 w-4" />

          Daftar Unit

          <span class="rounded-full bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-800">
            {{ visibleUnits.length }}
          </span>
        </div>

        <BaseCheckbox v-model="showInactive" label="Tampilkan nonaktif" />
      </div>

      <!-- Loading -->
      <div v-if="loading" class="p-8 text-center text-sm text-slate-500">Memuat unit organisasi...</div>

      <!-- Empty -->
      <div v-else-if="visibleUnits.length === 0" class="p-8 text-center text-sm text-slate-500">Belum ada unit organisasi.</div>

      <!-- Table -->
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th class="px-4 py-3">Kode</th>
              <th class="px-4 py-3">Nama Unit</th>
              <th class="px-4 py-3">Parent</th>
              <th class="px-4 py-3">Jenis</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="unit in visibleUnits" :key="unit.id">
              <td class="px-4 py-3 font-medium text-slate-700 dark:text-slate-200">
                {{ unit.code }}
              </td>

              <td class="px-4 py-3 text-slate-800 dark:text-white">
                {{ unit.name }}
              </td>

              <td class="px-4 py-3 text-slate-500">
                {{ getParentName(unit.parent_id) }}
              </td>

              <td class="px-4 py-3 text-slate-500">
                {{ getUnitTypeName(unit.unit_type) }}
              </td>

              <td class="px-4 py-3">
                <span
                  class="rounded-full px-2 py-1 text-xs"
                  :class="unit.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'"
                >
                  {{ unit.status }}
                </span>
              </td>

              <td class="px-4 py-3">
                <div class="flex justify-end gap-1">
                  <BaseButton size="sm" variant="ghost" title="Edit" @click="openEdit(unit)">
                    <Pencil class="h-4 w-4" />
                  </BaseButton>

                  <BaseButton v-if="unit.status === 'active'" size="sm" variant="danger" title="Nonaktifkan" @click="deactivate(unit)">
                    <Ban class="h-4 w-4" />
                  </BaseButton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
