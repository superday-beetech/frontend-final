<script setup lang="ts">
import QuickDrawer from '@/app/layouts/components/QuickDrawer.vue'
import FloatingChatButton from '@/app/layouts/components/FloatingChatButton.vue'
import ToastContainer from '@/shared/components/ui/feedback/BaseToastContainer.vue' // sesuaikan dengan lokasi komponen
import { useSettingsStore } from '@/shared/stores/settings.store'

const settings = useSettingsStore()
</script>

<template>
  <div
    class="pos-layout fixed inset-0 overflow-hidden bg-slate-50 text-slate-800 dark:bg-slate-950 dark:text-slate-100"
    :data-pos-style="settings.get('Theme.posStyle', 'modern')"
  >
    <RouterView v-slot="{ Component }">
      <Transition name="fade" mode="out-in">
        <component :is="Component" />
      </Transition>
    </RouterView>

    <QuickDrawer />

    <FloatingChatButton v-if="settings.get('Setting.Chat', false)" />

    <ToastContainer />
  </div>
</template>
