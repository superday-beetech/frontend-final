import { computed, reactive, ref, watch } from 'vue'
import type { SelectOption } from '@/shared/components/ui/form/BaseSelect.vue'
import type { MenuFormPayload, MenuFormState, MenuPosition, MenuSection, NavigationMenu } from '../types/navigation'

interface UseMenuFormOptions {
  menu: NavigationMenu | null
  clone?: boolean
  parent_id?: string | number | null
  position: MenuPosition
  section: MenuSection
}

export const POSITION_OPTIONS: SelectOption[] = [
  { label: 'Sidebar', value: 'sidebar' },
  { label: 'Topbar', value: 'topbar' },
  { label: 'Quick Links', value: 'quick_links' },
  { label: 'Apps', value: 'apps' },
  { label: 'Down', value: 'down' },
]

export const SECTION_OPTIONS: SelectOption[] = [
  { label: 'Backend', value: 'backend' },
  { label: 'Frontend', value: 'frontend' },
]

export interface MenuFormErrors {
  title?: string
  url?: string
  parent_id?: string
}

export function useMenuForm(opts: UseMenuFormOptions) {
  const form = reactive<MenuFormState>({
    id: '',
    title: '',
    url: '',
    icon: '',
    parent_id: opts.parent_id ? String(opts.parent_id) : '0',
    position: opts.position,
    section: opts.section,
    is_active: true,
    is_divider: false,
    groups: [],
    business_types: [],
  })

  const errors = reactive<MenuFormErrors>({})
  const validationError = ref('')
  const previousUrl = ref('')
  const isEdit = computed(() => Boolean(form.id))

  function clearErrors() {
    errors.title = undefined
    errors.url = undefined
    errors.parent_id = undefined
    validationError.value = ''
  }

  function reset() {
    previousUrl.value = ''
    Object.assign(form, {
      id: '',
      title: '',
      url: '',
      icon: '',
      parent_id: opts.parent_id ? String(opts.parent_id) : '0',
      position: opts.position,
      section: opts.section,
      is_active: true,
      is_divider: false,
      groups: [],
      business_types: [],
    })
    clearErrors()
  }

  function populate(menu: NavigationMenu | null) {
    reset()
    if (!menu) return

    form.id = opts.clone ? '' : String(menu.id)
    form.title = opts.clone ? `${menu.title} (Salinan)` : menu.title
    form.icon = menu.icon
    form.parent_id = String(menu.parent_id) === '0' || menu.parent_id === null ? '0' : String(menu.parent_id)
    form.position = menu.position
    form.section = menu.section
    form.is_active = menu.is_active === true || ['1', 'true'].includes(String(menu.is_active).toLowerCase())
    // Support legacy divider rows that only used the reserved URL sentinel.
    form.is_divider = menu.is_divider === true || ['1', 'true'].includes(String(menu.is_divider).toLowerCase()) || menu.url === 'divider'
    form.url = form.is_divider ? 'divider' : menu.url
    previousUrl.value = form.is_divider ? '' : menu.url
    form.groups = [...(menu.selected_groups ?? [])]
    form.business_types = [...(menu.selected_business_types ?? [])]
  }

  function toggleDivider(): void {
    if (form.is_divider) {
      form.is_divider = false
      form.url = previousUrl.value
      previousUrl.value = ''
    } else {
      previousUrl.value = form.url === 'divider' ? '' : form.url
      form.is_divider = true
      form.url = 'divider'
    }
    errors.url = undefined
  }

  function validate(): boolean {
    clearErrors()
    if (!form.title.trim()) {
      errors.title = 'Judul menu wajib diisi.'
    } else if (form.title.trim().length > 100) {
      errors.title = 'Judul menu maksimal 100 karakter.'
    }

    if (!form.is_divider) {
      const url = form.url.trim()
      if (!url) {
        errors.url = 'URL menu wajib diisi.'
      } else if (
        url.length > 255 ||
        /[\s\\]/.test(url) ||
        /^(javascript|data|vbscript):/i.test(url) ||
        /^https?:\/\//i.test(url) && !/^https?:\/\/[^/]+/i.test(url)
      ) {
        errors.url = 'URL tidak valid atau menggunakan skema yang tidak diizinkan.'
      }
    }

    if (form.icon.trim().length > 50) {
      validationError.value = 'Ikon maksimal 50 karakter.'
    }
    if (form.id && form.parent_id === form.id) {
      errors.parent_id = 'Menu tidak dapat menjadi parent untuk dirinya sendiri.'
    }
    if (form.groups.length === 0) {
      validationError.value = 'Pilih minimal satu grup akses.'
    }

    return !errors.title && !errors.url && !errors.parent_id && !validationError.value
  }

  function toPayload(): MenuFormPayload {
    return {
      id: form.id || undefined,
      title: form.title.trim(),
      url: form.is_divider ? 'divider' : form.url.trim(),
      icon: form.icon.trim(),
      parent_id: form.parent_id || '0',
      position: form.position,
      section: form.section,
      is_active: form.is_active,
      is_divider: form.is_divider,
      groups: [...form.groups],
      business_types: [...form.business_types],
    }
  }

  watch(
    () => opts.parent_id,
    (val) => {
      if (!opts.menu) form.parent_id = val ? String(val) : '0'
    }
  )

  watch(
    () => [form.position, form.section] as const,
    ([position, section], previous) => {
      if (previous && (position !== previous[0] || section !== previous[1]) && form.parent_id !== '0') {
        form.parent_id = '0'
      }
    }
  )

  watch(
    () => opts.menu,
    (menu) => populate(menu),
    { immediate: true }
  )

  return {
    form,
    errors,
    validationError,
    isEdit,
    validate,
    toPayload,
    toggleDivider,
    populate,
    reset,
    clearErrors,
  }
}
