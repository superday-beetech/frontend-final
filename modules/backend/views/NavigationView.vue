<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'

import { useAdminNavigation } from '../stores/navigation'
import type { MenuFormPayload, MenuHierarchy, MenuPosition, MenuSection, NavigationMenu } from '../types/navigation'

import MenuTreeItem from '../components/MenuTreeItem.vue'
import MenuForm from '../components/MenuForm.vue'
import RouteRegistryImport from '../components/RouteRegistryImport.vue'
import RouteRegistryManager from '../components/RouteRegistryManager.vue'

import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import { useModal } from '@/shared/composables/useModal'
import { useConfirm } from '@/shared/composables/useConfirm'
import { useToast } from '@/shared/composables/useToast'
import { Plus, Route, GripVertical, Menu as MenuIcon, AlertCircle } from '@lucide/vue'

const store = useAdminNavigation()
const modalStore = useModal()
const { confirm } = useConfirm()
const toast = useToast()

const STORAGE_KEY = 'acn_navigation_preferences'

interface NavigationPreferences {
  position: MenuPosition
  section: MenuSection
}

// ── Options ──
const positionOptions: { label: string; value: MenuPosition }[] = [
  { label: 'Sidebar', value: 'sidebar' },
  { label: 'Topbar', value: 'topbar' },
  { label: 'Quick Links', value: 'quick_links' },
  { label: 'Down', value: 'down' },
  { label: 'Apps', value: 'apps' },
]

const sectionOptions: { label: string; value: MenuSection }[] = [
  { label: 'Backend', value: 'backend' },
  { label: 'Frontend', value: 'frontend' },
]

// ── State ──
const treeContainer = ref<HTMLElement | null>(null)
const menuItems = computed<NavigationMenu[]>(() => (Array.isArray(store.menus) ? store.menus : []))
const menuCount = computed(() => menuItems.value.length)
const activeCount = computed(() =>
  menuItems.value.filter((menu) => menu.is_active === true || ['1', 'true'].includes(String(menu.is_active).toLowerCase())).length
)

// ── Preferences ──
function getSavedPreferences(): NavigationPreferences {
  const defaults: NavigationPreferences = {
    position: 'sidebar',
    section: 'backend',
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return defaults
    const parsed = JSON.parse(saved) as Partial<NavigationPreferences>
    return {
      position: positionOptions.some((o) => o.value === parsed.position) ? (parsed.position as MenuPosition) : defaults.position,
      section: sectionOptions.some((o) => o.value === parsed.section) ? (parsed.section as MenuSection) : defaults.section,
    }
  } catch {
    return defaults
  }
}

function savePreferences(): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ position: store.position, section: store.section }))
}

// ── Serialization & Hierarchy ──
let saveInProgress = false
let saveQueued = false
let pendingFocusMenuId: string | null = null
let pendingScrollY: number | null = null

function serializeTree(): MenuHierarchy[] | null {
  const root = treeContainer.value?.querySelector('.menu-tree-root') as HTMLElement | null
  if (!root) {
    console.error('Menu sortable root tidak ditemukan.')
    return null
  }

  function serializeList(list: HTMLElement): MenuHierarchy[] {
    const menuElements = Array.from(list.children).filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el.classList.contains('menu-item')
    )

    return menuElements.map((el, index) => {
      const id = String(el.dataset.menuId ?? '').trim()
      if (!/^\d+$/.test(id) || Number(id) <= 0) {
        throw new Error('ID menu tidak valid pada struktur drag-and-drop.')
      }

      const childList = Array.from(el.children).find(
        (child): child is HTMLElement => child instanceof HTMLElement && child.classList.contains('menu-tree-list')
      )

      return {
        id,
        sequence: index + 1,
        children: childList ? serializeList(childList) : [],
      }
    })
  }

  const tree = serializeList(root)
  return tree.length > 0 ? tree : null
}

function applyHierarchyToStore(tree: MenuHierarchy[]) {
  const menuMap = new Map<string, NavigationMenu>(menuItems.value.map((menu) => [String(menu.id), menu] as const))
  const flattened: NavigationMenu[] = []

  function walk(nodes: MenuHierarchy[], parentId: string | null = null) {
    for (const node of nodes) {
      const menu = menuMap.get(String(node.id))
      if (!menu) continue

      flattened.push({
        ...menu,
        parent_id: parentId,
        sequence: node.sequence,
      })
      walk(node.children ?? [], String(node.id))
    }
  }

  walk(tree)
  store.menus = flattened
}

