<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { ChevronDown } from '@lucide/vue'
import type { DynamicMenu } from '@/modules/auth'
import { useLayout } from '@/app/layouts/composables/useLayout'
import { getLucideIcon } from '@/shared/composables/useLucideIcon'

type MenuItemWithDivider = Omit<DynamicMenu, 'is_divider'> & {
  is_divider?: string | number | boolean | null
  url?: string | null
}

const props = withDefaults(
  defineProps<{
    item: MenuItemWithDivider
    depth?: number
    mini?: boolean
  }>(),
  {
    depth: 0,
    mini: false,
  }
)

const route = useRoute()
const { closeMobileSidebar } = useLayout()

const isDivider = computed(() => {
  return props.item.is_divider === '1' || props.item.is_divider === 1 || props.item.is_divider === true || props.item.url === 'divider'
})

const hasChildren = computed(() => !isDivider.value && !!props.item.children?.length)

function checkDescendantActive(menu: DynamicMenu, currentPath: string): boolean {
  if (menu.path === '/' && currentPath === '/') return true
  if (menu.path !== '/' && menu.path && currentPath === menu.path) return true
  if (menu.children?.length) {
    return menu.children.some((child) => checkDescendantActive(child, currentPath))
  }
  return false
}

const isExactActive = computed(() => {
  if (isDivider.value) return false
  if (props.item.path === '/') return route.path === '/'
  return route.path === props.item.path
})

const isBranchActive = computed(() => !isDivider.value && checkDescendantActive(props.item as DynamicMenu, route.path))
const isExpanded = ref(hasChildren.value && isBranchActive.value)

watch(
  () => route.path,
  () => {
    if (hasChildren.value) {
      isExpanded.value = isBranchActive.value
    }
  }
)

const iconComponent = computed(() => getLucideIcon(props.item.icon))

const paddingLeftStyle = computed(() => {
  if (props.depth === 0) return '12px'
  if (props.depth === 1) return '38px'
  return '58px'
})

// ── Auto-scroll ke menu aktif (termasuk saat hard refresh) ──
const activeLinkRef = ref<unknown>(null)
let scrollTimer: ReturnType<typeof setTimeout> | null = null

function getDomElement(target: unknown): HTMLElement | null {
  if (!target) return null
  if (target instanceof HTMLElement) return target
  if (typeof target === 'object' && '$el' in target && target.$el instanceof HTMLElement) {
    return target.$el
  }
  return null
}

async function scrollToActiveMenu(isInitial = false) {
  if (!isExactActive.value) return
  await nextTick()
  if (scrollTimer) clearTimeout(scrollTimer)

  scrollTimer = setTimeout(() => {
    const el = getDomElement(activeLinkRef.value)
    el?.scrollIntoView({
      behavior: isInitial ? 'auto' : 'smooth',
      block: 'center',
    })
  }, 80)
}

let hasScrolledOnce = false

watch(
  [isExactActive, () => route.path, () => props.item.path],
  ([active]) => {
    if (active) {
      const initial = !hasScrolledOnce
      hasScrolledOnce = true
      void scrollToActiveMenu(initial)
    }
  },
  { immediate: true, flush: 'post' }
)
</script>

