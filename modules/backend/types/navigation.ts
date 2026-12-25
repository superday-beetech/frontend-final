// ── Primitives ──
export type MenuPosition = 'sidebar' | 'topbar' | 'down' | 'quick_links' | 'apps'
export type MenuSection = 'backend' | 'frontend'

// ── Domain ──
export interface NavigationMenu {
  id: string
  title: string
  slug: string | null
  url: string
  icon: string
  /** null = root (mapper konversi dari '0' backend) */
  parent_id: string | null
  position: MenuPosition
  section: MenuSection
  sequence: number
  is_divider: boolean
  is_active: boolean
  created_at: string | null
  updated_at: string | null
  selected_groups: string[]
  selected_business_types?: string[]
  children?: NavigationMenu[]
}

export interface MenuHierarchy {
  id: string
  /** Derived by the backend from the nested children tree. */
  parent_id?: string | null
  sequence: number
  children: MenuHierarchy[]
}

export interface NavigationGroups {
  title: string
  position: MenuPosition
  section: MenuSection
  menus: NavigationMenu[]
  roles: string[]
  business_types: string[]
}

// ── API ──
export interface ApiEnvelope<T> {
  status: number
  error: boolean
  message: string
  data: T
  csrf_token?: string
}

export interface NavigationResponse extends ApiEnvelope<{ data: NavigationGroups }> {}

// ── Form ──
export interface MenuFormState {
  id: string
  title: string
  url: string
  icon: string
  parent_id: string // '0' = root
  position: MenuPosition
  section: MenuSection
  is_active: boolean
  is_divider: boolean
  groups: string[]
  business_types: string[]
}

export interface MenuFormPayload {
  id?: string
  title: string
  url: string
  icon: string
  parent_id: string // '0' = root (kontrak backend)
  position: MenuPosition
  section: MenuSection
  is_active: boolean
  is_divider: boolean
  groups: string[]
  business_types: string[]
}

// ── Store ──
export interface NavigationState {
  menus: NavigationMenu[]
  roles: string[]
  title: string
  position: MenuPosition
  section: MenuSection
  loading: boolean
  saving: boolean
  error: string | null
}

export interface SaveMenuResult {
  status: number
  error: boolean
  message: string
  data?: NavigationMenu
}

// ── Route Registry ──
export interface RouteRegistryCandidate {
  id: string | number
  title: string
  url: string
  exists: boolean
  method?: string
  controller?: string
  module?: string
  endpoint?: string
  is_routable?: boolean | string | number
  is_allowed?: boolean | string | number
}

export interface RouteRegistryRecord {
  id: number
  module: string
  controller: string
  method: string
  endpoint: string
  is_discovered: boolean | number | string
  is_routable: boolean | number | string
  is_allowed: boolean | number | string
  scan_status: 'new' | 'discovered' | 'missing' | string
}

export interface RouteRegistryPreview {
  menus: NavigationMenu[]
  candidates: RouteRegistryCandidate[]
  groups: string[]
  business_types: string[]
  registry?: RouteRegistryRecord[]
}

export interface RouteRegistrySaveItem {
  route_menu_id: number
  position: MenuPosition
  groups: string[]
  business_types: string[]
}
