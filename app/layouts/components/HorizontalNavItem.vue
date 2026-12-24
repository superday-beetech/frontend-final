<script setup lang="ts">
import { computed, inject, onUnmounted, provide, ref, watch, type Ref } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import type { DynamicMenu } from '@/modules/auth'
import { getLucideIcon } from '@/shared/composables/useLucideIcon'
import { useFloatingPanel } from '../composables/useFloatingPanel'
import { useDismissableLayer } from '../composables/useDismissLayer'

defineOptions({ name: 'HorizontalNavItem' })

interface Props {
  item: DynamicMenu
  depth?: number
  branchId?: string
  itemPath?: string[]
}

const props = withDefaults(defineProps<Props>(), {
  depth: 0,
  branchId: undefined,
  itemPath: undefined,
})

// Recursive script-setup instances have isolated state. The root owns one
// navigation state and provides it to every descendant instance.
interface HorizontalNavState {
  activePath: Ref<string[]>
  cancelClose: () => void
  scheduleClose: () => void
}

const CLOSE_DELAY = 180
const inheritedState = inject<HorizontalNavState | null>('horizontal-nav-state', null)
let closeTimer: ReturnType<typeof setTimeout> | undefined

const navState: HorizontalNavState = inheritedState ?? (() => {
  const state: HorizontalNavState = {
    activePath: ref<string[]>([]),
    cancelClose: () => {
      if (closeTimer) clearTimeout(closeTimer)
      closeTimer = undefined
    },
    scheduleClose: () => {
      state.cancelClose()
      closeTimer = setTimeout(() => {
        state.activePath.value = []
        closeTimer = undefined
      }, CLOSE_DELAY)
    },
  }
  return state
})()

if (!inheritedState) provide('horizontal-nav-state', navState)

const activePath = navState.activePath
const cancelClose = navState.cancelClose
const scheduleClose = navState.scheduleClose

const route = useRoute()

const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const isRoot = computed(() => props.depth === 0)
const menuBranchId = computed(() => props.branchId ?? String(props.item.id))
const currentPath = computed<string[]>(() =>
  props.itemPath && props.itemPath.length > 0
    ? props.itemPath
    : [String(props.item.id)]
)

type DividerCandidate = DynamicMenu & {
  is_divider?: string | number | boolean | null
  url?: string | null
}

function isDivider(item: DividerCandidate): boolean {
  const flag = String(item.is_divider ?? '').trim().toLowerCase()
  return item.is_divider === true || flag === '1' || flag === 'true' || item.url?.trim().toLowerCase() === 'divider'
}


 // On initial render, expand the full ancestor chain for the current route.
 // This makes an active grandchild/great-grandchild visible immediately.
function findActiveMenuPath(item: DynamicMenu, targetPath: string, ancestors: string[] = []): string[] | null {
  if (isDivider(item as DividerCandidate)) return null

  const path = [...ancestors, String(item.id)]
  const normalizePath = (value: string): string => {
    let normalized = value
    while (normalized.length > 1 && normalized.endsWith('/')) {
      normalized = normalized.slice(0, -1)
    }
    return normalized
  }
  if (item.path && normalizePath(item.path) === normalizePath(targetPath)) {
    return path
  }

  for (const child of item.children ?? []) {
    const match = findActiveMenuPath(child, targetPath, path)
    if (match) return match
  }

  return null
}

const initialActivePath = isRoot.value
  ? findActiveMenuPath(props.item, route.path)
  : null

if (!inheritedState && initialActivePath) {
  activePath.value = initialActivePath
}

const visibleChildren = computed(() =>
  (props.item.children ?? []).filter(child => !isDivider(child as DividerCandidate))
)
const hasChildren = computed(() => visibleChildren.value.length > 0)
const leafPath = computed(() => hasChildren.value ? undefined : props.item.path || undefined)
const icon = computed(() => getLucideIcon(props.item.icon))
const chevronIcon = computed(() => isRoot.value ? ChevronDown : ChevronRight)
const itemRole = computed(() => isRoot.value ? undefined : 'menuitem')

function pathMatches(candidate: string[], prefix: string[]): boolean {
  return candidate.length >= prefix.length && prefix.every((part, index) => candidate[index] === part)
}

const open = computed(() => hasChildren.value && pathMatches(activePath.value, currentPath.value))
const isActive = computed(() => containsActivePath(props.item, route.path))
const ITEM_BASE_CLASS = 'flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors'
const ITEM_ACTIVE_CLASS = 'bg-primary-50 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300'
const ITEM_IDLE_CLASS = 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
const PANEL_CLASS = 'fixed z-[9999] box-border max-h-[70vh] min-w-60 max-w-[calc(100vw-1rem)] overflow-x-hidden overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl ring-1 ring-slate-950/5 dark:border-slate-700 dark:bg-slate-900 dark:ring-white/5'
const itemClass = computed(() => [ITEM_BASE_CLASS, isActive.value || open.value ? ITEM_ACTIVE_CLASS : ITEM_IDLE_CLASS])

