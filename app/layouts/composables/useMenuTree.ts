import type { DynamicMenu } from '@/modules/auth'

// Tipe data mentah dari API
export interface ApiMenu {
  id: string
  title: string
  url: string
  icon: string | null
  parent_id: string
  sequence: string
  is_divider: string
  is_active: string
  selected_groups: string[]
}

export function useMenuTree() {
  const buildTree = (flatMenus: ApiMenu[]): DynamicMenu[] => {
    const map = new Map<string, any>()
    const roots: any[] = []

    // 1. Inisialisasi map & normalisasi path
    flatMenus.forEach((menu) => {
      // Abaikan menu yang tidak aktif
      if (menu.is_active !== '1') return

      // Normalisasi URL ke path router
      let path = menu.url
      if (path && path !== '#' && path !== 'divider') {
        path = path.startsWith('/') ? path : `/${path}`
      }

      map.set(menu.id, {
        ...menu,
        path: path,
        children: [],
      })
    })

    // 2. Bangun struktur parent-child
    flatMenus.forEach((menu) => {
      if (menu.is_active !== '1') return

      const node = map.get(menu.id)
      if (!node) return

      // Jika parent_id = "0" atau parent tidak ada di map, jadikan root
      if (menu.parent_id === '0' || !map.has(menu.parent_id)) {
        roots.push(node)
      } else {
        const parent = map.get(menu.parent_id)
        if (parent) {
          parent.children.push(node)
        }
      }
    })

    // 3. Urutkan berdasarkan 'sequence'
    const sortBySequence = (nodes: any[]) => {
      nodes.sort((a, b) => Number(a.sequence) - Number(b.sequence))
      nodes.forEach((n) => {
        if (n.children.length > 0) sortBySequence(n.children)
      })
    }
    sortBySequence(roots)

    // 4. Bersihkan children pada divider
    const cleanDividers = (nodes: any[]) => {
      nodes.forEach((n) => {
        if (n.is_divider === '1' || n.url === 'divider') {
          n.children = []
        } else if (n.children.length > 0) {
          cleanDividers(n.children)
        }
      })
    }
    cleanDividers(roots)

    return roots
  }

  return { buildTree }
}
