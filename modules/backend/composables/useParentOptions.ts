import { computed } from 'vue'
import type { SelectOption } from '@/shared/components/ui/form/BaseSelect.vue'
import type { NavigationMenu } from '../types/navigation'

export interface ParentOption {
  item: NavigationMenu
  level: number
}

export function useParentOptions(parentOptions: NavigationMenu[], currentId: () => string) {
  const availableParents = computed<ParentOption[]>(() => {
    const current = currentId()
    const items = parentOptions.filter((item) => String(item.id) !== current)

    const childrenMap = new Map<string, NavigationMenu[]>()
    for (const item of items) {
      const rawParentId = item.parent_id == null ? '0' : String(item.parent_id)
      const pid = rawParentId !== '0' ? rawParentId : 'root'
      const list = childrenMap.get(pid) ?? []
      list.push(item)
      childrenMap.set(pid, list)
    }
    childrenMap.forEach((list) => list.sort((a, b) => Number(a.sequence ?? 0) - Number(b.sequence ?? 0)))

    const flat: ParentOption[] = []
    const walk = (pid: string, level: number) => {
      for (const child of childrenMap.get(pid) ?? []) {
        flat.push({ item: child, level })
        walk(String(child.id), level + 1)
      }
    }
    walk('root', 0)

    // Orphan nodes (parent tidak ditemukan di list)
    for (const item of items) {
      if (!flat.some((h) => String(h.item.id) === String(item.id))) {
        flat.push({ item, level: 0 })
      }
    }
    return flat
  })

  const selectOptions = computed<SelectOption[]>(() => [
    { label: 'Menu Utama', value: '0' },
    ...availableParents.value.map(({ item, level }) => ({
      label: `${'— '.repeat(level)}${item.title}`,
      value: item.id,
    })),
  ])

  return { availableParents, selectOptions }
}