async function flushOrderQueue() {
  if (saveInProgress) return
  saveInProgress = true
  let saved = false
  try {
    while (saveQueued) {
      saveQueued = false
      const tree = serializeTree()
      if (!tree) throw new Error('Struktur menu tidak ditemukan atau gagal dibaca.')
      await store.updateOrder(tree)
      saved = true
      if (!saveQueued) {
        applyHierarchyToStore(tree)
        await nextTick()
        if (pendingScrollY !== null) window.scrollTo({ top: pendingScrollY, behavior: 'auto' })
        if (pendingFocusMenuId) {
          const target = treeContainer.value?.querySelector<HTMLElement>(`.menu-item[data-menu-id="${CSS.escape(pendingFocusMenuId)}"]`)
          if (target) {
            target.setAttribute('tabindex', '-1')
            target.focus({ preventScroll: true })
          }
        }
        pendingScrollY = null
        pendingFocusMenuId = null
      }
    }
    if (saved) toast.success('Urutan menu berhasil disimpan.')
  } catch (error) {
    saveQueued = false
    toast.error(error instanceof Error ? error.message : 'Gagal menyimpan struktur menu.')
    try {
      await store.loadNavigation()
    } catch {
      /* ignore */
    }
  } finally {
    saveInProgress = false
    if (saveQueued) void flushOrderQueue()
  }
}

function handleTreeChange(menuId?: string) {
  if (pendingScrollY === null) pendingScrollY = window.scrollY
  if (menuId) pendingFocusMenuId = menuId
  saveQueued = true
  void flushOrderQueue()
}

// ── Actions ──
type MenuFormMode = 'add' | 'edit' | 'add-child' | 'clone'

function openMenuForm(menuOrParent: NavigationMenu | null = null, mode: MenuFormMode = 'add') {
  const excluded = new Set<string>()

  function collectDescendants(item: NavigationMenu) {
    excluded.add(String(item.id))
    for (const child of item.children ?? []) collectDescendants(child)
  }

  if (mode === 'edit' && menuOrParent) collectDescendants(menuOrParent)

  const validParents = menuItems.value.filter((item) => !excluded.has(String(item.id)))
  const menuData = mode === 'edit' || mode === 'clone' ? menuOrParent : null
  const initialParentId = mode === 'add-child' && menuOrParent ? menuOrParent.id : null

  modalStore.open({
    title: mode === 'edit' ? 'Edit Menu' : mode === 'clone' ? 'Clone Menu' : 'Tambah Menu',
    component: MenuForm,
    props: {
      menu: menuData,
      clone: mode === 'clone',
      parent_id: initialParentId,
      roles: [...store.roles],
      parentOptions: validParents,
      position: store.position,
      section: store.section,
      onSaved: async (savedPayload: MenuFormPayload) => {
        const savedMenu = savedPayload.id
          ? menuItems.value.find((item) => String(item.id) === String(savedPayload.id))
          : [...menuItems.value]
              .reverse()
              .find(
                (item) =>
                  item.title === savedPayload.title &&
                  item.url === savedPayload.url &&
                  String(item.parent_id || '0') === String(savedPayload.parent_id || '0')
              )

        if (!savedMenu) return
        await nextTick()
        const target = treeContainer.value?.querySelector<HTMLElement>(`.menu-item[data-menu-id="${CSS.escape(savedMenu.id)}"]`)
        if (!target) return
        target.scrollIntoView({ behavior: 'smooth', block: 'center' })
        target.setAttribute('tabindex', '-1')
        target.focus({ preventScroll: true })
      },
    },
    size: 'lg',
    centered: true,
    scrollable: true,
  })
}

async function deleteMenu(menu: NavigationMenu) {
  const confirmed = await confirm({
    title: 'Konfirmasi Hapus',
    message: `Yakin ingin menghapus menu "${menu.title}"?`,
    confirmText: 'Ya, Hapus',
    variant: 'danger',
  })
  if (!confirmed) return

  try {
    await store.deleteMenu(menu.id)
    toast.success('Menu berhasil dihapus.')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Gagal menghapus menu.')
  }
}

function openRegistryImport() {
  modalStore.open({
    title: 'Import Route Registry',
    component: RouteRegistryImport,
    props: {
      onSaved: async () => {
        await store.loadNavigation()
      },
    },
    size: 'xl',
    centered: true,
    scrollable: true,
  })
}

function openRegistryManager() {
  modalStore.open({
    title: 'Manajemen Route Registry',
    component: RouteRegistryManager,
    props: {
      onSaved: async () => {
        await store.refreshNavigation()
      },
    },
    size: '2xl',
    centered: true,
    scrollable: true,
  })
}

async function changePosition(value: string | number | null) {
  if (value === null || value === store.position) return
  const next = positionOptions.find((o) => o.value === value)?.value
  if (!next) return
  try {
    await store.loadNavigation(next, store.section)
    savePreferences()
  } catch {
    toast.error('Gagal memuat posisi menu.')
  }
}

async function changeSection(value: string | number | null) {
  if (value === null || value === store.section) return
  const next = sectionOptions.find((o) => o.value === value)?.value
  if (!next) return
  try {
    await store.loadNavigation(store.position, next)
    savePreferences()
  } catch {
    toast.error('Gagal memuat section menu.')
  }
}

onMounted(async () => {
  const preferences = getSavedPreferences()
  try {
    await store.loadNavigation(preferences.position, preferences.section)
    savePreferences()
  } catch {
    toast.error('Gagal memuat data navigasi.')
  }
})
</script>

