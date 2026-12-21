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
  layout: [
    { label: 'Sidebar vertikal', value: 'vertical' },
    { label: 'Horizontal', value: 'horizontal' },
  ],
  sidebar: [
    { label: 'Standar', value: 'default' },
    { label: 'Ringkas', value: 'compact' },
    { label: 'Ikon saja', value: 'icon' },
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
} satisfies Record<string, NonNullable<SettingField['options']>>

export const SETTING_FIELDS: Record<string, ClassSettingFields> = {
  Theme: {
    mode: { input: 'radio', label: 'Mode tampilan', options: options.mode },
    color: { input: 'radio', label: 'Warna utama', options: options.color },
    layout: { input: 'select', label: 'Tata letak aplikasi', options: options.layout },
    sidebar: { input: 'select', label: 'Gaya sidebar', options: options.sidebar },
    density: { input: 'select', label: 'Kepadatan tampilan', options: options.density },
    motion: { input: 'radio', label: 'Efek gerakan', options: options.motion },
    posStyle: { input: 'radio', label: 'Tampilan kasir (POS)', options: options.posStyle },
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
