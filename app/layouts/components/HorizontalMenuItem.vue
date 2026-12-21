<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import type { DynamicMenu } from '@/modules/auth'
import { getLucideIcon } from '@/shared/composables/useLucideIcon'
import { useFloatingPanel } from '../composables/useFloatingPanel'
import { useDismissableLayer } from '../composables/useDismissLayer'

defineOptions({ name: 'HorizontalMenuItem' })

// A small pointer-travel grace period prevents teleported submenus from
// collapsing while the pointer crosses the visual gap between panels.
const BRANCH_CLOSE_DELAY = 220
const branchCloseTimers = new Map<string, Set<ReturnType<typeof setTimeout>>>()

function cancelBranchClose(branchId: string): void {
  const timers = branchCloseTimers.get(branchId)
  if (!timers) return
  timers.forEach((timer) => clearTimeout(timer))
  branchCloseTimers.delete(branchId)
}

function scheduleBranchClose(branchId: string, closeMenu: () => void): void {
  const timers = branchCloseTimers.get(branchId) ?? new Set<ReturnType<typeof setTimeout>>()
  const timer = setTimeout(() => {
    timers.delete(timer)
    if (timers.size === 0) branchCloseTimers.delete(branchId)
    closeMenu()
  }, BRANCH_CLOSE_DELAY)
  timers.add(timer)
  branchCloseTimers.set(branchId, timers)
}

interface Props {
  item: DynamicMenu
  depth?: number
  /** Id of the root item. Set by the component itself when it renders children. */
  branchId?: string
}

const props = withDefaults(defineProps<Props>(), {
  depth: 0,
  branchId: undefined,
})

const PANEL_SELECTOR = '[data-horizontal-menu-panel]'

const ITEM_BASE_CLASS = 'flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors'
const ITEM_ACTIVE_CLASS = 'bg-primary-50 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300'
const ITEM_IDLE_CLASS = 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
const PANEL_CLASS =
  'fixed z-[9999] box-border max-h-[70vh] min-w-60 max-w-[calc(100vw-1rem)] overflow-x-hidden overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl ring-1 ring-slate-950/5 dark:border-slate-700 dark:bg-slate-900 dark:ring-white/5'

const route = useRoute()
const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const open = ref(false)

// ── Derived state ────────────────────────────────────────────────────────────
const isRoot = computed(() => props.depth === 0)

type DividerCandidate = DynamicMenu & {
  is_divider?: string | number | boolean | null
  url?: string | null
}

/** Match divider values from both legacy and normalized navigation payloads. */
function isDivider(item: DividerCandidate): boolean {
  const flag = item.is_divider
  const normalizedFlag = String(flag ?? '').trim().toLowerCase()
  return flag === true || normalizedFlag === '1' || normalizedFlag === 'true' || item.url?.trim().toLowerCase() === 'divider'
}

const visibleChildren = computed(() => (props.item.children ?? []).filter((child) => !isDivider(child as DividerCandidate)))
const hasChildren = computed(() => visibleChildren.value.length > 0)
const leafPath = computed(() => (hasChildren.value ? undefined : props.item.path || undefined))
// One stable identifier shared by the whole recursively rendered menu tree.
const menuBranchId = computed(() => props.branchId ?? String(props.item.id))
const icon = computed(() => getLucideIcon(props.item.icon))
const chevronIcon = computed(() => (isRoot.value ? ChevronDown : ChevronRight))
// Only entries inside a `role="menu"` panel are menu items.
const itemRole = computed(() => (isRoot.value ? undefined : 'menuitem'))
const isActive = computed(() => containsActivePath(props.item, route.path))
const itemClass = computed(() => [ITEM_BASE_CLASS, isActive.value || open.value ? ITEM_ACTIVE_CLASS : ITEM_IDLE_CLASS])

function containsActivePath(item: DynamicMenu, path: string): boolean {
  return !isDivider(item as DividerCandidate) && (item.path === path || !!item.children?.some((child) => containsActivePath(child, path)))
}

function hasActiveDescendant(item: DynamicMenu, path: string): boolean {
  return !!item.children?.some((child) =>
    !isDivider(child as DividerCandidate) &&
    (child.path === path || hasActiveDescendant(child, path))
  )
}


// ── Open / close ─────────────────────────────────────────────────────────────
function openOnClick(): void {
  // A parent item expands its submenu; it must not collapse immediately
  // when it was already opened by hover.
  if (hasChildren.value) open.value = true
}

function close(): void {
  open.value = false
}

function openOnHover(): void {
  if (hasChildren.value) open.value = true
}

function keepBranchOpen(): void {
  cancelBranchClose(menuBranchId.value)
}

function closeWhenLeavingBranch(event: MouseEvent): void {
  const branchId = menuBranchId.value
  const nextTarget = event.relatedTarget
  if (nextTarget instanceof Element && nextTarget.closest(`[data-horizontal-menu-branch="${CSS.escape(branchId)}"]`)) {
    cancelBranchClose(branchId)
    return
  }

  // Teleported panels are not DOM descendants of their trigger. Delay closing
  // so pointer movement through the panel gap does not destroy the submenu.
  scheduleBranchClose(branchId, close)
}


function closeAndRestoreFocus(): void {
  if (!open.value) return
  close()
  trigger.value?.focus()
}

// Keep the complete ancestor chain expanded when the current route is nested.
watch(
  [() => route.path, () => props.item],
  ([path]) => {
    open.value = hasChildren.value && hasActiveDescendant(props.item, path)
  },
  { immediate: true }
)

// ── Positioning & dismissal ──────────────────────────────────────────────────
const { style: panelStyle, flipped } = useFloatingPanel({
  open,
  trigger,
  panel,
  placement: () => (isRoot.value ? 'bottom-start' : 'side-start'),
  gap: 4,
  // Submenus are aligned to their parent panel rather than to the row that opened them.
  getAnchor: (el) => el.closest<HTMLElement>(PANEL_SELECTOR),
})

onUnmounted(() => {
  // Remove only this branch's pending pointer timers when its root unmounts.
  if (props.depth === 0) cancelBranchClose(menuBranchId.value)
})

useDismissableLayer(open, {
  isInside: (target) => target.closest(`[data-horizontal-menu-branch="${CSS.escape(menuBranchId.value)}"]`) !== null,
  onDismiss: close,
})

const chevronClass = computed(() => ({
  'rotate-180': open.value && isRoot.value,
  'translate-x-0.5': open.value && !isRoot.value && !flipped.value,
  '-translate-x-0.5 rotate-180': open.value && !isRoot.value && flipped.value,
}))
</script>

<template>
  <div v-if="!isDivider(item as DividerCandidate)" class="relative shrink-0" :data-horizontal-menu-branch="menuBranchId" @mouseenter="keepBranchOpen" @mouseleave="closeWhenLeavingBranch">
    <RouterLink v-if="leafPath" :to="leafPath" :role="itemRole" :class="itemClass">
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
      @mouseenter="openOnHover"
      @keydown.esc="closeAndRestoreFocus"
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
        @mouseenter="keepBranchOpen"
        @mouseleave="closeWhenLeavingBranch"
        @keydown.esc="closeAndRestoreFocus"
      >
        <HorizontalMenuItem v-for="child in visibleChildren" :key="child.id" :item="child" :depth="depth + 1" :branch-id="menuBranchId" />
      </div>
    </Teleport>
  </div>
</template>
