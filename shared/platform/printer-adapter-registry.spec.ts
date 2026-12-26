import { describe, expect, it } from 'vitest'
import { PrinterAdapterRegistry } from './printer-adapter-registry'

const driver = (id: string) => ({
  id,
  label: id,
  description: 'test driver',
  protocols: ['html', 'pdf'] as const,
  detect: async () => [],
  printHtml: async () => undefined,
  printPdf: async () => undefined,
})

describe('PrinterAdapterRegistry', () => {
  it('accepts vendor-neutral adapter IDs', () => {
    const registry = new PrinterAdapterRegistry()
    registry.register(driver('custom.desktop.v2'))
    expect(registry.get('custom.desktop.v2')?.id).toBe('custom.desktop.v2')
  })

  it('rejects duplicate and invalid identifiers', () => {
    const registry = new PrinterAdapterRegistry()
    registry.register(driver('custom.desktop'))
    expect(() => registry.register(driver('custom.desktop'))).toThrow(/already registered/)
    expect(() => registry.register(driver('Invalid Adapter'))).toThrow(/Invalid printer adapter id/)
  })

  it('disposes only the adapter instance that was registered', () => {
    const registry = new PrinterAdapterRegistry()
    const dispose = registry.register(driver('custom.desktop'))
    dispose()
    expect(registry.get('custom.desktop')).toBeUndefined()
  })
})
