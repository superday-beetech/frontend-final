import { describe, expect, it } from 'vitest'
import { mergePlatformPolicies } from './policy'

describe('mergePlatformPolicies', () => {
  it('allows organization, unit, and workstation scopes only to narrow global runtime access', () => {
    expect(mergePlatformPolicies(
      { enabledRuntimeIds: ['web', 'tauri.desktop', 'custom.kiosk'] },
      {
        organization: { enabledRuntimeIds: ['web', 'tauri.desktop'] },
        unit: { enabledRuntimeIds: ['web'] },
        workstation: { enabledRuntimeIds: ['tauri.desktop', 'web'] },
      },
    ).enabledRuntimeIds).toEqual(['web'])
  })

  it('combines disabled and required capabilities across scopes', () => {
    expect(mergePlatformPolicies(
      { enabledRuntimeIds: ['web'], requiredCapabilities: ['auth.session'] },
      {
        organization: { disabledCapabilities: ['printer.native'] },
        unit: { requiredCapabilities: ['scanner.usb'] },
      },
    )).toEqual({
      enabledRuntimeIds: ['web'],
      disabledCapabilities: ['printer.native'],
      requiredCapabilities: ['auth.session', 'scanner.usb'],
    })
  })
})
