<script setup lang="ts">
import AppSidebar from '@/app/layouts/components/AppSidebar.vue'
import AppTopbar from '@/app/layouts/components/AppTopbar.vue'
import AppFooter from '@/app/layouts/components/AppFooter.vue'
import QuickDrawer from '@/app/layouts/components/QuickDrawer.vue'
import FloatingChatButton from '@/app/layouts/components/FloatingChatButton.vue'
import { computed } from 'vue'
import { useSettingsStore } from '@/shared/stores/settings.store'
import { useTheme } from '@/shared/composables/useTheme'
import { useNavigationStore } from '@/app/navigation'
import { useLayoutPreference } from '@/app/layouts/useLayoutPreference'
import HorizontalMenuItem from '@/app/layouts/components/HorizontalMenuItem.vue'
const settings = useSettingsStore()
const { appSkin } = useTheme()
const navigation = useNavigationStore()
const { layout } = useLayoutPreference()
// Horizontal navigation is a single flow; sidebar divider records are intentionally excluded.
const horizontalMenus = computed(() => navigation.visibleSidebar.filter(menu => !menu.is_divider))
</script>

<template>
  <div
    class="main-layout flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-300"
    :data-app-skin="appSkin"
    :data-app-layout="layout"
  >
    <!-- Sidebar (Full / Mini / Mobile Drawer) -->
    <AppSidebar v-if="layout === 'vertical' || layout === 'compact' || layout === 'hybrid'" :compact="layout === 'compact'" :context-only="layout === 'hybrid'" />

    <!-- Right Content Wrapper -->
    <div class="relative z-0 flex min-h-0 min-w-0 flex-1 flex-col overflow-visible">
      <!-- Topbar / Navbar -->
      <AppTopbar />
      <nav v-if="layout === 'horizontal' || layout === 'hybrid' || layout === 'full-width'" class="layout-primary-nav relative z-[100] isolate flex shrink-0 flex-nowrap items-center gap-1 overflow-x-auto overflow-y-visible whitespace-nowrap border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900" aria-label="Navigasi utama">
        <HorizontalMenuItem v-for="menu in horizontalMenus" :key="menu.id" :item="menu" />
      </nav>

      <!-- Main Body Scroll Area -->
      <!-- Tambahkan pb-20 atau pb-24 agar konten paling bawah tidak tertutup tombol chat -->
      <main class="smooth-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <div :class="layout === 'full-width' ? 'w-full' : 'mx-auto max-w-7xl'">
          <RouterView v-slot="{ Component }">
            <Transition name="fade" mode="out-in">
              <component :is="Component" />
            </Transition>
          </RouterView>
        </div>
      </main>

      <!-- Footer -->
      <AppFooter />
    </div>

    <!-- Quick Drawer / Offcanvas Pengaturan & Tema (Modular dari parts/) -->
    <QuickDrawer />

    <!-- Floating Chat Bantuan Otomatis -->
    <FloatingChatButton v-if="settings.get('Setting.Chat', false)" />
  </div>
</template>
