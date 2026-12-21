<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronDown } from '@lucide/vue'
import type { DynamicMenu } from '@/modules/auth'
import { getLucideIcon } from '@/shared/composables/useLucideIcon'

const props = defineProps<{ item: DynamicMenu }>()
const route = useRoute()
const open = ref(false)
const hasChildren = computed(() => !!props.item.children?.length)

function containsActive(item: DynamicMenu): boolean {
  if (item.path && route.path === item.path) return true
  return !!item.children?.some(containsActive)
}
const active = computed(() => containsActive(props.item))
const icon = computed(() => getLucideIcon(props.item.icon))
watch(() => route.path, () => { open.value = false })
</script>

<template>
  <div v-if="!item.is_divider" class="relative shrink-0">
    <RouterLink v-if="!hasChildren && item.path" :to="item.path" class="flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors" :class="active ? 'bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'">
      <component :is="icon" v-if="item.icon" class="h-4 w-4 shrink-0" />
      {{ item.title }}
    </RouterLink>
    <button v-else type="button" @click="open = !open" :aria-expanded="open" class="flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors" :class="active ? 'bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'">
      <component :is="icon" v-if="item.icon" class="h-4 w-4 shrink-0" />
      {{ item.title }}
      <ChevronDown class="h-3.5 w-3.5 transition-transform" :class="{ 'rotate-180': open }" />
    </button>
    <div v-if="hasChildren && open" class="absolute left-0 top-full z-[110] mt-1 max-h-[70vh] min-w-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
      <HorizontalMenuItem v-for="child in item.children" :key="child.id" :item="child" />
    </div>
  </div>
</template>
