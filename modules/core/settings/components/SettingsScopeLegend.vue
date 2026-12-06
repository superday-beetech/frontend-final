<script setup lang="ts">
import { ref } from 'vue'
import { ChevronDown } from 'lucide-vue-next'

const legends = [
  { color: 'bg-violet-500', label: 'Unit', note: 'Prioritas tertinggi' },
  { color: 'bg-blue-500', label: 'Organization', note: 'Prioritas kedua' },
  { color: 'bg-slate-400', label: 'Global', note: 'Nilai bawaan' },
] as const

const open = ref(false)
</script>

<template>
  <div>
    <!-- Mobile: collapsible -->
    <button
      type="button"
      class="flex w-full items-center justify-between text-xs font-bold text-slate-700 lg:hidden"
      :aria-expanded="open"
      @click="open = !open"
    >
      Prioritas Nilai Efektif
      <ChevronDown class="h-4 w-4 text-slate-400 transition-transform" :class="{ 'rotate-180': open }" />
    </button>

    <div v-if="open" class="mt-3 space-y-2 lg:hidden">
      <div v-for="l in legends" :key="l.label" class="flex items-center gap-2">
        <span class="h-2.5 w-2.5 rounded-full" :class="l.color" />
        <span class="text-xs text-slate-600">{{ l.label }}</span>
        <span class="text-[10px] text-slate-400">{{ l.note }}</span>
      </div>
    </div>

    <!-- Desktop: selalu tampil -->
    <div class="hidden lg:block">
      <p class="mb-3 text-xs font-bold text-slate-700">Prioritas Nilai Efektif</p>
      <div class="space-y-2">
        <div v-for="l in legends" :key="l.label" class="flex items-center gap-2">
          <span class="h-2.5 w-2.5 rounded-full" :class="l.color" />
          <span class="text-xs text-slate-600">{{ l.label }}</span>
          <span class="text-[10px] text-slate-400">{{ l.note }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
