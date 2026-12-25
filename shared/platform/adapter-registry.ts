import type { PlatformAdapter, PlatformRuntimePolicy, ResolvedPlatform } from './types'

const ADAPTER_ID_PATTERN = /^[a-z][a-z0-9._-]{1,63}$/
const CAPABILITY_PATTERN = /^[a-z][a-z0-9._-]{1,63}$/

export class PlatformAdapterRegistry {
  private readonly adapters = new Map<string, PlatformAdapter>()
  private activeRuntimeId: string | null = null

  register(adapter: PlatformAdapter): () => void {
    const id = adapter.id.trim().toLowerCase()
    if (!ADAPTER_ID_PATTERN.test(id)) throw new Error(`Invalid platform adapter id: ${adapter.id}`)
    if (this.adapters.has(id)) throw new Error(`Platform adapter already registered: ${id}`)
    if (!Array.isArray(adapter.capabilities)) throw new Error(`Platform adapter capabilities must be an array: ${id}`)

    const capabilities = [...new Set(adapter.capabilities.map((item) => item.trim().toLowerCase()))]
    if (capabilities.some((item) => !CAPABILITY_PATTERN.test(item))) {
      throw new Error(`Invalid capability declared by platform adapter: ${id}`)
    }

    const normalized: PlatformAdapter = { ...adapter, id, capabilities }
    this.adapters.set(id, normalized)
    return () => {
      if (this.adapters.get(id) === normalized) {
        this.adapters.delete(id)
        if (this.activeRuntimeId === id) this.activeRuntimeId = null
      }
    }
  }

  activate(id: string): void {
    const normalizedId = id.trim().toLowerCase()
    if (!this.adapters.has(normalizedId)) throw new Error(`Cannot activate an unregistered platform adapter: ${normalizedId}`)
    this.activeRuntimeId = normalizedId
  }

  getActiveRuntimeId(): string | null {
    return this.activeRuntimeId
  }

  get(id: string): PlatformAdapter | undefined {
    return this.adapters.get(id.trim().toLowerCase())
  }

  list(): readonly PlatformAdapter[] {
    return [...this.adapters.values()]
  }

  resolve(runtimeId: string, policy: PlatformRuntimePolicy = {}, requiredCapabilities: readonly string[] = []): ResolvedPlatform | null {
    const adapter = this.get(runtimeId)
    if (!adapter) return null
    if (policy.enabledRuntimeIds && !policy.enabledRuntimeIds.includes(adapter.id)) return null

    const disabled = new Set((policy.disabledCapabilities ?? []).map((item) => item.toLowerCase()))
    const availableCapabilities = adapter.capabilities.filter((item) => !disabled.has(item))
    const required = new Set([...(policy.requiredCapabilities ?? []), ...requiredCapabilities].map((item) => item.toLowerCase()))
    if ([...required].some((item) => !availableCapabilities.includes(item))) return null

    return { adapter, availableCapabilities }
  }
}

export const platformAdapterRegistry = new PlatformAdapterRegistry()
