<script setup lang="ts">
import { Folder, Package, Ruler, Truck, Users } from '@lucide/vue'
import { masterMenus } from '../types/masterMenu'

const menuIcons: Record<string, typeof Package> = {
  product: Package,
  category: Folder,
  unit: Ruler,
  supplier: Truck,
  customer: Users,
}
</script>

<template>
  <section class="w-full space-y-5">
    <header class="space-y-1">
      <h1 class="text-xl font-semibold text-slate-900 dark:text-white">Data Master</h1>
      <p class="text-sm text-slate-500 dark:text-slate-400">
        Referensi utama yang digunakan bersama oleh proses operasional.
      </p>
    </header>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <article
        v-for="menu in masterMenus"
        :key="menu.key"
        class="rounded-xl border border-slate-200 bg-white p-4 transition-colors dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="flex items-start gap-3">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-700 dark:bg-primary-900/20 dark:text-primary-300">
            <component :is="menuIcons[menu.key] ?? Folder" class="h-5 w-5" aria-hidden="true" />
          </span>
          <div class="min-w-0">
            <h2 class="font-semibold text-slate-900 dark:text-white">{{ menu.label }}</h2>
            <p class="mt-1 text-sm leading-5 text-slate-500 dark:text-slate-400">{{ menu.desc }}</p>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>
