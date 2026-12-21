<script setup lang="ts">
import { computed, nextTick, ref, watch, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import type { DynamicMenu } from '@/modules/auth'
import { getLucideIcon } from '@/shared/composables/useLucideIcon'

const props = withDefaults(defineProps<{ item: DynamicMenu; depth?: number }>(), { depth: 0 })
const route = useRoute()
const open = ref(false)
const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const position = ref({ top: 0, left: 0 })
const opensLeft = ref(false)
const hasChildren = computed(() => !!props.item.children?.length)

function containsActive(item: DynamicMenu): boolean {
  if (item.path && route.path === item.path) return true
  return !!item.children?.some(containsActive)
}
const active = computed(() => containsActive(props.item))
const icon = computed(() => getLucideIcon(props.item.icon))
const chevronClass = computed(() => ({
  'rotate-180': open.value && (props.depth === 0 || opensLeft.value),
}))

async function updatePosition() {
  await nextTick()
  const anchor = trigger.value
  if (!anchor) return

  const triggerRect = anchor.getBoundingClientRect()
  const parentPanel = anchor.closest<HTMLElement>('[data-horizontal-menu-panel]')
  const parentRect = parentPanel?.getBoundingClientRect()
  const panelWidth = Math.min(280, window.innerWidth - 16)
  const panelHeight = Math.min(panel.value?.offsetHeight || window.innerHeight * 0.7, window.innerHeight - 16)
  const gap = 8

  let left = triggerRect.left
  if (props.depth > 0 && parentRect) {
    const rightCandidate = parentRect.right + gap
    const leftCandidate = parentRect.left - panelWidth - gap
    opensLeft.value = rightCandidate + panelWidth > window.innerWidth - 8 && leftCandidate >= 8
    left = opensLeft.value ? leftCandidate : rightCandidate
  } else {
    opensLeft.value = false
    left = Math.max(8, Math.min(triggerRect.left, window.innerWidth - panelWidth - 8))
  }

  const top = props.depth === 0 ? triggerRect.bottom + gap : triggerRect.top
  position.value = {
    top: Math.max(8, Math.min(top, window.innerHeight - panelHeight - 8)),
    left: Math.max(8, Math.min(left, window.innerWidth - panelWidth - 8)),
  }
}

function toggleMenu() {
  open.value = !open.value
  if (open.value) void updatePosition()
}
function onDocumentPointerDown(event: PointerEvent) {
  const target = event.target as Node | null
  if (target && (trigger.value?.contains(target) || panel.value?.contains(target) || (target instanceof Element && target.closest('[data-horizontal-menu-panel]')))) return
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
  <div v-if="!item.is_divider" class="relative min-w-0">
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
      class="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors"
      :class="active || open ? 'bg-primary-50 text-primary-700 dark:bg-primary-950/50 dark:text-primary-300' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'"
    >
      <component :is="icon" v-if="item.icon" class="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
      <span class="min-w-0 flex-1 truncate">{{ item.title }}</span>
      <component :is="depth === 0 ? ChevronDown : ChevronRight" class="h-4 w-4 shrink-0 text-slate-400 transition-transform" :class="chevronClass" />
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
        class="fixed z-[9999] max-h-[min(70vh,calc(100vh-1rem))] min-w-60 max-w-[min(17.5rem,calc(100vw-1rem))] overflow-x-hidden overflow-y-auto rounded-xl border border-slate-200/90 bg-white p-2 shadow-[0_16px_48px_-18px_rgba(15,23,42,0.35)] ring-1 ring-black/[0.03] dark:border-slate-700 dark:bg-slate-900 dark:ring-white/[0.04]"
        :style="{ top: position.top + 'px', left: position.left + 'px' }"
      >
        <HorizontalMenuItem v-for="child in item.children" :key="child.id" :item="child" :depth="depth + 1" />
      </div>
    </Teleport>
  </div>
</template>
