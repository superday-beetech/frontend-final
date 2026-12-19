<script setup lang="ts">
const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
</script>

<template>
  <div class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
    <div class="min-w-0">
      <p class="text-sm font-medium text-slate-700 dark:text-slate-300">Menu Aktif</p>
      <p class="text-xs text-slate-400 dark:text-slate-500">
        {{ props.modelValue ? 'Tampil di menu navigasi.' : 'Disembunyikan dari menu.' }}
      </p>
    </div>

    <button
      type="button"
      role="switch"
      :aria-checked="props.modelValue"
      aria-label="Menu Aktif"
      class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
      :class="props.modelValue ? 'bg-primary-600' : 'bg-slate-300 dark:bg-slate-600'"
      @click="emit('update:modelValue', !props.modelValue)"
    >
      <span
        class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out"
        :class="props.modelValue ? 'translate-x-5' : 'translate-x-0'"
      />
    </button>
  </div>
</template>
