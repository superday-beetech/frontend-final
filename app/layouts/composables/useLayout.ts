import { ref, shallowRef, type Component } from 'vue'
import { STORAGE_KEYS, safeStorage } from '@/core/storage'

// State Sidebar
const isSidebarMini = ref(safeStorage.get(STORAGE_KEYS.sidebarMini) === 'true')
const isMobileSidebarOpen = ref(false)

// State Quick Drawer (Universal)
const isQuickDrawerOpen = ref(false)
const drawerTitle = ref('Panel Cepat')
const drawerComponent = shallowRef<Component | null>(null)
const drawerProps = ref<Record<string, any>>({})

export function useLayout() {
  function toggleSidebarMini() {
    isSidebarMini.value = !isSidebarMini.value
    safeStorage.set(STORAGE_KEYS.sidebarMini, String(isSidebarMini.value))
  }

  function toggleMobileSidebar() {
    isMobileSidebarOpen.value = !isMobileSidebarOpen.value
  }

  function closeMobileSidebar() {
    isMobileSidebarOpen.value = false
  }

  /**
   * 🟢 Fungsi Universal untuk membuka QuickDrawer
   * @param options.title Judul header drawer
   * @param options.component Komponen Vue yang akan dirender
   * @param options.props Props yang akan dikirim ke komponen
   */
  function openDrawer(options: { title: string; component: Component; props?: Record<string, any> }) {
    drawerTitle.value = options.title
    drawerComponent.value = options.component
    drawerProps.value = options.props || {}
    isQuickDrawerOpen.value = true
  }

  /**
   * 🟢 Fungsi menutup QuickDrawer
   */
  function closeDrawer() {
    isQuickDrawerOpen.value = false
    // Delay agar animasi tutup selesai sebelum konten di-reset
    setTimeout(() => {
      drawerComponent.value = null
      drawerProps.value = {}
      drawerTitle.value = 'Panel Cepat'
    }, 300)
  }

  return {
    // Sidebar
    isSidebarMini,
    isMobileSidebarOpen,
    toggleSidebarMini,
    toggleMobileSidebar,
    closeMobileSidebar,

    // Quick Drawer (Universal)
    isQuickDrawerOpen,
    drawerTitle,
    drawerComponent,
    drawerProps,
    openDrawer,
    closeDrawer,
  }
}
