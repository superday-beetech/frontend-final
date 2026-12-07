<script setup lang="ts">
import { Save } from 'lucide-vue-next'

import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'

defineProps<{
  isBusy: boolean
  isEdit: boolean
  canSubmit: boolean
}>()

const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <div class="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
    <BaseButton type="button" variant="secondary" :disabled="isBusy" @click="emit('close')">Batal</BaseButton>

    <BaseButton type="submit" :disabled="!canSubmit">
      <span v-if="isBusy" class="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
      <Save v-else class="h-4 w-4" />

      {{ isBusy ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Simpan Purchase Order' }}
    </BaseButton>
  </div>
</template>
