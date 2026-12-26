import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('localforage', () => ({
  default: {
    createInstance: () => ({
      setItem: vi.fn(),
      getItem: vi.fn(),
      removeItem: vi.fn(),
      iterate: vi.fn(),
    }),
  },
}))

vi.mock('@/shared/platform/platform-access.service', () => ({
  requirePlatformCapability: vi.fn().mockResolvedValue(undefined),
}))

import { posOfflineSyncService } from './posOfflineSyncService'

const context = { organizationId: 2, organizationUnitId: 3, userId: 1 }

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('posOfflineSyncService.withSyncLock', () => {
  it('uses a tenant and cashier scoped exclusive Web Lock', async () => {
    const request = vi.fn(async (name: string, options: unknown, callback: (lock: object) => Promise<unknown>) => {
      expect(name).toBe('acn:pos:offline-sync:2:3:1')
      expect(options).toEqual({ mode: 'exclusive', ifAvailable: true })
      return callback({})
    })
    vi.stubGlobal('navigator', { locks: { request } })

    const result = await posOfflineSyncService.withSyncLock(context, async () => 'synced')

    expect(result).toEqual({ acquired: true, value: 'synced' })
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('does not run the task when another tab owns the lock', async () => {
    const task = vi.fn().mockResolvedValue('must not run')
    vi.stubGlobal('navigator', {
      locks: {
        request: async (_name: string, _options: unknown, callback: (lock: null) => Promise<unknown>) => callback(null),
      },
    })

    const result = await posOfflineSyncService.withSyncLock(context, task)

    expect(result).toEqual({ acquired: false })
    expect(task).not.toHaveBeenCalled()
  })

  it('fails closed when Web Locks are unavailable', async () => {
    vi.stubGlobal('navigator', {})

    await expect(posOfflineSyncService.withSyncLock(context, vi.fn()))
      .rejects.toThrow(/tidak mendukung penguncian sinkronisasi/)
  })
})
