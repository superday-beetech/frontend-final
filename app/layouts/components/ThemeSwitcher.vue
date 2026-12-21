<script setup lang="ts">
import { useTheme, type Palette } from '@/shared/composables/useTheme'
// Tambahkan import ikon Flame
import { Sun, Moon, Sparkles, Flower2, Star, Snowflake, Flame, Cpu, Terminal, Ruler, PenTool, Monitor, Smartphone } from '@lucide/vue'

const { currentTheme, toggleTheme, currentPalette, setPalette, effectsEnabled, toggleEffects } = useTheme()

const THEMES = [
  { id: 'default', label: 'Default', color: 'bg-blue-500', icon: Sparkles },
  { id: 'sakura', label: 'Sakura', color: 'bg-pink-400', icon: Flower2 },
  { id: 'ramadan', label: 'Ramadan', color: 'bg-emerald-500', icon: Star },
  { id: 'neon', label: 'Neon', color: 'bg-cyan-500', icon: Sparkles },
  { id: 'natal', label: 'Natal', color: 'bg-red-500', icon: Snowflake },
  // Tambahan Naruto
  { id: 'naruto', label: 'Naruto', color: 'bg-orange-500', icon: Flame },
  { id: 'cyberpunk', label: 'Cyberpunk', color: 'bg-yellow-500', icon: Cpu },
  { id: 'terminal', label: 'Terminal', color: 'bg-green-500', icon: Terminal },
  { id: 'blueprint', label: 'Blueprint', color: 'bg-blue-600', icon: Ruler },
  { id: 'paper', label: 'Paper', color: 'bg-[#fdfbf7]', icon: PenTool },
  { id: 'win98', label: 'Windows 98', color: 'bg-[#000080]', icon: Monitor },
  { id: 'win2000', label: 'Windows 2000', color: 'bg-[#0a246a]', icon: Monitor },
  { id: 'linux', label: 'Linux', color: 'bg-[#E95420]', icon: Terminal },
  { id: 'android', label: 'Android', color: 'bg-[#34A853]', icon: Smartphone },
] as const
</script>

<template>
  <div class="flex flex-col gap-4 p-4 rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div>
        <h3 class="text-sm font-bold text-slate-800 dark:text-white">Tampilan Aplikasi</h3>
        <p class="text-[11px] text-slate-500">Sesuaikan tema dan efek visual.</p>
      </div>
      <button
        type="button"
        class="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        @click="toggleTheme"
        :title="currentTheme === 'dark' ? 'Beralih ke Terang' : 'Beralih ke Gelap'"
      >
        <Sun v-if="currentTheme === 'dark'" class="h-4 w-4" />
        <Moon v-else class="h-4 w-4" />
      </button>
    </div>

    <!-- Theme Swatches -->
    <div class="grid grid-cols-5 gap-2">
      <button
        v-for="theme in THEMES"
        :key="theme.id"
        type="button"
        class="group relative flex flex-col items-center gap-1.5 rounded-xl border-2 p-2 transition-all duration-200"
        :class="
          currentPalette === theme.id
            ? 'border-primary-500 bg-primary-50 dark:border-primary-500/50 dark:bg-primary-500/10'
            : 'border-transparent hover:border-slate-200 dark:hover:border-slate-700'
        "
        @click="setPalette(theme.id as Palette)"
      >
        <!-- Warna Preview -->
        <span class="flex h-8 w-8 items-center justify-center rounded-full text-white shadow-sm" :class="theme.color">
          <component :is="theme.icon" class="h-4 w-4" />
        </span>
        <span
          class="text-[10px] font-semibold"
          :class="currentPalette === theme.id ? 'text-primary-700 dark:text-primary-300' : 'text-slate-500'"
        >
          {{ theme.label }}
        </span>
      </button>
    </div>

    <!-- Divider -->
    <div class="border-t border-slate-100 dark:border-slate-800"></div>

    <!-- Effects Toggle -->
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <Sparkles class="h-4 w-4 text-slate-400" />
        <div>
          <p class="text-xs font-semibold text-slate-700 dark:text-slate-200">Efek Visual</p>
          <p class="text-[10px] text-slate-400">Partikel animasi di latar belakang.</p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        :aria-checked="effectsEnabled"
        class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
        :class="effectsEnabled ? 'bg-primary-600' : 'bg-slate-300 dark:bg-slate-600'"
        @click="toggleEffects"
      >
        <span
          class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg transition duration-200 ease-in-out"
          :class="effectsEnabled ? 'translate-x-5' : 'translate-x-0'"
        />
      </button>
    </div>
  </div>
</template>
