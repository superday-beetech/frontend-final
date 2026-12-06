<script setup lang="ts">
defineProps<{
  total: number
  categories: number
  scopeLabel: string
  scopeKind: string
}>()
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
    <span>
      <strong class="text-slate-700">{{ total }}</strong>
      total pengaturan
    </span>
    <span class="text-slate-300">·</span>
    <span>
      <strong class="text-slate-700">{{ categories }}</strong>
      kategori
    </span>
    <span class="text-slate-300">·</span>
    <span>
      scope
      <strong class="text-slate-700">{{ scopeKind }}</strong>
      <span class="text-slate-400">({{ scopeLabel }})</span>
    </span>
  </div>
</template>