function containsActivePath(item: DynamicMenu, path: string): boolean {
  return !isDivider(item as DividerCandidate) &&
    (item.path === path || !!item.children?.some(child => containsActivePath(child, path)))
}

function activate(): void {
  cancelClose()
  if (hasChildren.value) {
    // Keep a deeper active descendant expanded when entering its ancestor.
    // Only replace the path when the pointer moves to a different branch.
    if (!pathMatches(activePath.value, currentPath.value)) {
      activePath.value = [...currentPath.value]
    }
  } else {
    activePath.value = currentPath.value.slice(0, -1)
  }
}

function openOnClick(): void {
  cancelClose()
  if (open.value) {
    activePath.value = currentPath.value.slice(0, -1)
  } else if (hasChildren.value) {
    activePath.value = [...currentPath.value]
  }
}

function closeWhenLeavingBranch(event: MouseEvent): void {
  const nextTarget = event.relatedTarget
  if (nextTarget instanceof Element && nextTarget.closest(
    `[data-horizontal-menu-branch="${CSS.escape(menuBranchId.value)}"]`
  )) {
    cancelClose()
    return
  }
  scheduleClose()
}

function closeAllMenus(): void {
  cancelClose()
  activePath.value = []
}

function closeAndRestoreFocus(): void {
  closeAllMenus()
  trigger.value?.focus()
}

// A route change means a destination was selected. Close every level instead
// of reopening the active ancestor chain after navigation.
watch(
  () => route.fullPath,
  () => {
    if (!isRoot.value) return
    cancelClose()
    activePath.value = []
  }
)

const { style: panelStyle, flipped } = useFloatingPanel({
  open,
  trigger,
  panel,
  placement: () => isRoot.value ? 'bottom-start' : 'side-start',
  gap: 4,
})

if (isRoot.value) {
  useDismissableLayer(open, {
    isInside: target => target.closest(
      `[data-horizontal-menu-branch="${CSS.escape(menuBranchId.value)}"]`
    ) !== null,
    onDismiss: () => {
      activePath.value = []
      cancelClose()
    },
  })
}

onUnmounted(() => {
  if (isRoot.value) {
    cancelClose()
    activePath.value = []
  }
})

const chevronClass = computed(() => ({
  'rotate-180': open.value && isRoot.value,
  'translate-x-0.5': open.value && !isRoot.value && !flipped.value,
  '-translate-x-0.5 rotate-180': open.value && !isRoot.value && flipped.value,
}))
</script>

<template>
  <div
    v-if="!isDivider(item as DividerCandidate)"
    class="relative shrink-0"
    :data-horizontal-menu-branch="menuBranchId"
    @mouseenter="activate"
    @mouseleave="closeWhenLeavingBranch"
  >
    <RouterLink
      v-if="leafPath"
      :to="leafPath"
      :role="itemRole"
      :class="itemClass"
      @click="closeAllMenus"
    >
      <component :is="icon" v-if="item.icon" class="h-4 w-4 shrink-0" />
      {{ item.title }}
    </RouterLink>

    <button
      v-else-if="hasChildren"
      ref="trigger"
      type="button"
      data-plain
      aria-haspopup="menu"
      :aria-expanded="open"
      :role="itemRole"
      class="w-full text-left"
      :class="itemClass"
      @click="openOnClick"
      @keydown.esc.stop.prevent="closeAndRestoreFocus"
      @keydown.right.prevent="activate"
      @keydown.left.prevent="activePath = currentPath.slice(0, -1)"
      @keydown.down.prevent="activate"
    >
      <component :is="icon" v-if="item.icon" class="h-4 w-4 shrink-0" />
      <span class="min-w-0 flex-1 truncate">{{ item.title }}</span>
      <component :is="chevronIcon" class="h-3.5 w-3.5 shrink-0 transition-transform" :class="chevronClass" />
    </button>

    <span v-else class="flex items-center gap-2 whitespace-nowrap px-3 py-2 text-sm text-slate-500">
      <component :is="icon" v-if="item.icon" class="h-4 w-4 shrink-0" />
      {{ item.title }}
    </span>

    <Teleport to="body">
      <div
        v-if="hasChildren && open"
        ref="panel"
        data-horizontal-menu-panel
        role="menu"
        :aria-label="item.title"
        :data-horizontal-menu-branch="menuBranchId"
        :data-depth="depth"
        :class="PANEL_CLASS"
        :style="panelStyle"
        @mouseenter="cancelClose"
        @mouseleave="closeWhenLeavingBranch"
        @keydown.esc.stop.prevent="closeAndRestoreFocus"
      >
        <HorizontalNavItem
          v-for="child in visibleChildren"
          :key="child.id"
          :item="child"
          :depth="depth + 1"
          :branch-id="menuBranchId"
          :item-path="[...currentPath, String(child.id)]"
        />
      </div>
    </Teleport>
  </div>
</template>
