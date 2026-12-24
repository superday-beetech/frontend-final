<script setup lang="ts">
import { useTheme, APP_SKINS, type AppSkin } from '@/shared/composables/useTheme'
import { Sun, Moon, Sparkles, Flower2, Star, Snowflake, Flame, Cpu, Terminal, Ruler, PenTool, Monitor, Smartphone, Palette } from '@lucide/vue'

const { currentTheme, toggleTheme, appSkin, setAppSkin } = useTheme()

const SKIN_LABELS: Record<AppSkin, string> = {
  default: 'Default',
  sakura: 'Sakura',
  ramadan: 'Ramadan',
  neon: 'Neon',
  natal: 'Natal',
  naruto: 'Naruto',
  terminal: 'Terminal',
  blueprint: 'Blueprint',
  paper: 'Paper',
  win98: 'Windows 98',
  win2000: 'Windows 2000',
  linux: 'Linux',
  android: 'Android',
  'retro-enterprise': 'Retro Enterprise',
}
const SKIN_COLORS: Record<AppSkin, string> = {
  default: 'bg-blue-500',
  sakura: 'bg-pink-400',
  ramadan: 'bg-emerald-500',
  neon: 'bg-cyan-500',
  natal: 'bg-red-500',
  naruto: 'bg-orange-500',
  terminal: 'bg-green-600',
  blueprint: 'bg-blue-700',
  paper: 'bg-amber-100',
  win98: 'bg-[#000080]',
  win2000: 'bg-[#0a246a]',
  linux: 'bg-[#E95420]',
  android: 'bg-[#34A853]',
  'retro-enterprise': 'bg-slate-700',
}
</script>

<template>
  <section class="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <div class="flex items-center justify-between gap-3">
      <div>
        <h3 class="text-sm font-bold text-slate-800 dark:text-white">Tampilan Aplikasi</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400">Mode warna dan gaya visual antarmuka.</p>
      </div>
      <button type="button" class="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300" @click="toggleTheme" :title="currentTheme === 'dark' ? 'Beralih ke Terang' : 'Beralih ke Gelap'">
        <Sun v-if="currentTheme === 'dark'" class="h-4 w-4" />
        <Moon v-else class="h-4 w-4" />
      </button>
    </div>
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <button v-for="skin in APP_SKINS" :key="skin" type="button" class="flex min-w-0 items-center gap-2 rounded-xl border p-2 text-left transition" :class="appSkin === skin ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/30' : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'" :aria-pressed="appSkin === skin" @click="setAppSkin(skin as AppSkin)">
        <span class="h-6 w-6 shrink-0 rounded-lg border border-black/10" :class="SKIN_COLORS[skin]" aria-hidden="true" />
        <span class="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">{{ SKIN_LABELS[skin] }}</span>
      </button>
    </div>
  </section>
</template>
