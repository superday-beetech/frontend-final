<script setup lang="ts">
import { SunMoon } from '@lucide/vue'
import { useLayout } from '@/app/layouts/composables/useLayout'
import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
import BaseThemeToggle from '@/shared/components/ui/primitives/BaseThemeToggle.vue'
import { useLayoutPreference, type AppLayout } from '@/app/layouts/composables/useLayoutPreference'

const { isQuickDrawerOpen } = useLayout()
const { layout, setLayout } = useLayoutPreference()
const layoutOptions: { value: AppLayout; label: string; description: string }[] = [
  { value: 'vertical', label: 'Vertical', description: 'Sidebar kiri dan topbar — tampilan standar.' },
  { value: 'horizontal', label: 'Horizontal', description: 'Navigasi utama berada di bawah topbar.' },
  { value: 'compact', label: 'Compact', description: 'Sidebar ringkas berupa ikon.' },
  { value: 'hybrid', label: 'Hybrid', description: 'Navigasi utama dan sidebar kontekstual.' },
  { value: 'full-width', label: 'Full width', description: 'Tanpa sidebar, konten lebih lebar.' },
]
</script>

<template>
  <!-- Gunakan v-model:modelValue atau v-model langsung -->
  <BaseOffcanvas v-model="isQuickDrawerOpen" title="Panel Cepat & Pengaturan">
    <div class="space-y-6">
      <!-- Pengaturan Tema (Dark / Light Mode) -->
      <div class="space-y-3">
        <div class="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
          <SunMoon class="w-4 h-4 text-primary-600 dark:text-primary-400" />
          Tema Tampilan
        </div>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Ubah mode tampilan antarmuka Cakra Enterprise. Preferensi disimpan di perangkat ini dan mengikuti pengaturan sistem bila belum
          dipilih.
        </p>
        <div class="pt-1">
          <BaseThemeToggle />
        </div>
      </div>

      <hr class="border-slate-100 dark:border-slate-800" />

      <section class="space-y-3">
        <div class="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">Layout aplikasi</div>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Atur susunan navigasi secara terpisah dari skin. Pilihan ini disimpan pada perangkat ini.
        </p>
        <div class="space-y-2">
          <button
            v-for="option in layoutOptions"
            :key="option.value"
            type="button"
            @click="setLayout(option.value)"
            class="flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition-colors"
            :class="
              layout === option.value
                ? 'border-primary-500 bg-primary-50/70 dark:bg-primary-950/30'
                : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60'
            "
          >
            <span>
              <span class="block text-sm font-semibold text-slate-800 dark:text-slate-100">{{ option.label }}</span>
              <span class="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">{{ option.description }}</span>
            </span>
            <span v-if="layout === option.value" class="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary-600" aria-label="Aktif" />
          </button>
        </div>
      </section>

      <hr class="border-slate-100 dark:border-slate-800" />

      <!-- Informasi Sesi Aktif -->
      <div class="space-y-2">
        <h4 class="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">Informasi Sesi Aktif</h4>
        <div
          class="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3.5 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs text-slate-600 dark:text-slate-300"
        >
          <div class="flex justify-between">
            <span>Enterprise:</span>
            <span class="font-semibold">PT ADI CAKRA NATA</span>
          </div>
          <div class="flex justify-between">
            <span>Modul:</span>
            <span class="font-semibold">POS & Apotek</span>
          </div>
          <div class="flex justify-between">
            <span>Storage:</span>
            <span class="font-semibold text-emerald-600">Local Storage</span>
          </div>
        </div>
      </div>
    </div>
  </BaseOffcanvas>
</template>
