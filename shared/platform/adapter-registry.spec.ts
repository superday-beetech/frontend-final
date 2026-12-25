import { describe, expect, it } from 'vitest'
import { PlatformAdapterRegistry } from './adapter-registry'

describe('PlatformAdapterRegistry', () => {
  it('registers vendor-neutral runtime adapters', () => {
    const registry = new PlatformAdapterRegistry()
    registry.register({ id: 'custom.desktop', capabilities: ['printer.native', 'scanner.usb'] })
    expect(registry.get('custom.desktop')?.capabilities).toEqual(['printer.native', 'scanner.usb'])
  })

  it('rejects duplicate IDs and malformed capabilities', () => {
    const registry = new PlatformAdapterRegistry()
    registry.register({ id: 'runtime.one', capabilities: [] })
    expect(() => registry.register({ id: 'runtime.one', capabilities: [] })).toThrow(/already registered/)
    expect(() => registry.register({ id: 'runtime.two', capabilities: ['Bad Capability'] })).toThrow(/Invalid capability/)
  })

  it('requires explicit activation of a registered runtime', () => {
    const registry = new PlatformAdapterRegistry()
    expect(() => registry.activate('runtime.one')).toThrow(/unregistered/)
    registry.register({ id: 'runtime.one', capabilities: [] })
    registry.activate('runtime.one')
    expect(registry.getActiveRuntimeId()).toBe('runtime.one')
  })

  it('resolves only enabled adapters and effective capabilities', () => {
    const registry = new PlatformAdapterRegistry()
    registry.register({ id: 'web', capabilities: ['browser.camera', 'printer.system-dialog'] })
    expect(registry.resolve('web', { enabledRuntimeIds: ['desktop'] })).toBeNull()
    expect(registry.resolve('web', { disabledCapabilities: ['browser.camera'] }, ['browser.camera'])).toBeNull()
    expect(registry.resolve('web', { disabledCapabilities: ['browser.camera'] })?.availableCapabilities)
      .toEqual(['printer.system-dialog'])
  })

  it('disposer removes only its own registration', () => {
    const registry = new PlatformAdapterRegistry()
    const dispose = registry.register({ id: 'runtime.one', capabilities: [] })
    dispose()
    expect(registry.get('runtime.one')).toBeUndefined()
  })
})
