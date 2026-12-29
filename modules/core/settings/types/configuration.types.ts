/**
 * Canonical configuration contracts shared by backend settings and
 * organization/unit settings screens.
 */

export type ConfigurationValueType = 'string' | 'integer' | 'float' | 'boolean' | 'json'

export type ConfigurationScope = 'global' | 'organization' | 'unit'

export type OrganizationSettingScope = Exclude<ConfigurationScope, 'global'>

export type OrganizationSettingInputType =
  | 'input'
  | 'textarea'
  | 'radio'
  | 'checkbox'
  | 'dropdown'
  | 'timezones'
  | 'file'
