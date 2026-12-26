import type { SettingField, SettingInputType, SettingType } from '../types/settings'

type ClassSettingFields = Record<string, SettingField>

const options = {
  mode: [
    { label: 'Ikuti sistem', value: 'system' },
    { label: 'Terang', value: 'light' },
    { label: 'Gelap', value: 'dark' },
  ],
  color: [
    { label: 'Biru', value: 'blue', color: '#2563eb' },
    { label: 'Indigo', value: 'indigo', color: '#4f46e5' },
    { label: 'Violet', value: 'violet', color: '#7c3aed' },
    { label: 'Emerald', value: 'emerald', color: '#059669' },
    { label: 'Teal', value: 'teal', color: '#0d9488' },
    { label: 'Amber', value: 'amber', color: '#d97706' },
    { label: 'Rose', value: 'rose', color: '#e11d48' },
    { label: 'Slate', value: 'slate', color: '#475569' },
  ],
  density: [
    { label: 'Nyaman', value: 'comfortable' },
    { label: 'Ringkas', value: 'compact' },
  ],
  motion: [
    { label: 'Aktif', value: 'true' },
    { label: 'Kurangi animasi', value: 'false' },
  ],
  posStyle: [
    { label: 'Modern', value: 'modern' },
    { label: 'POS Jadul / Klasik', value: 'classic' },
  ],
  appSkin: [
    { label: 'Default', value: 'default', color: '#2563eb' },
    { label: 'Sakura', value: 'sakura', color: '#ec4899' },
    { label: 'Ramadan', value: 'ramadan', color: '#0f766e' },
    { label: 'Neon', value: 'neon', color: '#a3e635' },
    { label: 'Natal', value: 'natal', color: '#b91c1c' },
    { label: 'Naruto', value: 'naruto', color: '#f97316' },
    { label: 'Terminal', value: 'terminal', color: '#22c55e' },
    { label: 'Blueprint', value: 'blueprint', color: '#38bdf8' },
    { label: 'Paper', value: 'paper', color: '#a16207' },
    { label: 'Windows 98', value: 'win98', color: '#008080' },
    { label: 'Windows 2000', value: 'win2000', color: '#316ac5' },
    { label: 'Linux', value: 'linux', color: '#d97706' },
    { label: 'Android', value: 'android', color: '#3ddc84' },
    { label: 'Retro Enterprise (Delphi Classic)', value: 'retro-enterprise', color: '#7c8794' },
  ],
} satisfies Record<string, NonNullable<SettingField['options']>>

export const SETTING_FIELDS: Record<string, ClassSettingFields> = {
  Theme: {
    mode: { input: 'radio', label: 'Mode tampilan', options: options.mode },
    color: { input: 'radio', label: 'Warna utama', options: options.color },
    density: { input: 'select', label: 'Kepadatan tampilan', options: options.density },
    motion: { input: 'radio', label: 'Efek gerakan', options: options.motion },
    posStyle: { input: 'radio', label: 'Tampilan kasir (POS)', options: options.posStyle },
    appSkin: { input: 'radio', label: 'Skin aplikasi', options: options.appSkin },
  },
  Platform: {
    runtimePolicy: {
      input: 'json',
      label: 'Kebijakan runtime dan capability',
      rows: 12,
    },
  },
}

export function getSettingField(className: string, property: string, dataType: SettingType): SettingField {
  const normalizedClass = className.split('\\').filter(Boolean).pop() ?? className
  const customField = SETTING_FIELDS[className]?.[property] ?? SETTING_FIELDS[normalizedClass]?.[property]
  if (customField) return customField

  const defaultInputs: Record<SettingType, SettingInputType> = {
    string: 'text',
    integer: 'number',
    float: 'number',
    boolean: 'switch',
    json: 'json',
  }

  return { input: defaultInputs[dataType], label: property }
}
