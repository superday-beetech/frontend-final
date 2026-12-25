import type { PlatformPolicyOverrides, PlatformRuntimePolicy } from './types'

/**
 * Lower scopes may narrow global permissions but can never re-enable a runtime
 * or capability disabled by a higher scope.
 */
export function mergePlatformPolicies(
  globalPolicy: PlatformRuntimePolicy,
  overrides: PlatformPolicyOverrides = {},
): PlatformRuntimePolicy {
  const scopes = [globalPolicy, overrides.organization, overrides.unit, overrides.workstation]
    .filter((item): item is PlatformRuntimePolicy => item !== undefined)

  let enabledRuntimeIds: string[] | undefined
  const disabledCapabilities = new Set<string>()
  const requiredCapabilities = new Set<string>()
  let defaultPrinterAdapterId: string | undefined

  for (const scope of scopes) {
    if (scope.enabledRuntimeIds) {
      enabledRuntimeIds = enabledRuntimeIds === undefined
        ? [...new Set(scope.enabledRuntimeIds)]
        : enabledRuntimeIds.filter((id) => scope.enabledRuntimeIds?.includes(id))
    }
    for (const capability of scope.disabledCapabilities ?? []) disabledCapabilities.add(capability)
    for (const capability of scope.requiredCapabilities ?? []) requiredCapabilities.add(capability)
    if (scope.defaultPrinterAdapterId) defaultPrinterAdapterId = scope.defaultPrinterAdapterId
  }

  return {
    ...(enabledRuntimeIds === undefined ? {} : { enabledRuntimeIds }),
    disabledCapabilities: [...disabledCapabilities],
    requiredCapabilities: [...requiredCapabilities],
    ...(defaultPrinterAdapterId ? { defaultPrinterAdapterId } : {}),
  }
}