<template>
  <div class="relative group/mini">
    <!-- ============ DIVIDER ============ -->
    <template v-if="isDivider">
      <div v-if="mini && depth === 0" class="my-2 mx-2.5 border-t border-slate-200" role="separator" />

      <div v-else class="my-2 pr-3" :style="{ paddingLeft: paddingLeftStyle }" role="separator">
        <div v-if="item.title" class="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span class="truncate">{{ item.title }}</span>
          <span class="h-px flex-1 bg-slate-200" />
        </div>
        <div v-else class="border-t border-slate-200" />
      </div>
    </template>

    <!-- ============ MINI SIDEBAR (DEPTH 0) ============ -->
    <template v-else-if="mini && depth === 0">
      <RouterLink
        v-if="!hasChildren"
        :to="item.path"
        class="flex h-10 w-10 mx-auto items-center justify-center rounded-xl transition-colors"
        :class="isExactActive ? 'bg-primary-600 text-white shadow-xs' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'"
      >
        <component :is="iconComponent" class="w-4.5 h-4.5" />
      </RouterLink>

      <div
        v-else
        class="flex h-10 w-10 mx-auto items-center justify-center rounded-xl transition-colors cursor-pointer"
        :class="isBranchActive ? 'bg-primary-50 text-primary-600' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'"
      >
        <component :is="iconComponent" class="w-4.5 h-4.5" />
      </div>

      <div
        v-if="!hasChildren"
        class="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 hidden group-hover/mini:block z-50 whitespace-nowrap rounded-lg bg-slate-800 px-2.5 py-1.5 text-sm font-medium text-white shadow-lg"
      >
        {{ item.title }}
      </div>

      <div v-else class="absolute left-full top-0 pl-2 hidden group-hover/mini:block z-50">
        <div class="w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          <div class="px-2.5 py-1.5 text-sm font-bold text-slate-800 border-b border-slate-100 mb-1">
            {{ item.title }}
          </div>
          <SidebarTreeItem v-for="child in item.children" :key="child.id" :item="child" :depth="1" :mini="false" />
        </div>
      </div>
    </template>

    <!-- ============ NORMAL / TREE ITEM ============ -->
    <template v-else>
      <button
        v-if="hasChildren"
        type="button"
        @click="isExpanded = !isExpanded"
        class="flex w-full items-center justify-between rounded-lg py-2 pr-3 text-left text-sm transition-colors cursor-pointer"
        :class="[
          depth === 0 && isBranchActive
            ? 'bg-primary-50/70 text-primary-700 font-semibold'
            : isBranchActive
              ? 'text-slate-900 font-semibold hover:bg-slate-100'
              : 'text-slate-600 font-medium hover:bg-slate-100 hover:text-slate-900',
        ]"
        :style="{ paddingLeft: paddingLeftStyle }"
      >
        <span class="flex items-center gap-2.5 truncate">
          <component
            v-if="depth === 0 || item.icon"
            :is="iconComponent"
            class="shrink-0"
            :class="[depth === 0 ? 'w-4 h-4' : 'w-3.5 h-3.5', isBranchActive ? 'text-primary-600' : 'text-slate-400']"
          />
          <span v-else class="h-1.5 w-1.5 rounded-full shrink-0" :class="isBranchActive ? 'bg-primary-600' : 'bg-slate-300'" />
          <span class="truncate">{{ item.title }}</span>
        </span>

        <ChevronDown
          class="w-3.5 h-3.5 text-slate-400 transition-transform duration-200 shrink-0"
          :class="{ 'rotate-180 text-primary-600': isExpanded }"
        />
      </button>

      <RouterLink
        v-else
        :ref="
          (el) => {
            if (isExactActive) activeLinkRef = el
          }
        "
        :to="item.path"
        @click="closeMobileSidebar"
        class="flex items-center gap-2.5 rounded-lg py-2 pr-3 text-sm transition-colors"
        :class="[
          isExactActive
            ? 'bg-primary-50 text-primary-700 font-semibold'
            : 'text-slate-600 font-medium hover:bg-slate-100 hover:text-slate-900',
        ]"
        :style="{ paddingLeft: paddingLeftStyle }"
      >
        <component
          v-if="depth === 0 || item.icon"
          :is="iconComponent"
          class="shrink-0"
          :class="[depth === 0 ? 'w-4 h-4' : 'w-3.5 h-3.5', isExactActive ? 'text-primary-600' : 'text-slate-400']"
        />
        <span
          v-else
          class="h-1.5 w-1.5 rounded-full shrink-0 transition-transform"
          :class="isExactActive ? 'bg-primary-600 scale-125' : 'bg-slate-300'"
        />
        <span class="truncate">{{ item.title }}</span>
      </RouterLink>

      <div v-if="hasChildren && isExpanded" class="mt-0.5 space-y-0.5 relative">
        <span
          class="pointer-events-none absolute top-1 bottom-1 w-px bg-slate-200/80"
          :style="{ left: depth === 0 ? '19px' : depth === 1 ? '38px' : '54px' }"
        />
        <SidebarTreeItem v-for="child in item.children" :key="child.id" :item="child" :depth="depth + 1" :mini="false" />
      </div>
    </template>
  </div>
</template>
