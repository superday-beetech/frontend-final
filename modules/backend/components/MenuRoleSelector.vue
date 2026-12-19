<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  roles: string[]
  modelValue: string[]
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string[]]
}>()

const selectedSet = computed(() => new Set(props.modelValue))

function toggle(role: string) {
  const set = new Set(props.modelValue)
  set.has(role) ? set.delete(role) : set.add(role)
  emit('update:modelValue', [...set])
}

function selectAll() {
  emit('update:modelValue', [...props.roles])
}

function clearAll() {
  emit('update:modelValue', [])
}
</script>

<template>
  <section aria-labelledby="role-selector-label">
    <div class="mb-2.5 flex items-center justify-between gap-2">
      <label id="role-selector-label" class="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300">Hak Akses Group</label>

      <div class="flex items-center gap-1.5">
        <span
          v-if="modelValue.length"
          class="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-primary-700 dark:bg-primary-500/10 dark:text-primary-400"
        >
          {{ modelValue.length }} dipilih
        </span>
        <button
          v-if="roles.length"
          type="button"
          class="rounded-md px-1.5 py-0.5 text-[10px] font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          @click="modelValue.length === roles.length ? clearAll() : selectAll()"
        >
          {{ modelValue.length === roles.length ? 'Kosongkan' : 'Pilih Semua' }}
        </button>
      </div>
    </div>

    <div
      v-if="roles.length === 0"
      class="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-center dark:border-slate-700 dark:bg-slate-800/40"
    >
      <p class="text-xs text-slate-400">Belum ada group tersedia.</p>
    </div>

    <div v-else class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      <button
        v-for="role in roles"
        :key="role"
        type="button"
        role="checkbox"
        :aria-checked="selectedSet.has(role)"
        class="group relative flex items-center gap-3 rounded-xl border p-3 text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
        :class="
          selectedSet.has(role)
            ? 'border-primary-500 bg-primary-50/70 shadow-sm shadow-primary-500/5 dark:border-primary-500/70 dark:bg-primary-500/10'
            : 'border-slate-200 bg-white hover:border-primary-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:border-primary-500/50 dark:hover:bg-slate-800'
        "
        @click="toggle(role)"
      >
        <span
          class="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all duration-200"
          :class="
            selectedSet.has(role)
              ? 'border-primary-600 bg-primary-600 text-white'
              : 'border-slate-300 bg-white text-transparent group-hover:border-primary-400 dark:border-slate-600 dark:bg-slate-900'
          "
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            class="h-3.5 w-3.5 transition-transform duration-200"
            :class="selectedSet.has(role) ? 'scale-100' : 'scale-50'"
          >
            <path d="M4.5 10.5L8 14L15.5 6.5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </span>

        <span
          class="min-w-0 truncate text-xs font-semibold transition-colors"
          :class="selectedSet.has(role) ? 'text-primary-700 dark:text-primary-300' : 'text-slate-600 dark:text-slate-300'"
        >
          {{ role }}
        </span>

        <span v-if="selectedSet.has(role)" class="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-primary-500" />
      </button>
    </div>
  </section>
</template>
