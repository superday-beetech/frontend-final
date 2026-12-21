<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import type { DynamicMenu } from '@/modules/auth'
import { getLucideIcon } from '@/shared/composables/useLucideIcon'

interface Props {
  item: DynamicMenu
  depth?: number
  branchId?: string
}

const props = withDefaults(defineProps<Props>(), {
  depth: 0,
  branchId: undefined,
})

const route = useRoute()
const open = ref(false)
const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const position = ref({ top: 0, left: 0 })
const positioned = ref(false)
const opensLeft = ref(false)

const visibleChildren = computed(() => (props.item.children ?? []).filter(child => !child.is_divider))
const hasChildren = computed(() => visibleChildren.value.length > 0)
const isLeafLink = computed(() => !hasChildren.value && !!props.item.path)
// Keep one stable identifier for the entire recursively rendered menu tree.
const menuBranchId = computed(() => props.branchId ?? String(props.item.id))
const icon = computed(() => getLucideIcon(props.item.icon))
const chevronIcon = computed(() => (props.depth === 0 ? ChevronDown : ChevronRight))
const active = computed(() => containsActivePath(props.item, route.path))

const itemClass = computed(() =>
  active.value || open.value
    ? 'bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300'
    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
)

const chevronClass = computed(() => ({
  'rotate-180': open.value && props.depth === 0,
  'translate-x-0.5': open.value && props.depth > 0 && !opensLeft.value,
  '-translate-x-0.5 rotate-180': open.value && props.depth > 0 && opensLeft.value,
}))

function containsActivePath(item: DynamicMenu, path: string): boolean {
  return item.path === path || !!item.children?.some(child => !child.is_divider && containsActivePath(child, path))
}

const VIEWPORT_PADDING = 8
const GAP = 8
const MIN_PANEL_WIDTH = 240
const MAX_PANEL_HEIGHT_RATIO = 0.7

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, Math.max(min, max)))
}

function computePosition(): void {
  const triggerEl = trigger.value
  const floating = panel.value
  if (!triggerEl || !floating) return

  const triggerRect = triggerEl.getBoundingClientRect()
  const vw = window.innerWidth
  const vh = window.innerHeight
  const panelWidth = Math.min(Math.max(floating.offsetWidth, MIN_PANEL_WIDTH), vw - VIEWPORT_PADDING * 2)
  const panelHeight = Math.min(
    floating.offsetHeight || vh * MAX_PANEL_HEIGHT_RATIO,
    vh - VIEWPORT_PADDING * 2
  )

  let left: number
  let top: number

  if (props.depth === 0) {
    left = clamp(triggerRect.left, VIEWPORT_PADDING, vw - panelWidth - VIEWPORT_PADDING)
    top = triggerRect.bottom + GAP
    opensLeft.value = false
  } else {
    const parentPanel = triggerEl.closest<HTMLElement>('[data-horizontal-menu-panel]')
    const anchorRect = parentPanel?.getBoundingClientRect() ?? triggerRect
    const rightCandidate = anchorRect.right + GAP
    const leftCandidate = anchorRect.left - panelWidth - GAP
    const fitsRight = rightCandidate + panelWidth <= vw - VIEWPORT_PADDING
    const fitsLeft = leftCandidate >= VIEWPORT_PADDING

    if (fitsRight || fitsLeft) {
      opensLeft.value = !fitsRight && fitsLeft
      left = opensLeft.value ? leftCandidate : rightCandidate
    } else {
      const rightSpace = vw - anchorRect.right - GAP
      const leftSpace = anchorRect.left - GAP
      opensLeft.value = leftSpace > rightSpace
      left = opensLeft.value ? leftCandidate : rightCandidate
    }

    top = triggerRect.top - 6
  }

  position.value = {
    left: clamp(left, VIEWPORT_PADDING, vw - panelWidth - VIEWPORT_PADDING),
    top: clamp(top, VIEWPORT_PADDING, vh - panelHeight - VIEWPORT_PADDING),
  }
  positioned.value = true
}

function toggleMenu(): void {
  if (open.value) {
    open.value = false
    return
  }
  positioned.value = false
  open.value = true
}

function closeMenu(): void {
  open.value = false
  positioned.value = false
}

watch(open, isOpen => {
  if (isOpen) computePosition()
}, { flush: 'post' })

watch(() => route.fullPath, closeMenu)

function onDocumentPointerDown(event: PointerEvent): void {
  const target = event.target
  if (!(target instanceof Element)) {
    closeMenu()
    return
  }

  const selector = `[data-horizontal-menu-branch="${CSS.escape(menuBranchId.value)}"]`
  if (target.closest(selector)) return
  closeMenu()
}

function onScroll(): void {
  closeMenu()
}

function onResize(): void {
  if (open.value) computePosition()
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown)
  window.addEventListener('scroll', onScroll, true)
  window.addEventListener('resize', onResize)
})

onUnmounted(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  window.removeEventListener('scroll', onScroll, true)
  window.removeEventListener('resize', onResize)
})
</script>

<template>
  <div
    v-if="!item.is_divider"
    class="relative shrink-0"
    :data-horizontal-menu-branch="menuBranchId"
  >
    <RouterLink
      v-if="isLeafLink"
      :to="item.path!"
      class="flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors"
      :class="itemClass"
    >
      <component :is="icon" v-if="item.icon" class="h-4 w-4 shrink-0" />
      {{ item.title }}
    </RouterLink>

    <button
      v-else-if="hasChildren"
      ref="trigger"
      type="button"
      :aria-expanded="open"
      aria-haspopup="menu"
      class="flex w-full items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors"
      :class="itemClass"
      @click="toggleMenu"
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
        :data-horizontal-menu-branch="menuBranchId"
        :data-depth="depth"
        role="menu"
        class="fixed z-[9999] box-border max-h-[70vh] min-w-60 max-w-[calc(100vw-1rem)] overflow-x-hidden overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl ring-1 ring-slate-950/5 dark:border-slate-700 dark:bg-slate-900 dark:ring-white/5"
        :style="{
          top: `${position.top}px`,
          left: `${position.left}px`,
          visibility: positioned ? 'visible' : 'hidden',
        }"
      >
        <HorizontalMenuItem
          v-for="child in visibleChildren"
          :key="child.id"
          :item="child"
          :depth="depth + 1"
          :branch-id="menuBranchId"
        />
      </div>
    </Teleport>
  </div>
</template>
