<script setup lang="ts">
defineProps<{
  title: string
  description: string
}>()
</script>

<template>
  <section class="space-y-4 p-4 sm:p-5">
    <header class="flex items-start gap-3">
      <div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
        <span class="text-lg font-bold">ACN</span>
      </div>
      <div class="min-w-0">
        <h2 class="text-base font-bold text-slate-900">{{ title }}</h2>
        <p class="mt-1 text-sm leading-relaxed text-slate-600">{{ description }}</p>
      </div>
    </header>
    <div class="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
      <p class="text-xs font-bold uppercase tracking-wide text-slate-500">Template menu — belum terhubung</p>
      <p class="mt-1 text-xs text-slate-600">Komponen dan navigasi awal sudah disediakan. Data dan aksi operasional akan dihubungkan saat halaman modul terkait dibuat.</p>
    </div>
  </section>
</template>
