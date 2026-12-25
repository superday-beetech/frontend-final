<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAdminNavigation } from '../stores/navigation'
import type { MenuFormPayload, MenuPosition, MenuSection, NavigationMenu } from '../types/navigation'
import { useMenuForm, POSITION_OPTIONS, SECTION_OPTIONS } from '../composables/useMenuForm'
import { useParentOptions } from '../composables/useParentOptions'

import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import { useModal } from '@/shared/composables/useModal'
import { useToast } from '@/shared/composables/useToast'
import { AlertCircle } from '@lucide/vue'
import MenuRoleSelector from './MenuRoleSelector.vue'
import MenuActiveToggle from './MenuActiveToggle.vue'

const store = useAdminNavigation()

const props = defineProps<{
  menu: NavigationMenu | null
  clone?: boolean
  roles: string[]
  parent_id?: string | number | null
  parentOptions: NavigationMenu[]
  position: MenuPosition
  section: MenuSection
  onSaved?: (payload: MenuFormPayload) => void | Promise<void>
}>()

const modalStore = useModal()
const toast = useToast()

const submitting = ref(false)

const { form, errors, validationError, isEdit, validate, toPayload, toggleDivider } = useMenuForm({
  menu: props.menu,
  clone: props.clone,
  parent_id: props.parent_id,
  position: props.position,
  section: props.section,
})

const { selectOptions: parentSelectOptions } = useParentOptions(props.parentOptions, () => form.id)

const submitLabel = computed(() => {
  if (submitting.value) return 'Menyimpan...'
  if (isEdit.value) return 'Simpan Perubahan'
  return props.clone ? 'Buat Salinan' : 'Simpan Menu'
})

async function submit() {
  if (!validate() || submitting.value) return
  submitting.value = true
  try {
    const payload = toPayload()
    await store.saveMenu(payload)
    await props.onSaved?.(payload)
    toast.success(isEdit.value ? 'Menu berhasil diperbarui.' : 'Menu berhasil ditambahkan.')
    modalStore.close()
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal menyimpan menu.')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <form class="space-y-4" novalidate @submit.prevent="submit">
    <!-- Judul -->
    <BaseInput v-model="form.title" label="Judul Menu" placeholder="Contoh: Dashboard" required :error="errors.title" />

    <!-- URL + Divider button group -->
    <div>
      <label class="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">URL Menu</label>
      <div class="flex items-end">
        <BaseInput
          v-model="form.url"
          class="min-w-0 flex-1 [&>div]:!rounded-r-none [&>div]:!border-r-0"
          :placeholder="form.is_divider ? '— divider —' : '/backend/dashboard'"
          :disabled="form.is_divider"
          :error="errors.url"
        />
        <button
          type="button"
          role="switch"
          :aria-checked="form.is_divider"
          class="inline-flex h-[42px] shrink-0 items-center gap-2 rounded-r-xl border px-3 text-xs font-semibold transition-colors focus:z-10 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
          :class="form.is_divider
            ? 'border-primary-600 bg-primary-600 text-white'
            : 'border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'"
          @click="toggleDivider"
        >
          <span class="h-2 w-2 rounded-sm" :class="form.is_divider ? 'bg-white' : 'bg-slate-400'" />
          Divider
        </button>
      </div>
      <p class="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
        {{ form.is_divider ? 'Divider aktif — URL dikunci otomatis.' : 'Masukkan URL tujuan atau aktifkan Divider.' }}
      </p>
    </div>

    <!-- Icon -->
    <BaseInput v-model="form.icon" label="Icon" placeholder="ti ti-home">
      <template #hint>
        <p class="mt-1 text-xs text-slate-400">Gunakan class ikon yang tersedia pada theme.</p>
      </template>
    </BaseInput>

    <!-- Parent -->
    <BaseSelect
      v-model="form.parent_id"
      :options="parentSelectOptions"
      label="Parent Menu"
      placeholder="Pilih Parent"
      :error="errors.parent_id"
    />

    <!-- Posisi & Section -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <BaseSelect v-model="form.position" :options="POSITION_OPTIONS" label="Posisi" />
      <BaseSelect v-model="form.section" :options="SECTION_OPTIONS" label="Section" />
    </div>

    <!-- Hak Akses Group -->
    <MenuRoleSelector v-model="form.groups" :roles="roles" />

    <!-- Pembatasan jenis usaha -->
    <section v-if="store.businessTypes.length" class="space-y-2">
      <div>
        <p class="text-xs font-semibold text-slate-700 dark:text-slate-300">Jenis Usaha</p>
        <p class="mt-0.5 text-[11px] text-slate-500">Kosongkan untuk semua jenis usaha. Jika dipilih, menu hanya tampil pada organisasi dengan salah satu jenis usaha tersebut.</p>
      </div>
      <div class="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700 sm:grid-cols-3">
        <label
          v-for="businessType in store.businessTypes"
          :key="businessType"
          class="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-700 transition-colors hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <input
            v-model="form.business_types"
            type="checkbox"
            :value="businessType"
            class="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
          />
          <span class="capitalize">{{ businessType.replaceAll('_', ' ') }}</span>
        </label>
      </div>
    </section>

    <!-- Toggle Aktif -->
    <MenuActiveToggle v-model="form.is_active" />

    <!-- Error global (non-field) -->
    <div
      v-if="validationError"
      role="alert"
      class="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 dark:border-rose-900/50 dark:bg-rose-900/20"
    >
      <AlertCircle class="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
      <p class="text-xs font-medium text-rose-700 dark:text-rose-300">
        {{ validationError }}
      </p>
    </div>

    <!-- Footer -->
    <footer class="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
      <BaseButton variant="secondary" type="button" :disabled="submitting" @click="modalStore.close()">Batal</BaseButton>
      <BaseButton variant="primary" type="submit" :loading="submitting">
        {{ submitLabel }}
      </BaseButton>
    </footer>
  </form>
</template>
