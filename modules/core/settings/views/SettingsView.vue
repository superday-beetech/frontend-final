<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Plus, RefreshCw } from '@lucide/vue'

import PageHeader from '@/shared/components/ui/primitives/PageHeader.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'

import type { OrganizationSetting, OrganizationSettingInputType, OrganizationSettingScope } from '../types/organization-settings.types'

import { useAuthStore } from '@/modules/auth/stores/auth.store'
import { useOrganizationContext } from '../composables/useOrganizationContext'
import { useSettingsData } from '../composables/useSettingsData'
import { useSettingsUiState } from '../composables/useSettingsUiState'
import { useSettingsCrud } from '../composables/useSettingsCrud'
import { getErrorMessage } from '../utils/setting-error'
import { validateSettingName } from '../utils/setting-name'

import SettingsContextBanner from '../components/SettingsContextBanner.vue'
import SettingsFeedback from '../components/SettingsFeedback.vue'
import SettingsStatChips from '../components/SettingsStatChips.vue'
import SettingsToolbar from '../components/SettingsToolbar.vue'
import SettingsCategoryNav from '../components/SettingsCategoryNav.vue'
import SettingsTable from '../components/SettingsTable.vue'
import SettingCreateForm from '../components/SettingCreateForm.vue'
import SettingsScopeLegend from '../components/SettingsScopeLegend.vue'
import SettingEditForm from '../components/SettingEditForm.vue'

const authStore = useAuthStore()
const canViewSettings = computed(() => authStore.isSuperadmin || authStore.hasPermission('core.organization-settings.view'))
const canUpdateSettings = computed(() => authStore.isSuperadmin || authStore.hasPermission('core.organization-settings.update'))
const ctx = useOrganizationContext()
const data = useSettingsData()
const ui = useSettingsUiState()

/* const selectedScope = ref<OrganizationSettingScope>('organization')
const searchQuery = ref('')
const activeType = ref('') */

const route = useRoute()
const router = useRouter()

const selectedScope = ref<OrganizationSettingScope>((route.query.scope as OrganizationSettingScope) || 'organization')
const searchQuery = ref('')
const activeType = ref((route.query.type as string) || '')

const crud = useSettingsCrud({
  organizationId: ctx.organizationId,
  unitId: ctx.unitId,
  scope: selectedScope,
  onError: ui.setError,
  onSuccess: ui.setSuccess,
  onReload: data.load,
  onCancelEdit: ui.cancelEdit,
})

const editingItem = ref<OrganizationSetting | null>(null)
const isEditDrawerOpen = ref(false)

function openEditForm(item: OrganizationSetting) {
  editingItem.value = item
  isEditDrawerOpen.value = true
}

function closeEditForm() {
  isEditDrawerOpen.value = false
  setTimeout(() => {
    editingItem.value = null
  }, 300)
}
async function submitEdit(payload: Partial<OrganizationSetting>) {
  if (!editingItem.value) return
  const updated = await crud.updateSetting(editingItem.value, payload)
  if (updated) closeEditForm()
}

/* Create form */
interface CreateFormModel {
  name: string
  label: string
  value: string
  type: string
  input_type: OrganizationSettingInputType
}

const form = reactive<CreateFormModel>({
  name: '',
  label: '',
  value: '',
  type: 'general',
  input_type: 'input',
})

function resetCreateForm(): void {
  form.name = ''
  form.label = ''
  form.value = ''
  form.type = activeType.value
  form.input_type = 'input'
}

function openCreateForm(): void {
  ui.cancelEdit()
  resetCreateForm()
  ui.showCreateForm.value = true
}

function closeCreateForm(): void {
  ui.showCreateForm.value = false
  resetCreateForm()
}

async function submitCreate(): Promise<void> {
  const name = form.name.trim()
  const nameError = validateSettingName(name)
  if (nameError) return ui.setError(nameError)
  if (data.settings.value.some((i) => i.name === name)) {
    return ui.setError(`Setting "${name}" sudah tersedia.`)
  }

  const ok = await crud.createSetting({
    name,
    value: form.input_type === 'checkbox' ? form.value === '1' : form.value,
    scope: selectedScope.value,
    label: form.label.trim() || name,
    type: form.type.trim(),
    input_type: form.input_type,
  })

  if (!ok) return

  const createdType = form.type.trim()
  ui.showCreateForm.value = false
  resetCreateForm()
  if (data.typeOptions.value.includes(createdType)) {
    activeType.value = createdType
  }
}

/* Visible count */
const visibleCount = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return data.settings.value.filter((item) => {
    const type = item.type?.trim()
    if (type !== activeType.value) return false
    if (!q) return true
    return item.name.toLowerCase().includes(q) || (item.label ?? '').toLowerCase().includes(q)
  }).length
})

/* Handlers */
function handleSaveInline(item: OrganizationSetting, raw: string): void {
  void crud.saveInline(item, raw, false)
}

function handleQuickSave(item: OrganizationSetting, value: string): void {
  void crud.saveInline(item, value, true)
}

function handleUpload(item: OrganizationSetting, file: File): void {
  void crud.uploadFile(item, file)
}
function handleDelete(item: OrganizationSetting): void {
  void crud.removeOverride(item)
}
function changeScope(): void {
  ui.cancelEdit()
  ui.errorMessage.value = ''
  ui.successMessage.value = ''
}

