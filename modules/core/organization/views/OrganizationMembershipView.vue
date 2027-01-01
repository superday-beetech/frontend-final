<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { Plus, Pencil, Ban, RefreshCw, Users } from '@lucide/vue'

import PageHeader from '@/shared/components/ui/primitives/PageHeader.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseCheckbox from '@/shared/components/ui/form/BaseCheckbox.vue'
import BasePagination from '@/shared/components/ui/data/BasePagination.vue'

import { useAuthStore } from '@/modules/auth/stores/auth.store'
import { useOrganizationStore } from '@/modules/auth/stores/organization.store'
import { useConfirm } from '@/shared/composables/useConfirm'
import { organizationUnitsApi } from '../api/organization-unit.api'
import { organizationMembershipsApi } from '../api/organization-membership.api'

import type { OrganizationUnit, OrganizationMembership, OrganizationUser, OrganizationMembershipPayload } from '../types/organization.types'
import OrganizationMembershipModal from '../components/OrganizationMembershipModal.vue'

const authStore = useAuthStore()
const organizationStore = useOrganizationStore()
const { confirm } = useConfirm()

const canManageMemberships = computed(() => (
  authStore.isSuperadmin
  || String(organizationStore.activeMembership?.role ?? '').toLowerCase() === 'owner'
))
const canCreateMembership = computed(() => canManageMemberships.value || authStore.hasPermission('core.organization-memberships.create'))
const canUpdateMembership = computed(() => canManageMemberships.value || authStore.hasPermission('core.organization-memberships.update'))
const canDeleteMembership = computed(() => canManageMemberships.value || authStore.hasPermission('core.organization-memberships.delete'))

const organizationId = computed(() => Number(organizationStore.activeOrganization?.id ?? 0))

const items = ref<OrganizationMembership[]>([])
const users = ref<OrganizationUser[]>([])
const units = ref<OrganizationUnit[]>([])

const loading = ref(false)
const saving = ref(false)
const deactivatingId = ref<number | null>(null)

const showForm = ref(false)
const editingId = ref<number | null>(null)

const search = ref('')
const statusFilter = ref('')
const page = ref(1)
const perPage = 10
const total = ref(0)
const lastPage = ref(1)

const errorMessage = ref('')
const successMessage = ref('')

const form = reactive({
  user_id: 0,
  membership_role: 'member',
  status: 'active' as 'active' | 'inactive',
  is_default: false,
  unit_ids: [] as number[],
  default_unit_id: null as number | null,
})

const isEditing = computed(() => editingId.value !== null)

const userOptions = computed(() => [
  { label: 'Pilih user', value: 0 },
  ...users.value.map((user) => ({
    label: `${user.username} (#${user.id})`,
    value: user.id,
  })),
])

const statusOptions = [
  { label: 'Semua status', value: '' },
  { label: 'Active', value: 'active' },
  { label: 'Inactive', value: 'inactive' },
]

const defaultUnitOptions = computed(() => [
  { label: 'Tidak ada unit default', value: 0 },
  ...units.value
    .filter((unit) => form.unit_ids.includes(Number(unit.id)))
    .map((unit) => ({
      label: `${unit.code} - ${unit.name}`,
      value: Number(unit.id),
    })),
])

const defaultUnitSelection = computed<number>({
  get: () => form.default_unit_id ?? 0,
  set: (value) => {
    form.default_unit_id = value > 0 ? value : null
  },
})

let searchTimer: ReturnType<typeof setTimeout> | undefined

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

  if (Array.isArray(message)) return message.join(', ')
  if (message) return message

  const errors = err.response?.data?.errors

  if (errors) {
    return Object.values(errors).flat().join(', ')
  }

  return err.message || 'Terjadi kesalahan.'
}

async function loadUsers(): Promise<void> {
  const result = await organizationMembershipsApi.indexUsers({
    page: 1,
    per_page: 100,
  })

  users.value = result.items ?? []
}

async function loadUnits(): Promise<void> {
  if (!organizationId.value) {
    units.value = []
    return
  }

  units.value = await organizationUnitsApi.index(organizationId.value)
}

