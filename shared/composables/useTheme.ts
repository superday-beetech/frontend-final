import { computed, ref, watch } from 'vue'
import { STORAGE_KEYS, safeStorage } from '@/core/storage'
import { useSettingsStore } from '@/shared/stores/settings.store'

export type ThemeMode = 'light' | 'dark' | 'system'
type EffectiveTheme = 'light' | 'dark'

function normalizeMode(value: unknown): ThemeMode | null {
  return value === 'light' || value === 'dark' || value === 'system' ? value : null
}

const THEME_COLORS: Record<string, string> = {
  blue: '#2563eb', indigo: '#4f46e5', violet: '#7c3aed', emerald: '#059669',
  teal: '#0d9488', amber: '#d97706', rose: '#e11d48', slate: '#475569',
}

function resolveColor(value: unknown): string | null {
  const candidate = String(value ?? '').trim().toLowerCase()
  if (candidate === 'blue' || candidate === '') return null
  if (THEME_COLORS[candidate]) return THEME_COLORS[candidate]
  return /^#[0-9a-f]{6}$/i.test(candidate) ? candidate : null
}

function readInitialMode(): ThemeMode {
  return normalizeMode(safeStorage.get(STORAGE_KEYS.theme)) ?? 'system'
}

export const APP_SKINS = [
  'default', 'sakura', 'ramadan', 'neon', 'natal', 'naruto', 'terminal',
  'blueprint', 'paper', 'win98', 'win2000', 'linux', 'android', 'retro-enterprise',
] as const
export type AppSkin = (typeof APP_SKINS)[number]

function normalizeAppSkin(value: unknown): AppSkin {
  return APP_SKINS.includes(value as AppSkin) ? value as AppSkin : 'default'
}

const skinPreference = ref<AppSkin>(normalizeAppSkin(safeStorage.get(STORAGE_KEYS.appSkin)))

const preference = ref<ThemeMode>(readInitialMode())
const systemDark = ref(false)
const mediaQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-color-scheme: dark)')
  : null

if (mediaQuery) {
  systemDark.value = mediaQuery.matches
  mediaQuery.addEventListener?.('change', (event) => {
    systemDark.value = event.matches
  })
}

const currentTheme = computed<EffectiveTheme>(() => {
  if (preference.value === 'system') return systemDark.value ? 'dark' : 'light'
  return preference.value
})

let appearanceInitialized = false
let configuredModeApplied = false

function applyAppearance(settings: ReturnType<typeof useSettingsStore>): void {
  const root = document.documentElement
  if (settings.initialized && !configuredModeApplied) {
    const configuredMode = normalizeMode(settings.get('Theme.mode', preference.value))
    if (configuredMode) preference.value = configuredMode
    configuredModeApplied = true
    safeStorage.set(STORAGE_KEYS.theme, preference.value)
  }

  root.classList.toggle('dark', currentTheme.value === 'dark')
  root.style.colorScheme = currentTheme.value
  // Skin accent is the default; an explicitly chosen custom accent remains supported.
  const customAccent = resolveColor(settings.get('Theme.color', 'blue'))
  if (customAccent) root.style.setProperty('--acn-primary', customAccent)
  else root.style.removeProperty('--acn-primary')
  root.dataset.density = String(settings.get('Theme.density', 'comfortable'))
  const motionSetting = settings.get<unknown>('Theme.motion', true)
  root.dataset.motion = motionSetting === false || motionSetting === 'false' || motionSetting === 0 || motionSetting === '0' ? 'reduced' : 'full'
  root.dataset.posStyle = String(settings.get('Theme.posStyle', 'modern'))
  const configuredSkin = settings.get<unknown>('Theme.appSkin', skinPreference.value)
  const appSkin = normalizeAppSkin(configuredSkin)
  skinPreference.value = appSkin
  root.dataset.appSkin = appSkin
}

export function useTheme() {
  const settings = useSettingsStore()

  if (!appearanceInitialized && typeof document !== 'undefined') {
    appearanceInitialized = true
    applyAppearance(settings)
    void settings.initialize().catch(() => undefined)
    watch(
      () => settings.values,
      () => applyAppearance(settings),
      { deep: true, flush: 'post' },
    )
    watch(skinPreference, (skin) => {
      document.documentElement.dataset.appSkin = skin
      safeStorage.set(STORAGE_KEYS.appSkin, skin)
    }, { immediate: true })
    watch(currentTheme, (mode) => {
      document.documentElement.classList.toggle('dark', mode === 'dark')
      document.documentElement.style.colorScheme = mode
    }, { immediate: true })
  }

  function setTheme(mode: ThemeMode): void {
    preference.value = mode
    safeStorage.set(STORAGE_KEYS.theme, mode)
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', currentTheme.value === 'dark')
      document.documentElement.style.colorScheme = currentTheme.value
    }
  }

  function setAppSkin(skin: AppSkin): void {
    skinPreference.value = skin
  }

  function toggleTheme(): void {
    setTheme(currentTheme.value === 'dark' ? 'light' : 'dark')
  }

  return { currentTheme, preference, appSkin: skinPreference, setAppSkin, setTheme, toggleTheme }
}
