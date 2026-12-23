import { http } from '@/core/api/client'

export type ManagedDeviceStatus = 'pending' | 'active' | 'restricted' | 'blocked' | 'revoked'
export interface ManagedPrinterRoute {
  profile_id: string
  profile_name: string
  printer_name: string
  connection: string
}
export interface ManagedDevice {
  id: number
  device_name: string
  device_type: string
  platform: string | null
  browser: string | null
  status: ManagedDeviceStatus
  capabilities: Record<string, unknown>
  network: Record<string, unknown>
  current_ip: string | null
  assigned_ip: string | null
  ip_last_seen_at: string | null
  printer_configuration: {
    registered: boolean
    device_name?: string
    profiles_count?: number
    routes: Record<string, ManagedPrinterRoute | null>
    updated_at?: string
  }
  last_seen_at: string | null
  status_reason: string | null
  created_at: string
}
export interface ManagedDeviceEvent {
  id: number
  event_type: string
  from_status: string | null
  to_status: string | null
  reason: string | null
  actor_id: number | null
  created_at: string
}
export interface DeviceReadiness {
  secureContext: boolean
  cameraApi: boolean
  online: boolean
  mediaDevices: boolean
}
export const deviceManagementApi = {
  async current(deviceKey: string): Promise<ManagedDevice | null> {
    const response = await http.get('/core/device-management/current', { params: { device_key: deviceKey } })
    return response.data?.data ?? null
  },
  async register(payload: Record<string, unknown>) {
    const response = await http.post('/core/device-management/register', payload)
    return response.data?.data
  },
  async heartbeat(payload: Record<string, unknown>) {
    const response = await http.post('/core/device-management/heartbeat', payload)
    return response.data?.data
  },
  async list(): Promise<ManagedDevice[]> {
    const response = await http.get('/core/device-management')
    return response.data?.data?.items ?? []
  },
  async events(id: number): Promise<ManagedDeviceEvent[]> {
    const response = await http.get(`/core/device-management/${id}/events`)
    return response.data?.data?.items ?? []
  },
  async renameDevice(id: number, deviceName: string) {
    const response = await http.put(`/core/device-management/${id}/identity`, { device_name: deviceName })
    return response.data?.data
  },
  async assignIp(id: number, assignedIp: string | null) {
    const response = await http.put(`/core/device-management/${id}/network`, { assigned_ip: assignedIp })
    return response.data?.data
  },
  async changeStatus(id: number, status: ManagedDeviceStatus, reason = '') {
    const response = await http.put(`/core/device-management/${id}/status`, { status, reason })
    return response.data?.data
  },
}
