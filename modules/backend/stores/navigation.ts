import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import { getApiErrorMessage } from '@/core/api/errors'

import { navigationApi } from '../api/navigation.api'
import { useNavigationStore } from '@/modules/navigation'

import type {
  NavigationMenu,
  MenuPosition,
  MenuSection,
  MenuFormPayload,
  MenuHierarchy,
  RouteRegistryPreview,
  RouteRegistrySaveItem,
} from '../types/navigation'

export const useAdminNavigation = defineStore('admin-navigation', () => {
  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  const menus = ref<NavigationMenu[]>([])
  const roles = ref<string[]>([])
  const businessTypes = ref<string[]>([])

  const title = ref('Manajemen Navigasi')
  const position = ref<MenuPosition>('sidebar')
  const section = ref<MenuSection>('backend')

  const loading = ref(false)
  const saving = ref(false)
  const error = ref<string | null>(null)

  // ---------------------------------------------------------------------------
  // Getters
  // ---------------------------------------------------------------------------

  const menuTree = computed(() => buildMenuTree(menus.value))

  // ---------------------------------------------------------------------------
  // Menu helpers
  // ---------------------------------------------------------------------------

  function buildMenuTree(items: NavigationMenu[], parentId = '0'): NavigationMenu[] {
    return items
      .filter((item) => {
        const itemParent = item.parent_id === null || item.parent_id === undefined || item.parent_id === '' ? '0' : String(item.parent_id)

        return itemParent === parentId
      })
      .sort((a, b) => Number(a.sequence ?? 0) - Number(b.sequence ?? 0))
      .map((item) => ({
        ...item,
        children: buildMenuTree(items, String(item.id)),
      }))
  }

  function flattenMenuTree(items: NavigationMenu[]): NavigationMenu[] {
    const result: NavigationMenu[] = []

    function walk(nodes: NavigationMenu[]): void {
      for (const node of nodes) {
        result.push(node)

        if (node.children?.length) {
          walk(node.children)
        }
      }
    }

    walk(items)

    return result
  }

  // ---------------------------------------------------------------------------
  // Internal helpers
  // ---------------------------------------------------------------------------

  function resolveError(err: unknown, fallback: string): string {
    const message = getApiErrorMessage(err, fallback)

    error.value = message

    return message
  }

  async function refreshRuntimeNavigation(): Promise<void> {
    try {
      await useNavigationStore().fetchNavigation(true)
    } catch (err) {
      // The menu mutation is already persisted. Keep the admin operation successful
      // and let the next explicit navigation refresh retry the runtime sidebar.
      console.error('[Navigation] Runtime sidebar refresh failed:', err)
    }
  }

  function applyNavigation(payload: Awaited<ReturnType<typeof navigationApi.getNavigation>>): void {
    position.value = payload.position ?? position.value
    section.value = payload.section ?? section.value
    title.value = payload.title ?? 'Manajemen Navigasi'

    menus.value = Array.isArray(payload.menus) ? payload.menus : []

    roles.value = Array.isArray(payload.roles) ? payload.roles : []
    businessTypes.value = Array.isArray(payload.business_types) ? payload.business_types : []
  }

  // ---------------------------------------------------------------------------
  // Navigation
  // ---------------------------------------------------------------------------

  async function loadNavigation(selectedPosition: MenuPosition = position.value, selectedSection: MenuSection = section.value) {
    loading.value = true
    error.value = null

    try {
      const payload = await navigationApi.getNavigation(selectedPosition, selectedSection)
      applyNavigation(payload)
      return payload
    } catch (err) {
      resolveError(err, 'Gagal memuat data navigasi.')
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Refresh the active menu scope without replacing the tree with a loading
   * screen. Keeping the existing DOM mounted preserves scroll position and
   * keyboard focus after edit/reorder operations.
   */
  async function refreshNavigation(
    selectedPosition: MenuPosition = position.value,
    selectedSection: MenuSection = section.value
  ) {
    error.value = null

    try {
      const payload = await navigationApi.getNavigation(selectedPosition, selectedSection)
      applyNavigation(payload)
      return payload
    } catch (err) {
      resolveError(err, 'Gagal memperbarui data navigasi.')
      throw err
    }
  }

  // ---------------------------------------------------------------------------
  // Menu CRUD
  // ---------------------------------------------------------------------------

  async function saveMenu(payload: MenuFormPayload) {
    saving.value = true
    error.value = null

    try {
      const result = await navigationApi.saveMenu(payload)

      await refreshNavigation(position.value, section.value)
      await refreshRuntimeNavigation()

      return result
    } catch (err) {
      resolveError(err, 'Gagal menyimpan menu.')
      throw err
    } finally {
      saving.value = false
    }
  }

  async function deleteMenu(id: string) {
    saving.value = true
    error.value = null

    try {
      const result = await navigationApi.deleteMenu(id)

      await refreshNavigation(position.value, section.value)
      await refreshRuntimeNavigation()

      return result
    } catch (err) {
      resolveError(err, 'Gagal menghapus menu.')
      throw err
    } finally {
      saving.value = false
    }
  }

  // ---------------------------------------------------------------------------
  // Menu hierarchy
  // ---------------------------------------------------------------------------

  async function updateOrder(tree: MenuHierarchy[]) {
    saving.value = true
    error.value = null

    try {
      const result = await navigationApi.updateOrder(tree)
      await refreshNavigation(position.value, section.value)
      await refreshRuntimeNavigation()

      //   console.log('[NAVIGATION] Update order success:', result)

      return result
    } catch (err) {
      //   console.error('[NAVIGATION] Update order failed:', err)

      const message = resolveError(err, 'Gagal memperbarui urutan menu.')

      throw new Error(message, { cause: err })
    } finally {
      saving.value = false
    }
  }
  // ---------------------------------------------------------------------------
  // Route Registry
  // ---------------------------------------------------------------------------

  async function previewRegistry(): Promise<RouteRegistryPreview> {
    loading.value = true
    error.value = null

    try {
      return await navigationApi.previewRegistry()
    } catch (err) {
      resolveError(err, 'Gagal memuat Route Registry.')
      throw err
    } finally {
      loading.value = false
    }
  }

  async function saveRegistry(items: RouteRegistrySaveItem[]) {
    saving.value = true
    error.value = null

    try {
      const result = await navigationApi.saveRegistry(section.value, items)

      await refreshNavigation(position.value, section.value)
      await refreshRuntimeNavigation()

      // RouteRegistryImport.vue menggunakan response.data.inserted/skipped.
      return result
    } catch (err) {
      resolveError(err, 'Gagal menyinkronkan menu.')
      throw err
    } finally {
      saving.value = false
    }
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  return {
    // State
    menus,
    roles,
    businessTypes,
    title,
    position,
    section,
    loading,
    saving,
    error,

    // Getters
    menuTree,

    // Helpers
    buildMenuTree,
    flattenMenuTree,

    // Actions
    loadNavigation,
    refreshNavigation,
    saveMenu,
    deleteMenu,
    updateOrder,
    previewRegistry,
    saveRegistry,
  }
})
