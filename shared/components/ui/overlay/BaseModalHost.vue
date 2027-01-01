<script setup lang="ts">
import { computed, unref } from 'vue'

import { useModal } from '@/shared/composables/useModal'
import BaseModal from './BaseModal.vue'

const { state, close, setBusy, handleSelect } = useModal()

const resolvedProps = computed<Record<string, unknown>>(() => {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(state.props)) {
    const resolved = unref(value)
    if (resolved !== undefined) result[key] = resolved
  }
  return result
})

async function onSelect(value?: unknown): Promise<void> {
  if (state.busy) return

  setBusy(true)
  try {
    await handleSelect(value)
  } finally {
    // The callback may close the modal; setBusy is safe after close as well.
    setBusy(false)
  }
}
</script>

<template>
  <BaseModal
    :open="state.open"
    :title="state.title"
    :description="state.description"
    :max-width="state.maxWidth"
    :centered="state.centered"
    :scrollable="state.scrollable"
    :close-on-backdrop="state.closeOnBackdrop"
    :close-on-escape="state.closeOnEscape"
    :busy="state.busy"
    @close="close"
  >
    <component :is="state.component" v-if="state.component" v-bind="resolvedProps" :busy="state.busy" @select="onSelect" @close="close" />
  </BaseModal>
</template>
