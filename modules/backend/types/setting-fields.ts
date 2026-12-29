import type { SettingField, SettingInputType, SettingType } from './settings'

const DEFAULT_INPUTS: Record<SettingType, SettingInputType> = {
  string: 'text',
  integer: 'number',
  float: 'number',
  boolean: 'switch',
  json: 'json',
}

/**
 * Prefer field metadata returned by the global settings API.
 * This file only contains safe rendering defaults; option lists and labels
 * belong to the persisted settings definition, not frontend source.
 */
export function getSettingField(
  _className: string,
  property: string,
  dataType: SettingType,
  persistedField?: SettingField | null,
): SettingField {
  if (persistedField) {
    return {
      ...persistedField,
      label: persistedField.label?.trim() || property,
    }
  }

  return {
    input: DEFAULT_INPUTS[dataType],
    label: property,
  }
}
