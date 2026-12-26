export interface PrinterDeviceIdentity {
  deviceKey: string
  deviceName: string
  deviceType: 'server' | 'cashier' | 'workstation'
}

const DEVICE_KEY = 'acn.printer.device.identity.v1'
const DEVICE_DB = 'acn-printer-device'
const DEVICE_STORE = 'identity'

function createDeviceKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.random() * 16 | 0
    return (char === 'x' ? random : (random & 0x3 | 0x8)).toString(16)
  })
}

function isValidIdentity(value: unknown): value is PrinterDeviceIdentity {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<PrinterDeviceIdentity>
  return typeof item.deviceKey === 'string'
    && /^[a-f0-9-]{32,64}$/i.test(item.deviceKey)
    && typeof item.deviceName === 'string'
    && ['server', 'cashier', 'workstation'].includes(String(item.deviceType))
}

export const deviceIdentityService = {
  getCachedDeviceIdentity(): PrinterDeviceIdentity | null {
    try {
      const saved = JSON.parse(localStorage.getItem(DEVICE_KEY) ?? 'null')
      return isValidIdentity(saved) ? saved : null
    } catch {
      return null
    }
  },

  async getDeviceIdentity(): Promise<PrinterDeviceIdentity> {
    if (typeof indexedDB !== 'undefined') {
      try {
        const identity = await new Promise<PrinterDeviceIdentity>((resolve, reject) => {
          const request = indexedDB.open(DEVICE_DB, 1)
          request.onupgradeneeded = () => {
            const db = request.result
            if (!db.objectStoreNames.contains(DEVICE_STORE)) db.createObjectStore(DEVICE_STORE)
          }
          request.onerror = () => reject(request.error ?? new Error('Gagal membuka penyimpanan identitas perangkat.'))
          request.onsuccess = () => {
            const db = request.result
            const transaction = db.transaction(DEVICE_STORE, 'readwrite')
            const store = transaction.objectStore(DEVICE_STORE)
            let selected: PrinterDeviceIdentity | null = null
            const get = store.get('current')
            get.onsuccess = () => {
              if (isValidIdentity(get.result)) {
                selected = get.result
              } else {
                let legacy: unknown = null
                try { legacy = JSON.parse(localStorage.getItem(DEVICE_KEY) ?? 'null') } catch { /* Ignore invalid legacy storage. */ }
                selected = isValidIdentity(legacy) ? legacy : {
                  deviceKey: createDeviceKey(),
                  deviceName: 'Terminal Kasir',
                  deviceType: 'cashier',
                }
                store.put(selected, 'current')
              }
            }
            transaction.oncomplete = () => {
              db.close()
              if (selected) resolve(selected)
              else reject(new Error('Identitas perangkat tidak dapat dibuat.'))
            }
            transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Gagal menyimpan identitas perangkat.')) }
            transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Penyimpanan identitas perangkat dibatalkan.')) }
          }
        })
        try { localStorage.setItem(DEVICE_KEY, JSON.stringify(identity)) } catch { /* IndexedDB remains the persistent identity store. */ }
        return identity
      } catch { /* Fall back to local storage when IndexedDB is unavailable. */ }
    }

    try {
      const saved = JSON.parse(localStorage.getItem(DEVICE_KEY) ?? 'null') as Partial<PrinterDeviceIdentity> | null
      if (isValidIdentity(saved)) return saved
    } catch { /* Create a fresh local identity when storage is unreadable. */ }

    const identity: PrinterDeviceIdentity = {
      deviceKey: createDeviceKey(),
      deviceName: 'Terminal Kasir',
      deviceType: 'cashier',
    }
    try {
      localStorage.setItem(DEVICE_KEY, JSON.stringify(identity))
    } catch {
      throw new Error('Browser tidak menyediakan penyimpanan identitas terminal. Aktifkan penyimpanan situs agar konfigurasi printer dapat dipertahankan.')
    }
    return identity
  },

  async saveDeviceIdentity(identity: PrinterDeviceIdentity): Promise<void> {
    try { localStorage.setItem(DEVICE_KEY, JSON.stringify(identity)) } catch { /* IndexedDB is the primary store. */ }
    if (typeof indexedDB === 'undefined') return

    try {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.open(DEVICE_DB, 1)
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains(DEVICE_STORE)) request.result.createObjectStore(DEVICE_STORE)
        }
        request.onerror = () => reject(request.error ?? new Error('Gagal membuka penyimpanan identitas perangkat.'))
        request.onsuccess = () => {
          const db = request.result
          const transaction = db.transaction(DEVICE_STORE, 'readwrite')
          transaction.objectStore(DEVICE_STORE).put(identity, 'current')
          transaction.oncomplete = () => { db.close(); resolve() }
          transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error('Gagal memperbarui identitas perangkat.')) }
          transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error('Pembaruan identitas perangkat dibatalkan.')) }
        }
      })
    } catch { /* The server remains authoritative; localStorage is the compatibility fallback. */ }
  },
}
