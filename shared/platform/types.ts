export interface PlatformCapability {
  id: string
  description?: string
}

export interface PlatformAdapter {
  /** Stable adapter identifier, independent from vendor or packaging technology. */
  id: string
  /** Capabilities implemented by this runtime adapter. */
  capabilities: readonly string[]
  initialize?: () => void | Promise<void>
  dispose?: () => void | Promise<void>
}

export interface PlatformRuntimePolicy {
  enabledRuntimeIds?: string[]
  disabledCapabilities?: string[]
  requiredCapabilities?: string[]
  defaultPrinterAdapterId?: string
}

export interface PlatformPolicyOverrides {
  organization?: PlatformRuntimePolicy
  unit?: PlatformRuntimePolicy
  workstation?: PlatformRuntimePolicy
}

export interface ResolvedPlatform {
  adapter: PlatformAdapter
  availableCapabilities: readonly string[]
}
