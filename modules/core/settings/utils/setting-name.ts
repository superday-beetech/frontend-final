// utils/setting-name.ts
export const SETTING_NAME_PATTERN = /^[a-zA-Z0-9_.-]{1,128}$/

export function validateSettingName(name: string): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Nama setting wajib diisi.'
  if (!SETTING_NAME_PATTERN.test(trimmed)) {
    return 'Nama setting hanya boleh berisi huruf, angka, titik, garis bawah, dan tanda hubung.'
  }
  return null
}
