<script setup lang="ts">
defineProps<{
  modelValue: string
  busy: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()
</script>

<template>
  <div>
    <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Catatan</label>

    <textarea
      :value="modelValue"
      rows="2"
      :disabled="busy"
      class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      placeholder="Catatan penerimaan..."
      @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
    />
  </div>
</template>
