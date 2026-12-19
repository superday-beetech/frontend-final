<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAdminNavigation } from '../stores/navigation'
import type { MenuFormPayload, MenuPosition, MenuSection, NavigationMenu } from '../types/navigation'
import { useMenuForm, POSITION_OPTIONS, SECTION_OPTIONS } from '../composables/useMenuForm'
import { useParentOptions } from '../composables/useParentOptions'

import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'
import { useModal } from '@/shared/composables/useModal'
import { useToast } from '@/shared/composables/useToast'
import { AlertCircle } from 'lucide-vue-next'
import MenuRoleSelector from './MenuRoleSelector.vue'
import MenuActiveToggle from './MenuActiveToggle.vue'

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

const store = useAdminNavigation()
const modalStore = useModal()
const toast = useToast()

const submitting = ref(false)

const { form, errors, validationError, isEdit, validate, toPayload } = useMenuForm({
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

    <!-- URL & Divider -->
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
      <BaseInput
        v-model="form.url"
        label="URL"
        :placeholder="form.is_divider ? '— divider —' : '/backend/dashboard'"
        :disabled="form.is_divider"
        :error="errors.url"
        :hint="form.is_divider ? 'URL dikunci karena menu ini merupakan divider.' : 'Alamat tujuan saat menu diklik.'"
      />

      <div class="flex flex-col">
        <!-- Spacer agar checkbox sejajar dengan input (bukan label) -->
        <span class="mb-1.5 hidden text-xs font-medium text-transparent select-none sm:block" aria-hidden="true">Placeholder</span>
        <label
          class="flex h-10 cursor-pointer items-center gap-2.5 rounded-xl border px-3 transition-colors"
          :class="
            form.is_divider
              ? 'border-primary-300 bg-primary-50/70 dark:border-primary-700 dark:bg-primary-500/10'
              : 'border-slate-200 bg-white hover:border-primary-300 dark:border-slate-700 dark:bg-slate-800/50'
          "
        >
          <input
            v-model="form.is_divider"
            type="checkbox"
            class="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
          />
          <span class="whitespace-nowrap text-sm font-medium text-slate-700 dark:text-slate-300">Jadikan Divider</span>
        </label>
      </div>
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