<template>
  <div class="w-full space-y-6">
    <!-- ══════════════════════════════════════════════════════════════ -->
    <!-- HEADER & ACTIONS                                              -->
    <!-- ══════════════════════════════════════════════════════════════ -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-xl font-bold text-slate-900 dark:text-white">Manajemen Navigasi</h1>
        <p class="text-sm text-slate-500">Atur struktur menu, posisi, dan hak akses navigasi.</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <BaseButton variant="secondary" @click="openRegistryManager">
          <Route class="h-4 w-4" />
          Kelola Route Registry
        </BaseButton>
        <BaseButton variant="secondary" @click="openRegistryImport">
          <Route class="h-4 w-4" />
          Import Route Registry
        </BaseButton>
        <BaseButton variant="primary" @click="openMenuForm(null, 'add')">
          <Plus class="h-4 w-4" />
          Tambah Menu
        </BaseButton>
      </div>
    </div>

    <!-- ══════════════════════════════════════════════════════════════ -->
    <!-- STATISTIK CARDS                                               -->
    <!-- ══════════════════════════════════════════════════════════════ -->
    <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">Total Menu</p>
        <p class="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
          {{ menuCount }}
        </p>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">Menu Aktif</p>
        <p class="mt-2 text-3xl font-bold text-emerald-600 dark:text-emerald-400">
          {{ activeCount }}
        </p>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">Posisi</p>
        <p class="mt-2 text-xl font-bold capitalize text-slate-900 dark:text-white">
          {{ store.position }}
        </p>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-500">Section</p>
        <p class="mt-2 text-xl font-bold capitalize text-slate-900 dark:text-white">
          {{ store.section }}
        </p>
      </div>
    </div>

    <!-- ══════════════════════════════════════════════════════════════ -->
    <!-- MAIN CARD: MENU TREE                                          -->
    <!-- ══════════════════════════════════════════════════════════════ -->
    <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <!-- Card Header -->
      <div class="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
        <div>
          <h2 class="text-base font-semibold text-slate-900 dark:text-white">
            {{ store.title }}
          </h2>
          <p class="mt-0.5 text-xs text-slate-500">Geser menu untuk mengubah urutan atau hierarki.</p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <div class="w-36">
            <BaseSelect
              :model-value="store.position"
              :options="positionOptions"
              :disabled="store.loading"
              placeholder="Pilih Posisi"
              @update:model-value="changePosition"
            />
          </div>
          <div class="w-36">
            <BaseSelect
              :model-value="store.section"
              :options="sectionOptions"
              :disabled="store.loading"
              placeholder="Pilih Section"
              @update:model-value="changeSection"
            />
          </div>
        </div>
      </div>

      <!-- Card Body -->
      <div class="p-5">
        <!-- Loading -->
        <div v-if="store.loading" class="flex flex-col items-center justify-center py-12">
          <span class="inline-block h-8 w-8 animate-spin rounded-full border-4 border-primary-600 border-r-transparent"></span>
          <p class="mt-3 text-sm text-slate-500">Memuat struktur navigasi...</p>
        </div>

        <!-- Error -->
        <div
          v-else-if="store.error"
          class="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50 py-8 dark:border-rose-900/50 dark:bg-rose-900/20"
        >
          <AlertCircle class="mb-2 h-8 w-8 text-rose-500" />
          <p class="text-sm font-medium text-rose-700 dark:text-rose-300">
            {{ store.error }}
          </p>
          <BaseButton variant="secondary" size="sm" class="mt-3" @click="store.loadNavigation()">Coba lagi</BaseButton>
        </div>

        <!-- Empty -->
        <div v-else-if="!store.menuTree || store.menuTree.length === 0" class="flex flex-col items-center justify-center py-12 text-center">
          <div class="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800">
            <MenuIcon class="h-8 w-8 text-slate-400" />
          </div>
          <h3 class="text-base font-semibold text-slate-900 dark:text-white">Belum ada menu</h3>
          <p class="mb-4 mt-1 text-sm text-slate-500">Tambahkan menu baru atau import dari Route Registry.</p>
          <BaseButton variant="primary" @click="openMenuForm()">
            <Plus class="h-4 w-4" />
            Tambah Menu
          </BaseButton>
        </div>

        <!-- Tree -->
        <div v-else ref="treeContainer" class="space-y-1" tabindex="-1">
          <MenuTreeItem
            :items="store.menuTree"
            :depth="0"
            @add="(parent: NavigationMenu) => openMenuForm(parent, 'add-child')"
            @edit="(menu: NavigationMenu) => openMenuForm(menu, 'edit')"
            @clone="(menu: NavigationMenu) => openMenuForm(menu, 'clone')"
            @delete="deleteMenu"
            @tree-change="handleTreeChange"
          />
        </div>
      </div>

      <!-- Card Footer -->
      <div
        class="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/50 px-5 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-800/30"
      >
        <span>
          {{ menuCount }} menu dalam posisi
          <strong>{{ store.position }}</strong>
          .
        </span>
        <span class="inline-flex items-center gap-1">
          <GripVertical class="h-3.5 w-3.5" />
          Drag &amp; drop untuk mengatur hierarki
        </span>
      </div>
    </div>
  </div>
</template>
