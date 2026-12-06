import type { OrganizationSettingInputType } from '../types/organization-settings.types'

const VALID_INPUT_TYPES: readonly OrganizationSettingInputType[] = [
  'input',
  'textarea',
  'radio',
  'checkbox',
  'dropdown',
  'timezones',
  'file',
]

/** Alias dari data lama → tipe kanonik. */
const INPUT_TYPE_ALIASES: Record<string, OrganizationSettingInputType> = {
  text: 'input',
  string: 'input',
  number: 'input',
  select: 'dropdown',
  multiselect: 'dropdown',
  timezone: 'timezones',
}

/** Nilai boolean-like yang dianggap "true". */
const TRUTHY = new Set(['1', 'true', 'ya', 'on', 'yes'])
const FALSY = new Set(['0', 'false', 'tidak', 'off', 'no'])

/* ---------------- public API ---------------- */

export function valueAsText(value: string | null | undefined): string {
  return value ?? ''
}

export function isCheckedValue(value: string | null | undefined): boolean {
  return TRUTHY.has((value ?? '').trim().toLowerCase())
}

export function getInputType(item: { input_type?: OrganizationSettingInputType | string | null }): OrganizationSettingInputType {
  const type = item.input_type?.trim().toLowerCase() ?? ''

  if (VALID_INPUT_TYPES.includes(type as OrganizationSettingInputType)) {
    return type as OrganizationSettingInputType
  }

  return INPUT_TYPE_ALIASES[type] ?? 'input'
}

/**
 * Normalisasi nilai sesuai tipe input.
 * Kontrak `OrganizationSetting.value` adalah string, jadi return selalu string.
 */
export function normalizeValueForInputType(inputType: OrganizationSettingInputType, raw: string | null | undefined): string {
  if (inputType === 'checkbox') {
    return isCheckedValue(raw) ? 'true' : 'false'
  }
  return raw ?? ''
}

/**
 * Normalisasi untuk perbandingan nilai (radio/select).
 * TIDAK memotong delimiter — pemisahan value|label dilakukan di `parseOptions`.
 */
export function normalizeForCompare(value: string | null | undefined): string {
  const v = (value ?? '').trim().toLowerCase()
  if (TRUTHY.has(v)) return 'true'
  if (FALSY.has(v)) return 'false'
  return v
}