/* Watchers */
watch([activeType, selectedScope], ([newType, newScope]) => {
  const newQuery = { ...route.query }

  if (newType) newQuery.type = newType
  else delete newQuery.type

  if (newScope) newQuery.scope = newScope
  else delete newQuery.scope

  // Hanya replace jika query benar-benar berubah
  if (JSON.stringify(newQuery) !== JSON.stringify(route.query)) {
    router.replace({ query: newQuery })
  }
})

watch(data.typeOptions, (types) => {
  if (!types.length) return (activeType.value = '')
  if (!types.includes(activeType.value)) activeType.value = types[0] ?? ''
})

watch([ctx.organizationId, ctx.unitId], () => {
  ui.cancelEdit()
  ui.errorMessage.value = ''
  if (canViewSettings.value) void data.load()
})

onMounted(async () => {
  try {
    await ctx.ensureInitialized()
    if (canViewSettings.value) await data.load()
    else ui.setError('Anda tidak memiliki izin untuk melihat pengaturan organisasi.')
  } catch (error) {
    ui.setError(getErrorMessage(error))
  }
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Organization Settings"
      subtitle="Pusat konfigurasi dan pengelolaan pengaturan organisasi."
      :breadcrumbs="[{ label: 'Core' }, { label: 'Organization', to: '/core/organizations' }, { label: 'Settings' }]"
    >
      <template #actions>
        <BaseButton variant="secondary" :disabled="data.loading.value" @click="data.load">
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': data.loading.value }" />
          <span class="hidden sm:inline">Refresh</span>
        </BaseButton>
        <BaseButton v-if="canUpdateSettings" @click="openCreateForm">
          <Plus class="h-4 w-4" />
          <span class="hidden sm:inline">Setting Baru</span>
          <span class="sm:hidden">Baru</span>
        </BaseButton>
      </template>
    </PageHeader>

    <SettingsContextBanner
      :organization-id="ctx.organizationId.value"
      :organization-name="ctx.organizationName.value"
      :unit-name="ctx.unitName.value"
    />

    <SettingsFeedback
      :error="ui.errorMessage.value"
      :success="ui.successMessage.value"
      @dismiss-error="ui.errorMessage.value = ''"
      @dismiss-success="ui.successMessage.value = ''"
    />

    <!-- Layout: 1 kolom mobile, 2 kolom desktop -->
    <div v-if="canViewSettings" class="grid gap-5 lg:grid-cols-[220px_1fr]">
      <!-- Sidebar (desktop) / dropdown (mobile) -->
      <aside class="sticky top-6 space-y-4 h-fit">
        <div class="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <SettingsCategoryNav
            v-model:active-type="activeType"
            :type-options="data.typeOptions.value"
            :counts="data.settingCountByType.value"
          />
        </div>

        <div class="hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:block">
          <SettingsScopeLegend />
        </div>
      </aside>

      <!-- Konten utama -->
      <div class="min-w-0 space-y-4">
        <!-- Legend mobile (collapsible) -->
        <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:hidden">
          <SettingsScopeLegend />
        </div>

        <!-- Stat chips -->
        <SettingsStatChips
          :total="data.settings.value.length"
          :categories="data.typeOptions.value.length"
          :scope-kind="selectedScope === 'unit' ? 'Unit' : 'Organization'"
          :scope-label="selectedScope === 'unit' ? ctx.unitName.value : ctx.organizationName.value"
        />

        <!-- Toolbar + tabel satu kartu -->
        <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div class="border-b border-slate-100 p-4">
            <SettingsToolbar
              v-model:search="searchQuery"
              v-model:scope="selectedScope"
              :unit-available="ctx.unitId.value > 0"
              @change-scope="changeScope"
            />
          </div>

          <SettingsTable
          v-if="canViewSettings"
            :items="data.settings.value"
          :can-update="canUpdateSettings"
            :loading="data.loading.value"
            :active-type="activeType"
            :active-type-label="activeType"
            :search-query="searchQuery"
            :editing-name="ui.editingName.value"
            :edit-value="ui.editValue.value"
            :saving-name="crud.savingName.value"
            :uploading-name="crud.uploadingName.value"
            :deleting-name="crud.deletingName.value"
            :selected-scope="selectedScope"
            :organization-id="ctx.organizationId.value"
            :unit-id="ctx.unitId.value"
            @start-edit="(name, val) => ui.startEdit(name, val)"
            @cancel-edit="ui.cancelEdit"
            @save-inline="handleSaveInline"
            @quick-save="handleQuickSave"
            @upload="handleUpload"
            @delete="handleDelete"
            @update:edit-value="ui.editValue.value = $event"
            @create="openCreateForm"
            @open-full-edit="openEditForm"
          />
        </section>

        <p class="text-[11px] text-slate-400">
          Menampilkan {{ visibleCount }} pengaturan pada kategori
          <strong class="text-slate-600">{{ activeType || '—' }}</strong>
          .
        </p>
      </div>
    </div>

    <!-- Drawer create (Teleport + animasi di dalam komponen) -->
    <SettingCreateForm
      v-if="ui.showCreateForm.value"
      v-model:form="form"
      :creating="crud.creating.value"
      :scope="selectedScope"
      :active-type="activeType"
      @close="closeCreateForm"
      @submit="submitCreate"
    />
  </div>
  <SettingEditForm v-model="isEditDrawerOpen" :item="editingItem" :saving="crud.savingName.value !== null" @submit="submitEdit" />
</template>
