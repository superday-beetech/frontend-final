<script setup lang="ts">
import AppSidebar from '@/app/layouts/components/AppSidebar.vue'
import AppTopbar from '@/app/layouts/components/AppTopbar.vue'
import AppFooter from '@/app/layouts/components/AppFooter.vue'
import QuickDrawer from '@/app/layouts/components/QuickDrawer.vue'
import FloatingChatButton from '@/app/layouts/components/FloatingChatButton.vue'
import { useSettingsStore } from '@/shared/stores/settings.store'
import { useTheme } from '@/shared/composables/useTheme'
import { useNavigationStore } from '@/modules/navigation'
import { useLayoutPreference } from '@/app/layouts/useLayoutPreference'
const settings = useSettingsStore()
const { appSkin } = useTheme()
const navigation = useNavigationStore()
const { layout } = useLayoutPreference()
</script>

<template>
  <div
    class="main-layout flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-300"
    :data-app-skin="appSkin"
    :data-app-layout="layout"
  >
    <!-- Sidebar (Full / Mini / Mobile Drawer) -->
    <AppSidebar v-if="layout === 'vertical' || layout === 'compact' || layout === 'hybrid'" :compact="layout === 'compact'" />

    <!-- Right Content Wrapper -->
    <div class="flex flex-1 flex-col overflow-hidden min-w-0">
      <!-- Topbar / Navbar -->
      <AppTopbar />
      <nav v-if="layout === 'horizontal' || layout === 'hybrid' || layout === 'full-width'" class="layout-primary-nav flex shrink-0 items-center gap-1 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900" aria-label="Navigasi utama">
        <RouterLink v-for="menu in navigation.visibleSidebar.filter(item => !item.is_divider && item.path)" :key="menu.id" :to="menu.path" class="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800">
          {{ menu.title }}
        </RouterLink>
      </nav>

      <!-- Main Body Scroll Area -->
      <!-- Tambahkan pb-20 atau pb-24 agar konten paling bawah tidak tertutup tombol chat -->
      <main class="smooth-scroll flex-1 p-4 sm:p-6 overflow-y-auto">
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
