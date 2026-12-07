<script setup lang="ts">
type NumberMode = 'auto' | 'manual'

defineProps<{
  mode: NumberMode
  receiptNumber: string
  busy: boolean
  loading: boolean
  error: string
}>()

const emit = defineEmits<{
  'update:receiptNumber': [value: string]
  'set-mode': [mode: NumberMode]
  retry: []
}>()
</script>

<template>
  <div>
    <label class="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
      Nomor Penerimaan
      <span class="text-rose-600">*</span>
    </label>

    <div class="mb-2 flex gap-2">
      <button
        type="button"
        class="rounded-lg px-3 py-2 text-sm font-medium transition"
        :class="
          mode === 'auto'
            ? 'bg-primary-600 text-white'
            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
        "
        :disabled="busy"
        @click="emit('set-mode', 'auto')"
      >
        Otomatis
      </button>

      <button
        type="button"
        class="rounded-lg px-3 py-2 text-sm font-medium transition"
        :class="
          mode === 'manual'
            ? 'bg-primary-600 text-white'
            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
        "
        :disabled="busy"
        @click="emit('set-mode', 'manual')"
      >
        Manual
      </button>
    </div>

    <div class="relative">
      <input
        :value="receiptNumber"
        type="text"
        maxlength="50"
        autocomplete="off"
        :disabled="busy || mode === 'auto' || loading"
        :placeholder="mode === 'auto' ? 'Nomor otomatis' : 'Masukkan nomor penerimaan'"
        class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800"
        @input="emit('update:receiptNumber', ($event.target as HTMLInputElement).value)"
      />

      <span v-if="loading" class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">Memuat...</span>
    </div>

    <p v-if="mode === 'auto' && !error && !loading && receiptNumber" class="mt-1 text-xs text-slate-500">
      Nomor ini merupakan preview. Nomor final dialokasikan backend ketika disimpan.
    </p>

    <div
      v-if="error"
      class="mt-2 flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-900/20 dark:text-rose-300"
    >
      <span>{{ error }}</span>

      <button type="button" class="shrink-0 font-medium underline" :disabled="busy || loading" @click="emit('retry')">Coba lagi</button>
    </div>
  </div>
</template>