async function loadMemberships(): Promise<void> {
  if (!organizationId.value) {
    items.value = []
    total.value = 0
    lastPage.value = 1
    return
  }

  loading.value = true
  errorMessage.value = ''

  try {
    const result = await organizationMembershipsApi.index({
      organization_id: organizationId.value,
      page: page.value,
      per_page: perPage,
      q: search.value.trim() || undefined,
      status: statusFilter.value || undefined,
    })

    items.value = result.items ?? []
    total.value = result.pagination?.total ?? 0
    lastPage.value = Math.max(1, result.pagination?.last_page ?? 1)

    if (page.value > lastPage.value) {
      page.value = lastPage.value
      await loadMemberships()
    }
  } catch (error) {
    errorMessage.value = getError(error)
  } finally {
    loading.value = false
  }
}

function clearForm(): void {
  editingId.value = null
  form.user_id = 0
  form.membership_role = 'member'
  form.status = 'active'
  form.is_default = false
  form.unit_ids = []
  form.default_unit_id = null
}

function closeForm(): void {
  if (saving.value) return

  showForm.value = false
  clearForm()
}

function resetForm(): void {
  editingId.value = null
  form.user_id = 0
  form.membership_role = 'member'
  form.status = 'active'
  form.is_default = false
  form.unit_ids = []
  form.default_unit_id = null
  showForm.value = false
}

function openCreate(): void {
  resetForm()
  errorMessage.value = ''
  successMessage.value = ''
  showForm.value = true
}

function openEdit(item: OrganizationMembership): void {
  resetForm()

  editingId.value = item.id
  form.user_id = item.user_id
  form.membership_role = item.membership_role
  form.status = item.status
  form.is_default = Boolean(Number(item.is_default))

  const assignedUnitIds = Array.isArray(item.unit_ids) ? item.unit_ids : (item.units ?? []).map((unit) => unit.id)

  form.unit_ids = [...new Set(assignedUnitIds.map(Number).filter((id) => id > 0))]
  const defaultUnitId = Number(item.unit_id ?? item.default_unit_id ?? 0)
  form.default_unit_id = defaultUnitId > 0 && form.unit_ids.includes(defaultUnitId) ? defaultUnitId : null

  errorMessage.value = ''
  successMessage.value = ''
  showForm.value = true
}

function updateModalForm(value: typeof form): void {
  Object.assign(form, value)
}

function toggleUnit(unitId: number, checked: boolean): void {
  if (checked) {
    if (!form.unit_ids.includes(unitId)) {
      form.unit_ids.push(unitId)
    }

    return
  }

  form.unit_ids = form.unit_ids.filter((id) => id !== unitId)

  if (form.default_unit_id === unitId) {
    form.default_unit_id = null
  }
}

async function save(): Promise<void> {
  if (!organizationId.value) {
    errorMessage.value = 'Pilih organisasi aktif terlebih dahulu.'
    return
  }

  if (!isEditing.value && !form.user_id) {
    errorMessage.value = 'User wajib dipilih.'
    return
  }

  if (!form.membership_role.trim()) {
    errorMessage.value = 'Role membership wajib diisi.'
    return
  }

  if (form.default_unit_id !== null && !form.unit_ids.includes(form.default_unit_id)) {
    errorMessage.value = 'Unit default harus termasuk unit yang ditugaskan.'
    return
  }

  const payload: OrganizationMembershipPayload = {
    organization_id: organizationId.value,
    user_id: form.user_id || undefined,
    membership_role: form.membership_role.trim(),
    status: form.status,
    is_default: form.is_default,
    unit_ids: [...form.unit_ids],
    default_unit_id: form.default_unit_id,
  }

  saving.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    if (editingId.value !== null) {
      await organizationMembershipsApi.update(editingId.value, payload)
      successMessage.value = 'Membership berhasil diperbarui.'
    } else {
      await organizationMembershipsApi.create(payload)
      successMessage.value = 'Membership berhasil dibuat.'
    }

    showForm.value = false
    clearForm()

    await loadMemberships()
  } catch (error) {
    errorMessage.value = getError(error)
  } finally {
    saving.value = false
  }
}

