<script setup lang="ts">
import { SunMoon, MonitorCog } from '@lucide/vue'
import { useLayout } from '@/app/layouts/useLayout'
import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
import BaseThemeToggle from '@/shared/components/ui/primitives/BaseThemeToggle.vue'
import { useTheme, type AppSkin } from '@/shared/composables/useTheme'

const { isQuickDrawerOpen } = useLayout()
const { appSkin, setAppSkin } = useTheme()

function onSkinChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  setAppSkin(value === 'retro-enterprise' ? 'retro-enterprise' : 'modern')
}
</script>

<template>
  <BaseOffcanvas v-model="isQuickDrawerOpen" title="Panel Cepat & Pengaturan">
    <div class="space-y-6">
      <section class="space-y-3">
        <div class="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
          <SunMoon class="w-4 h-4 text-primary-600 dark:text-primary-400" />
          Tema Tampilan
        </div>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Atur mode terang atau gelap antarmuka. Preferensi ini tersimpan pada perangkat ini.
        </p>
        <BaseThemeToggle />
      </section>

      <hr class="border-slate-100 dark:border-slate-800" />

      <section class="space-y-3">
        <div class="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
          <MonitorCog class="w-4 h-4 text-primary-600 dark:text-primary-400" />
          Gaya Visual Aplikasi
        </div>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Pilih tampilan modern atau gaya desktop bisnis klasik untuk seluruh modul aplikasi.
        </p>
        <label class="block space-y-1.5">
          <span class="text-xs font-semibold text-slate-700 dark:text-slate-300">Skin aplikasi</span>
          <select
            :value="appSkin"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            @change="onSkinChange"
          >
            <option value="modern">Modern (Default)</option>
            <option value="retro-enterprise">Retro Enterprise — Delphi / VB Classic</option>
          </select>
        </label>
        <p class="text-[11px] text-slate-500 dark:text-slate-400">
          Berlaku untuk sidebar, header, halaman, form, tabel, dan dialog. Tidak mengubah tata letak atau fungsi modul.
        </p>
      </section>

      <hr class="border-slate-100 dark:border-slate-800" />

      <section class="space-y-2">
        <h4 class="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">Informasi Sesi Aktif</h4>
        <div class="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3.5 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
          <div class="flex justify-between"><span>Enterprise:</span><span class="font-semibold">PT ADI CAKRA NATA</span></div>
          <div class="flex justify-between"><span>Modul:</span><span class="font-semibold">POS & Apotek</span></div>
          <div class="flex justify-between"><span>Storage:</span><span class="font-semibold text-emerald-600">Local Storage</span></div>
        </div>
      </section>
    </div>
  </BaseOffcanvas>
</template>
