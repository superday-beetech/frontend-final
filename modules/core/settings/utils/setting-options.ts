export interface SettingOption {
  value: string
  label: string
}

/** Cache by string — WeakMap tidak cocok untuk key primitif. */
const cache = new Map<string, SettingOption[]>()

const SEPARATOR = /\s*[|:]{1,2}\s*/ // dukung "|" dan "::"

export function parseOptions(options: string | null | undefined): SettingOption[] {
  if (!options) return []

  const hit = cache.get(options)
  if (hit) return hit

  const seen = new Set<string>()

  const parsed = String(options)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map<SettingOption>((line) => {
      const sep = line.search(SEPARATOR)
      if (sep < 0) return { value: line, label: line }
      const value = line.slice(0, sep).trim()
      const label = line.slice(sep).replace(SEPARATOR, '').trim()
      return { value, label: label || value }
    })
    .filter((o) => {
      if (o.value === '' || seen.has(o.value)) return false
      seen.add(o.value)
      return true
    })

  cache.set(options, parsed)
  return parsed
}
