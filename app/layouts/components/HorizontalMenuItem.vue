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
const hasChildren = computed(() => !!props.item.children?.length)

function containsActive(item: DynamicMenu): boolean {
  if (item.path && route.path === item.path) return true
  return !!item.children?.some(containsActive)
}
const active = computed(() => containsActive(props.item))
const icon = computed(() => getLucideIcon(props.item.icon))

async function updatePosition() {
  await nextTick()
  if (!trigger.value) return
  const rect = trigger.value.getBoundingClientRect()
  const panelWidth = 240
  const panelHeight = Math.min(panel.value?.offsetHeight || window.innerHeight * 0.7, window.innerHeight - 16)
  let left = props.depth === 0 ? rect.left : rect.right
  if (left + panelWidth > window.innerWidth - 8) {
    left = props.depth === 0 ? window.innerWidth - panelWidth - 8 : rect.left - panelWidth
  }
  let top = props.depth === 0 ? rect.bottom + 4 : rect.top
  top = Math.max(8, Math.min(top, window.innerHeight - panelHeight - 8))
  position.value = { top, left: Math.max(8, left) }
}
function toggleMenu() {
  open.value = !open.value
  if (open.value) void updatePosition()
}
function onDocumentPointerDown(event: PointerEvent) {
  const target = event.target as Node | null
  if (target && (trigger.value?.contains(target) || panel.value?.contains(target))) return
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
  <div v-if="!item.is_divider" class="relative shrink-0">
    <RouterLink
      v-if="!hasChildren && item.path"
      :to="item.path"
      class="flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors"
      :class="active ? 'bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'"
    >
      <component :is="icon" v-if="item.icon" class="h-4 w-4 shrink-0" />
      {{ item.title }}
    </RouterLink>
    <button
      v-else-if="hasChildren"
      ref="trigger"
      type="button"
      @click="toggleMenu"
      :aria-expanded="open"
      class="flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors"
      :class="active ? 'bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'"
    >
      <component :is="icon" v-if="item.icon" class="h-4 w-4 shrink-0" />
      {{ item.title }}
      <component :is="depth === 0 ? ChevronDown : ChevronRight" class="h-3.5 w-3.5 shrink-0 transition-transform" :class="{ 'rotate-180': depth === 0 && open }" />
    </button>
    <span v-else class="flex items-center gap-2 whitespace-nowrap px-3 py-2 text-sm text-slate-500">
      <component :is="icon" v-if="item.icon" class="h-4 w-4 shrink-0" />
      {{ item.title }}
    </span>

    <Teleport to="body">
      <div
        v-if="hasChildren && open"
        ref="panel"
        class="fixed z-[9999] max-h-[70vh] min-w-60 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        :style="{ top: position.top + 'px', left: position.left + 'px' }"
      >
        <HorizontalMenuItem v-for="child in item.children" :key="child.id" :item="child" :depth="depth + 1" />
      </div>
    </Teleport>
  </div>
</template>
