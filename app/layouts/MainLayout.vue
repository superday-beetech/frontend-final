<script setup lang="ts">
import { computed } from 'vue'
import AppSidebar from '@/app/layouts/components/AppSidebar.vue'
import AppTopbar from '@/app/layouts/components/AppTopbar.vue'
import AppFooter from '@/app/layouts/components/AppFooter.vue'
import QuickDrawer from '@/app/layouts/components/QuickDrawer.vue'
import FloatingChatButton from '@/app/layouts/components/FloatingChatButton.vue'
import HorizontalNavItem from '@/app/layouts/components/HorizontalNavItem.vue'
import { useSettingsStore } from '@/shared/stores/settings.store'
import { useTheme } from '@/shared/composables/useTheme'
import { useNavigationStore } from '@/app/navigation'
import { useLayoutPreference } from '@/app/layouts/composables/useLayoutPreference'

const settings = useSettingsStore()
const { appSkin } = useTheme()
const navigation = useNavigationStore()
const { layout } = useLayoutPreference()

const showSidebar = computed(() => ['vertical', 'compact', 'hybrid'].includes(layout.value))
const showHorizontalNav = computed(() => ['horizontal', 'hybrid', 'full-width'].includes(layout.value))

// const horizontalMenus = computed(() => navigation.visibleSidebar.filter((menu) => !menu.is_divider))
const horizontalMenus = computed(() =>
  navigation.visibleSidebar.filter(
    (menu) => !(menu.is_divider === true || ['1', 'true'].includes(String(menu.is_divider).toLowerCase()) || (menu as typeof menu & { url?: string | null }).url === 'divider')
  )
)
</script>

<template>
  <div
    class="main-layout flex h-screen overflow-hidden bg-slate-50 text-slate-800 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100"
    :data-app-skin="appSkin"
    :data-app-layout="layout"
  >
    <AppSidebar v-if="showSidebar" :compact="layout === 'compact'" :context-only="layout === 'hybrid'" />

    <div class="relative z-0 flex min-h-0 min-w-0 flex-1 flex-col overflow-visible">
      <AppTopbar />

      <nav
        v-if="showHorizontalNav"
        class="layout-primary-nav relative isolate z-50 flex shrink-0 flex-nowrap items-center gap-1 overflow-x-auto overflow-y-visible whitespace-nowrap border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900"
        aria-label="Navigasi utama"
      >
        <HorizontalNavItem v-for="menu in horizontalMenus" :key="menu.id" :item="menu" :branch-id="String(menu.id)" />
      </nav>

      <main class="smooth-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <div :class="layout === 'full-width' ? 'w-full' : 'mx-auto max-w-7xl'">
          <RouterView v-slot="{ Component }">
            <Transition name="fade" mode="out-in">
              <component :is="Component" />
            </Transition>
          </RouterView>
        </div>
      </main>

      <AppFooter />
    </div>

    <QuickDrawer />
    <FloatingChatButton v-if="settings.get('Setting.Chat', false)" />
  </div>
</template>
