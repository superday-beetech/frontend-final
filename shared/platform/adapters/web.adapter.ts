import type { PlatformAdapter } from '../types'

/** Browser capabilities only; no silent access to local printers or files. */
export const webPlatformAdapter: PlatformAdapter = {
  id: 'web',
  capabilities: ['browser.navigation', 'browser.file-download', 'browser.camera', 'browser.offline-storage', 'printer.system-dialog', 'printer.adapter.browser', 'printer.adapter.qz'],
}
