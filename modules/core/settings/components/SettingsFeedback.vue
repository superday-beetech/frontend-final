<script setup lang="ts">
import { Check, CircleHelp, X } from 'lucide-vue-next'

defineProps<{
  error?: string
  success?: string
}>()

const emit = defineEmits<{
  (e: 'dismiss-error'): void
  (e: 'dismiss-success'): void
}>()
</script>

<template>
  <div v-if="error" role="alert" class="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
    <CircleHelp class="mt-0.5 h-4 w-4 shrink-0" />
    <p class="flex-1">{{ error }}</p>
    <button type="button" class="text-rose-500 hover:text-rose-700" aria-label="Tutup pesan error" @click="emit('dismiss-error')">
      <X class="h-4 w-4" />
    </button>
  </div>

  <div
    v-if="success"
    role="status"
    class="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
  >
    <Check class="mt-0.5 h-4 w-4 shrink-0" />
    <p class="flex-1">{{ success }}</p>
    <button type="button" class="text-emerald-500 hover:text-emerald-700" aria-label="Tutup pesan sukses" @click="emit('dismiss-success')">
      <X class="h-4 w-4" />
    </button>
  </div>
</template>
