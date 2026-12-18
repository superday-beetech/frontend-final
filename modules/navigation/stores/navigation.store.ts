import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore, filterMenus } from '@/modules/auth'
import { navigationApi } from '../api/navigation.api'
import type { DynamicMenu } from '@/modules/auth'
import type { NavigationPositions } from '../types'

const EMPTY_NAVIGATION: NavigationPositions = {
  sidebar: [],
  apps: [],
  quick_links: [],
  topbar: [],
}

export const useNavigationStore = defineStore('navigation', () => {
  const positions = ref<NavigationPositions>({ ...EMPTY_NAVIGATION })
  const isLoaded = ref(false)
  const isLoading = ref(false)
  const isRoutesLoaded = ref(false)
  let loadPromise: Promise<void> | null = null
  let generation = 0

  const auth = useAuthStore()
  const visibleSidebar = computed(() => filterMenus(positions.value.sidebar, auth.hasPermission))
  const visibleApps = computed(() => filterMenus(positions.value.apps, auth.hasPermission))
  const visibleQuickLinks = computed(() => filterMenus(positions.value.quick_links, auth.hasPermission))

  async function fetchNavigation(force = false): Promise<void> {
    // A forced refresh must never join an in-flight request from the previous
    // organization/workspace context. Invalidate that request and start a new one.
    if (force) {
      generation += 1
      loadPromise = null
      isLoading.value = false
    }

    if (isLoaded.value && !force) return
    if (loadPromise) return loadPromise

    const requestGeneration = generation
    isLoading.value = true

    loadPromise = (async () => {
      try {
        const response = await navigationApi.getNavigation()
        if (requestGeneration !== generation) return

        const menus = response?.menus
        positions.value = {
          sidebar: Array.isArray(menus?.sidebar) ? menus.sidebar : [],
          apps: Array.isArray(menus?.apps) ? menus.apps : [],
          quick_links: Array.isArray(menus?.quick_links) ? menus.quick_links : [],
          topbar: Array.isArray(menus?.topbar) ? menus.topbar : [],
        }
        isLoaded.value = true
      } catch (error) {
        if (requestGeneration === generation) {
          positions.value = { ...EMPTY_NAVIGATION }
          isLoaded.value = false
        }
        throw error
      } finally {
        if (requestGeneration === generation) {
          isLoading.value = false
          loadPromise = null
        }
      }
    })()

    return loadPromise
  }

  function setOfflineMode(): void {
    positions.value = { ...EMPTY_NAVIGATION }
    isLoaded.value = true
    isLoading.value = false
    isRoutesLoaded.value = true
    loadPromise = null
  }

  function setRoutesLoaded(value: boolean): void {
    isRoutesLoaded.value = value
  }

  function clear(): void {
    generation += 1
    positions.value = { ...EMPTY_NAVIGATION }
    isLoaded.value = false
    isLoading.value = false
    isRoutesLoaded.value = false
    loadPromise = null
  }

  function findByPath(path: string): DynamicMenu | undefined {
    const visit = (items: DynamicMenu[]): DynamicMenu | undefined => {
      for (const item of items) {
        if (item.path === path) return item
        const child = item.children?.length ? visit(item.children) : undefined
        if (child) return child
      }
      return undefined
    }

    return visit(positions.value.sidebar)
  }

  return {
    positions,
    sidebar: computed(() => positions.value.sidebar),
    visibleSidebar,
    visibleApps,
    visibleQuickLinks,
    isLoaded,
    isLoading,
    isRoutesLoaded,
    fetchNavigation,
    setRoutesLoaded,
    setOfflineMode,
    findByPath,
    clear,
  }
})
