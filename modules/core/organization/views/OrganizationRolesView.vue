<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { KeyRound, Plus, RefreshCw, ShieldCheck, Users, Save } from '@lucide/vue'
import PageHeader from '@/shared/components/ui/primitives/PageHeader.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseCheckbox from '@/shared/components/ui/form/BaseCheckbox.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import { useOrganizationStore } from '@/modules/auth/stores/organization.store'
import { useToast } from '@/shared/composables/useToast'
import { organizationRolesApi, type OrganizationPermission, type OrganizationRole, type OrganizationRoleMembership } from '../api/organization-roles.api'

const auth = useAuthStore()
const organization = useOrganizationStore()
const toast = useToast()
const roles = ref<OrganizationRole[]>([])
const permissions = ref<OrganizationPermission[]>([])
const memberships = ref<OrganizationRoleMembership[]>([])
const selectedMembershipId = ref<number | null>(null)
const selectedMembershipRoleIds = ref<number[]>([])
const selectedRoleId = ref<number | null>(null)
const selectedPermissionIds = ref<number[]>([])
const loading = ref(false)
const saving = ref(false)
const creating = ref(false)
const code = ref('')
const name = ref('')
const description = ref('')
const search = ref('')
const permissionSearch = ref('')
const error = ref('')
let membershipRoleRequest = 0
let loadRequestSequence = 0
const organizationId = computed(() => Number(organization.activeOrganization?.id ?? 0))
const canManage = computed(() => auth.isSuperadmin || String(organization.activeMembership?.role ?? '').toLowerCase() === 'owner')
const selectedRole = computed(() => roles.value.find((role) => role.id === selectedRoleId.value) ?? null)
const membershipOptions = computed(() => memberships.value.map((member) => ({ label: `${member.username || `User #${member.user_id}`} · ${member.membership_role}`, value: member.id })))
const filteredPermissions = computed(() => {
  const q = permissionSearch.value.trim().toLowerCase()
  return permissions.value.filter((permission) => !q || permission.name.toLowerCase().includes(q) || (permission.description ?? '').toLowerCase().includes(q))
})
const filteredRoles = computed(() => {
  const q = search.value.trim().toLowerCase()
  return roles.value.filter((role) => !q || role.name.toLowerCase().includes(q) || role.code.toLowerCase().includes(q))
})

function messageOf(value: unknown): string {
  if (value && typeof value === 'object' && 'userMessage' in value && typeof value.userMessage === 'string') return value.userMessage
  if (value instanceof Error) return value.message
  return 'Terjadi kesalahan saat memproses RBAC organisasi.'
}
async function load(): Promise<void> {
  if (!organizationId.value) {
    roles.value = []
    permissions.value = []
    selectedRoleId.value = null
    return
  }
  const requestId = ++loadRequestSequence
  const requestedOrganizationId = organizationId.value
  loading.value = true
  error.value = ''
  try {
    const [roleRows, permissionRows, membershipResult] = await Promise.all([organizationRolesApi.list(), organizationRolesApi.permissions(), organizationRolesApi.memberships()])
    if (requestId !== loadRequestSequence || requestedOrganizationId !== organizationId.value) return
    roles.value = roleRows ?? []
    permissions.value = permissionRows ?? []
    memberships.value = membershipResult ?? []
    if (!memberships.value.some((member) => member.id === selectedMembershipId.value)) selectedMembershipId.value = memberships.value[0]?.id ?? null
    await loadMembershipRoles()
    if (requestId !== loadRequestSequence || requestedOrganizationId !== organizationId.value) return
    if (!roles.value.some((role) => role.id === selectedRoleId.value)) selectedRoleId.value = roles.value[0]?.id ?? null
    syncSelection()
  } catch (cause) {
    if (requestId !== loadRequestSequence || requestedOrganizationId !== organizationId.value) return
    error.value = messageOf(cause)
    toast.error('Gagal memuat RBAC organisasi', error.value)
  } finally {
    if (requestId === loadRequestSequence) loading.value = false
  }
}
function syncSelection(): void {
  selectedPermissionIds.value = [...(selectedRole.value?.permissions ?? [])]
}
async function loadMembershipRoles(): Promise<void> {
  const requestId = ++membershipRoleRequest
  const membershipId = selectedMembershipId.value
  const currentOrganizationId = organizationId.value
  if (!membershipId || !currentOrganizationId) { selectedMembershipRoleIds.value = []; return }
  try {
    const result = await organizationRolesApi.membershipRoles(membershipId)
    if (requestId !== membershipRoleRequest || currentOrganizationId !== organizationId.value || membershipId !== selectedMembershipId.value) return
    selectedMembershipRoleIds.value = result.membership_id === membershipId ? (result.role_ids ?? []).map(Number) : []
  } catch (cause) {
    if (requestId !== membershipRoleRequest || currentOrganizationId !== organizationId.value) return
    selectedMembershipRoleIds.value = []
    toast.error('Gagal memuat role anggota', messageOf(cause))
  }
}
function toggleMembershipRole(id: number, checked: boolean): void {
  selectedMembershipRoleIds.value = checked ? [...new Set([...selectedMembershipRoleIds.value, id])] : selectedMembershipRoleIds.value.filter((value) => value !== id)
}
async function saveMembershipRoles(): Promise<void> {
  if (!selectedMembershipId.value || saving.value || !canManage.value) return
  saving.value = true
  try {
    await organizationRolesApi.assignMembership(selectedMembershipId.value, selectedMembershipRoleIds.value)
    toast.success('Role anggota diperbarui')
    await load()
  } catch (cause) {
    toast.error('Gagal menyimpan role anggota', messageOf(cause))
  } finally { saving.value = false }
}
function togglePermission(id: number, checked: boolean): void {
  selectedPermissionIds.value = checked
    ? [...new Set([...selectedPermissionIds.value, id])]
    : selectedPermissionIds.value.filter((value) => value !== id)
}
async function savePermissions(): Promise<void> {
  if (!selectedRole.value || saving.value || !canManage.value) return
  saving.value = true
  try {
    await organizationRolesApi.replacePermissions(selectedRole.value.id, selectedPermissionIds.value)
    toast.success('Permission role diperbarui', selectedRole.value.name)
    await load()
  } catch (cause) {
    toast.error('Gagal menyimpan permission', messageOf(cause))
  } finally {
    saving.value = false
  }
}
async function createRole(): Promise<void> {
  if (!canManage.value || creating.value || !code.value.trim() || !name.value.trim()) return
  creating.value = true
  try {
    const result = await organizationRolesApi.create({ code: code.value.trim(), name: name.value.trim(), description: description.value.trim() || null })
    code.value = ''
    name.value = ''
    description.value = ''
    await load()
    selectedRoleId.value = result.id
    syncSelection()
    toast.success('Role organisasi dibuat')
  } catch (cause) {
    toast.error('Gagal membuat role', messageOf(cause))
  } finally {
    creating.value = false
  }
}
watch(selectedRoleId, syncSelection)
watch(selectedMembershipId, () => { void loadMembershipRoles() })
watch(organizationId, () => { loadRequestSequence += 1; membershipRoleRequest += 1; selectedRoleId.value = null; selectedMembershipId.value = null; void load() })
onMounted(async () => {
  if (!organization.initialized) await organization.initialize()
  await load()
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader title="Role & Permission Organisasi" subtitle="Atur hak akses secara terpisah untuk setiap organisasi." :breadcrumbs="[{ label: 'Core' }, { label: 'Organization' }, { label: 'Role & Permission' }]">
      <template #actions>
        <BaseButton variant="secondary" :loading="loading" @click="load"><RefreshCw class="h-4 w-4" /> Refresh</BaseButton>
      </template>
    </PageHeader>

    <div v-if="!organizationId" class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">Pilih organisasi aktif terlebih dahulu.</div>
    <div v-else-if="!canManage" class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">Pengelolaan role organisasi hanya tersedia untuk owner organisasi atau platform superadmin.</div>
    <div v-if="error" class="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{{ error }}</div>

    <section v-if="canManage && organizationId" class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="mb-3 flex items-center gap-2"><Plus class="h-4 w-4" /><h2 class="font-semibold text-slate-800 dark:text-white">Buat Role Organisasi</h2></div>
      <form class="grid gap-3 md:grid-cols-3" @submit.prevent="createRole">
        <BaseInput v-model="code" label="Kode role" placeholder="warehouse.operator" maxlength="80" required />
        <BaseInput v-model="name" label="Nama role" placeholder="Operator Gudang" maxlength="150" required />
        <BaseInput v-model="description" label="Deskripsi" placeholder="Tanggung jawab role (opsional)" />
        <div class="md:col-span-3 flex justify-end"><BaseButton type="submit" :loading="creating" :disabled="!code.trim() || !name.trim()"><Plus class="h-4 w-4" /> Buat Role</BaseButton></div>
      </form>
    </section>

    <section v-if="canManage && organizationId" class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="mb-3 flex items-center gap-2"><Users class="h-4 w-4" /><h2 class="font-semibold text-slate-800 dark:text-white">Penugasan Role Anggota</h2></div>
      <div class="grid gap-4 lg:grid-cols-[minmax(220px,1fr)_minmax(0,2fr)]">
        <BaseSelect v-model="selectedMembershipId" label="Anggota aktif" :options="membershipOptions" placeholder="Pilih anggota" />
        <div>
          <div class="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Role yang ditugaskan</div>
          <div v-if="roles.length" class="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            <BaseCheckbox v-for="role in roles" :key="role.id" :model-value="selectedMembershipRoleIds.includes(role.id)" :label="role.name" :description="role.code" @update:model-value="toggleMembershipRole(role.id, Boolean($event))" />
          </div>
          <p v-else class="text-sm text-slate-500">Buat role organisasi terlebih dahulu.</p>
        </div>
      </div>
      <div class="mt-4 flex justify-end"><BaseButton :loading="saving" :disabled="!selectedMembershipId" @click="saveMembershipRoles"><Save class="h-4 w-4" /> Simpan Penugasan</BaseButton></div>
    </section>

    <div class="grid gap-5 xl:grid-cols-[minmax(260px,0.85fr)_minmax(0,1.6fr)]">
      <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div class="border-b border-slate-100 p-4 dark:border-slate-800"><div class="mb-3 flex items-center gap-2"><ShieldCheck class="h-4 w-4" /><h2 class="font-semibold">Role Organisasi</h2><span class="ml-auto text-xs text-slate-500">{{ roles.length }} role</span></div><BaseInput v-model="search" placeholder="Cari role..." /></div>
        <div v-if="loading && !roles.length" class="p-8 text-center text-sm text-slate-500">Memuat role...</div>
        <button v-for="role in filteredRoles" :key="role.id" type="button" class="flex w-full items-start gap-3 border-b border-slate-100 p-4 text-left transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50" :class="selectedRoleId === role.id ? 'bg-primary-50 dark:bg-primary-950/30' : ''" @click="selectedRoleId = role.id">
          <KeyRound class="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
          <span class="min-w-0 flex-1"><span class="block font-medium text-slate-800 dark:text-white">{{ role.name }}</span><code class="text-xs text-slate-500">{{ role.code }}</code><span class="mt-1 flex items-center gap-2 text-xs text-slate-500"><Users class="h-3 w-3" /> {{ role.member_count }} anggota · {{ role.permissions.length }} permission</span></span>
        </button>
        <p v-if="!loading && filteredRoles.length === 0" class="p-6 text-center text-sm text-slate-500">Belum ada role organisasi.</p>
      </section>

      <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <template v-if="selectedRole">
          <div class="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 class="font-semibold text-slate-800 dark:text-white">{{ selectedRole.name }}</h2><p class="mt-1 text-xs text-slate-500">{{ selectedRole.description || selectedRole.code }}</p></div>
            <BaseButton :loading="saving" :disabled="!canManage" @click="savePermissions"><Save class="h-4 w-4" /> Simpan Permission</BaseButton>
          </div>
          <div class="border-b border-slate-100 p-4 dark:border-slate-800"><BaseInput v-model="permissionSearch" placeholder="Cari permission..." /></div>
          <div class="max-h-[620px] overflow-y-auto p-4">
            <div v-if="filteredPermissions.length" class="grid gap-2 md:grid-cols-2">
              <div v-for="permission in filteredPermissions" :key="permission.id" class="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                <BaseCheckbox :model-value="selectedPermissionIds.includes(permission.id)" :label="permission.name" :description="permission.description || 'Tanpa deskripsi'" @update:model-value="togglePermission(permission.id, Boolean($event))" />
              </div>
            </div>
            <p v-else class="py-10 text-center text-sm text-slate-500">Permission tidak ditemukan.</p>
          </div>
        </template>
        <div v-else class="p-12 text-center text-sm text-slate-500"><ShieldCheck class="mx-auto mb-2 h-8 w-8 text-slate-300" />Pilih role untuk mengatur permission.</div>
      </section>
    </div>
  </div>
</template>