async function deactivate(item: OrganizationMembership): Promise<void> {
  if (!organizationId.value || deactivatingId.value !== null) return

  const approved = await confirm({
    title: 'Nonaktifkan Membership',
    message: `Yakin ingin menonaktifkan membership ${item.username ?? `User #${item.user_id}`}?`,
    confirmText: 'Ya, Nonaktifkan',
    cancelText: 'Batal',
    variant: 'danger',
  })

  if (!approved) return

  errorMessage.value = ''
  successMessage.value = ''
  deactivatingId.value = item.id

  try {
    await organizationMembershipsApi.deactivate(organizationId.value, item.id)

    successMessage.value = 'Membership berhasil dinonaktifkan.'
    await loadMemberships()
  } catch (error) {
    errorMessage.value = getError(error)
  } finally {
    deactivatingId.value = null
  }
}

function changePage(nextPage: number): void {
  if (nextPage < 1 || nextPage > lastPage.value || nextPage === page.value || loading.value) {
    return
  }

  page.value = nextPage
  void loadMemberships()
}

watch([organizationId, statusFilter], () => {
  page.value = 1
  void loadUnits()
  void loadMemberships()

  if (showForm.value) {
    closeForm()
  }
})

watch(search, () => {
  if (searchTimer) clearTimeout(searchTimer)

  searchTimer = setTimeout(() => {
    page.value = 1
    void loadMemberships()
  }, 350)
})

