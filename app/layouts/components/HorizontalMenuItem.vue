<script setup lang="ts">
import { computed, nextTick, ref, watch, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import type { DynamicMenu } from '@/modules/auth'
import { getLucideIcon } from '@/shared/composables/useLucideIcon'

const props = withDefaults(defineProps<{
  item: DynamicMenu
  depth?: number
  branchId?: string
}>(), {
  depth: 0,
  branchId: undefined,
})

const route = useRoute()
const open = ref(false)
const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const position = ref({ top: 8, left: 8 })
const opensLeft = ref(false)
const positioned = ref(false)
const hasChildren = computed(() => !!props.item.children?.length)
const menuBranchId = computed(() => props.branchId ?? String(props.item.id))
const icon = computed(() => getLucideIcon(props.item.icon))
const active = computed(() => {
  const containsActive = (item: DynamicMenu): boolean =>
    (item.path === route.path) || !!item.children?.some(containsActive)
  return containsActive(props.item)
})
const chevronClass = computed(() => ({
  'rotate-180': open.value && (props.depth === 0 || opensLeft.value),
}))

async function updatePosition() {
  await nextTick()
  await nextTick()

  const anchor = trigger.value
  const floatingPanel = panel.value
  if (!anchor || !floatingPanel) return

  const triggerRect = anchor.getBoundingClientRect()
  const parentPanel = anchor.closest<HTMLElement>('[data-horizontal-menu-panel]')
  const parentRect = parentPanel?.getBoundingClientRect()
  const viewportPadding = 8
  const gap = 8
  const panelRect = floatingPanel.getBoundingClientRect()
  const panelWidth = Math.min(
    Math.max(panelRect.width, floatingPanel.offsetWidth, 240),
    window.innerWidth - viewportPadding * 2,
  )
  const panelHeight = Math.min(
    Math.max(panelRect.height, floatingPanel.offsetHeight),
    window.innerHeight - viewportPadding * 2,
  )

  let left: number
  let top: number

  if (props.depth === 0) {
    left = Math.min(
      Math.max(triggerRect.left, viewportPadding),
      window.innerWidth - panelWidth - viewportPadding,
    )
    top = triggerRect.bottom + gap
    opensLeft.value = false
  } else {
    const rightCandidate = (parentRect?.right ?? triggerRect.right) + gap
    const leftCandidate = (parentRect?.left ?? triggerRect.left) - panelWidth - gap
    const fitsRight = rightCandidate + panelWidth <= window.innerWidth - viewportPadding
    const fitsLeft = leftCandidate >= viewportPadding

    opensLeft.value = !fitsRight && fitsLeft
    left = opensLeft.value ? leftCandidate : rightCandidate

    // If neither side fits completely, choose the side with more available space,
    // then clamp the panel to the viewport.
    if (!fitsRight && !fitsLeft) {
      const rightSpace = window.innerWidth - (parentRect?.right ?? triggerRect.right) - gap
      const leftSpace = (parentRect?.left ?? triggerRect.left) - gap
      opensLeft.value = leftSpace > rightSpace
      left = opensLeft.value
        ? (parentRect?.left ?? triggerRect.left) - panelWidth - gap
        : (parentRect?.right ?? triggerRect.right) + gap
    }

    top = triggerRect.top
  }

  position.value = {
    left: Math.max(viewportPadding, Math.min(left, window.innerWidth - panelWidth - viewportPadding)),
    top: Math.max(viewportPadding, Math.min(top, window.innerHeight - panelHeight - viewportPadding)),
  }
  positioned.value = true
}

function toggleMenu() {
  if (open.value) {
    open.value = false
    return
  }
  positioned.value = false
  open.value = true
  void updatePosition()
}

function onDocumentPointerDown(event: PointerEvent) {
  const target = event.target
  if (!(target instanceof Element)) {
    open.value = false
    return
  }

  // Only clicks inside this menu tree are considered internal. Other root menus
  // and the rest of the page correctly dismiss the currently open branch.
  if (target.closest('[data-horizontal-menu-branch="' + menuBranchId.value + '"]')) return
  open.value = false
}

function onScroll() {
  open.value = false
}
function onResize() {
  if (open.value) void updatePosition()
}

watch(() => route.fullPath, () => { open.value = false })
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
    class="relative"
    :class="depth === 0 ? 'w-max shrink-0' : 'w-full min-w-0'"
    :data-horizontal-menu-branch="menuBranchId"
  >
    <RouterLink
      v-if="!hasChildren && item.path"
      :to="item.path"
      class="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
      :class="active ? 'bg-primary-50 text-primary-700 dark:bg-primary-950/50 dark:text-primary-300' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'"
    >
      <component :is="icon" v-if="item.icon" class="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
      <span class="min-w-0 flex-1 truncate">{{ item.title }}</span>
    </RouterLink>

    <button
      v-else-if="hasChildren"
      ref="trigger"
      type="button"
      @click="toggleMenu"
      :aria-expanded="open"
      aria-haspopup="menu"
      class="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors"
      :class="active || open ? 'bg-primary-50 text-primary-700 dark:bg-primary-950/50 dark:text-primary-300' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'"
    >
      <component :is="icon" v-if="item.icon" class="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
      <span class="min-w-0 flex-1 truncate">{{ item.title }}</span>
      <component
        :is="depth === 0 ? ChevronDown : ChevronRight"
        class="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150"
        :class="chevronClass"
      />
    </button>

    <span v-else class="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-500 dark:text-slate-400">
      <component :is="icon" v-if="item.icon" class="h-4 w-4 shrink-0" />
      <span class="min-w-0 flex-1 truncate">{{ item.title }}</span>
    </span>

    <Teleport to="body">
      <div
        v-if="hasChildren && open"
        ref="panel"
        data-horizontal-menu-panel
        :data-horizontal-menu-branch="menuBranchId"
        role="menu"
        class="fixed z-[9999] box-border max-h-[calc(100vh-1rem)] min-w-60 max-w-[calc(100vw-1rem)] overflow-x-hidden overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl ring-1 ring-slate-950/5 dark:border-slate-700 dark:bg-slate-900 dark:ring-white/5"
        :style="{ top: position.top + 'px', left: position.left + 'px', visibility: positioned ? 'visible' : 'hidden' }"
      >
        <HorizontalMenuItem
          v-for="child in item.children"
          :key="child.id"
          :item="child"
          :depth="depth + 1"
          :branch-id="menuBranchId"
        />
      </div>
    </Teleport>
  </div>
</template>
