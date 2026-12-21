<script setup lang="ts">
import BaseToastContainer from '@/shared/components/ui/feedback/BaseToastContainer.vue'
import BaseConfirmDialog from '@/shared/components/ui/feedback/BaseConfirmDialog.vue'
import ModalHost from '@/shared/components/ui/overlay/BaseModalHost.vue'
import { useTheme } from '@/shared/composables/useTheme'

// Apply saved global appearance before rendering routed screens.
useTheme()
</script>

<template>
  <RouterView />

  <ModalHost />

  <BaseToastContainer />
  <BaseConfirmDialog />
</template>