onMounted(async () => {
  try {
    if (!organizationStore.initialized) {
      await organizationStore.initialize()
    }

    await Promise.all([loadUsers(), loadUnits(), loadMemberships()])
  } catch (error) {
    errorMessage.value = getError(error)
  }
})

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Organization Memberships"
      subtitle="Kelola pengguna, role, dan penugasan unit organisasi."
      :breadcrumbs="[{ label: 'Core' }, { label: 'Organization', to: '/core/organizations' }, { label: 'Memberships' }]"
    >
      <template #actions>
        <BaseButton variant="secondary" :loading="loading" @click="loadMemberships">
          <RefreshCw class="h-4 w-4" />
          Refresh
        </BaseButton>

        <BaseButton v-if="canCreateMembership" :disabled="!organizationId" @click="openCreate">
          <Plus class="h-4 w-4" />
          Tambah Anggota
        </BaseButton>
      </template>
    </PageHeader>

    <div v-if="!organizationId" class="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
      Pilih organisasi aktif terlebih dahulu.
    </div>

    <div v-if="errorMessage" class="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
      {{ errorMessage }}
    </div>

    <div v-if="successMessage" class="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
      {{ successMessage }}
    </div>

    <!-- Membership Form -->
    <section v-if="showForm && (canCreateMembership || canUpdateMembership)" class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="mb-4 flex items-center justify-between gap-3">
        <h2 class="font-semibold text-slate-800 dark:text-white">
          {{ editingId ? 'Edit Membership' : 'Tambah Anggota' }}
        </h2>

        <BaseButton size="sm" variant="ghost" @click="resetForm">Tutup</BaseButton>
      </div>
      <OrganizationMembershipModal
        v-model="showForm"
        :editing-id="editingId"
        :form="form"
        :users="users"
        :units="units"
        :saving="saving"
        :error-message="errorMessage"
        @update:form="updateModalForm"
        @save="save"
        @toggle-unit="toggleUnit"
      />
      <form class="grid gap-4 md:grid-cols-2" @submit.prevent="save">
        <BaseSelect v-if="!editingId" v-model="form.user_id" label="User" :options="userOptions" placeholder="Pilih user" required />

        <BaseInput v-model="form.membership_role" label="Membership Role" placeholder="member" maxlength="50" required />

        <BaseSelect
          v-model="form.status"
          label="Status"
          :options="[
            { label: 'Active', value: 'active' },
            { label: 'Inactive', value: 'inactive' },
          ]"
          required
        />

        <div class="flex items-center">
          <BaseCheckbox v-model="form.is_default" label="Jadikan organisasi default user" />
        </div>

        <!-- Unit Assignment -->
        <div class="md:col-span-2">
          <div class="mb-2 text-sm font-medium text-slate-700 dark:text-slate-200">Penugasan Unit</div>

          <div v-if="units.length === 0" class="rounded-lg bg-slate-50 p-3 text-sm text-slate-500 dark:bg-slate-800">
            Belum ada unit aktif. Buat unit terlebih dahulu.
          </div>

          <div v-else class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <div v-for="unit in units" :key="unit.id" class="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
              <BaseCheckbox
                :model-value="form.unit_ids.includes(unit.id)"
                :label="unit.name"
                :description="`${unit.code} · ${unit.unit_type}`"
                @update:model-value="toggleUnit(unit.id, Boolean($event))"
              />
            </div>
          </div>
        </div>

        <BaseSelect v-model="defaultUnitSelection" label="Unit Default" :options="defaultUnitOptions" placeholder="Pilih unit default" />

        <div class="flex items-end justify-end gap-2">
          <BaseButton type="button" variant="secondary" :disabled="saving" @click="resetForm">Batal</BaseButton>

          <BaseButton type="submit" :loading="saving">Simpan</BaseButton>
        </div>
      </form>
    </section>

    <!-- Membership List -->
    <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="grid gap-3 border-b border-slate-100 p-4 dark:border-slate-800 md:grid-cols-[1fr_200px]">
        <BaseInput v-model="search" placeholder="Cari username, role, atau user ID..." />

        <BaseSelect v-model="statusFilter" :options="statusOptions" placeholder="Semua status" />
      </div>

      <div
        class="flex items-center gap-2 border-b border-slate-100 p-4 text-sm font-semibold text-slate-700 dark:border-slate-800 dark:text-slate-200"
      >
        <Users class="h-4 w-4" />
        Anggota Organisasi

        <span class="rounded-full bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-800">
          {{ total }}
        </span>
      </div>

      <div v-if="loading" class="p-8 text-center text-sm text-slate-500">Memuat membership...</div>

      <div v-else-if="items.length === 0" class="p-8 text-center text-sm text-slate-500">Belum ada anggota organisasi.</div>

      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th class="px-4 py-3">User</th>
              <th class="px-4 py-3">Role</th>
              <th class="px-4 py-3">Unit</th>
              <th class="px-4 py-3">Default</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="item in items" :key="item.id">
              <td class="px-4 py-3">
                <div class="font-medium text-slate-800 dark:text-white">
                  {{ item.username ?? `User #${item.user_id}` }}
                </div>

                <div class="text-xs text-slate-400">ID {{ item.user_id }}</div>
              </td>

              <td class="px-4 py-3 text-slate-600 dark:text-slate-300">
                {{ item.membership_role }}
              </td>

              <td class="px-4 py-3">
                <div v-if="item.units?.length" class="flex flex-wrap gap-1">
                  <span
                    v-for="unit in item.units"
                    :key="unit.id"
                    class="rounded bg-slate-100 px-2 py-1 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {{ unit.name }}
                  </span>
                </div>

                <span v-else class="text-slate-400">Belum ditugaskan</span>
              </td>

              <td class="px-4 py-3">
                <span v-if="Boolean(Number(item.is_default))" class="text-xs font-medium text-emerald-700">Default</span>

                <span v-else class="text-xs text-slate-400">—</span>
              </td>

              <td class="px-4 py-3">
                <span
                  class="rounded-full px-2 py-1 text-xs"
                  :class="item.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'"
                >
                  {{ item.status }}
                </span>
              </td>

              <td class="px-4 py-3">
                <div class="flex justify-end gap-1">
                  <BaseButton v-if="canUpdateMembership" size="sm" variant="ghost" title="Edit" @click="openEdit(item)">
                    <Pencil class="h-4 w-4" />
                  </BaseButton>

                  <BaseButton v-if="canDeleteMembership && item.status === 'active'" size="sm" variant="danger" title="Nonaktifkan" @click="deactivate(item)">
                    <Ban class="h-4 w-4" />
                  </BaseButton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div class="flex flex-col gap-3 border-t border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <span class="text-xs text-slate-500">Halaman {{ page }} dari {{ lastPage }} · {{ total }} data</span>

        <BasePagination
          :current-page="page"
          :total-pages="lastPage"
          :loading="loading"
          :show-edges="true"
          :show-prev-next-text="false"
          @update:page="changePage"
        />
      </div>
    </section>
  </div>
</template>
