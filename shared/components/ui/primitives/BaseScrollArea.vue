<script setup lang="ts">
import { computed, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    maxHeight?: string | null
    axis?: 'y' | 'x' | 'both'
    focusable?: boolean
  }>(),
  {
    maxHeight: '18rem',
    axis: 'y',
    focusable: false,
  }
)

const containerRef = ref<HTMLElement | null>(null)

const overflowClass = computed(() => {
  switch (props.axis) {
    case 'x':
      return 'overflow-x-auto overflow-y-hidden'
    case 'both':
      return 'overflow-auto'
    case 'y':
    default:
      return 'overflow-y-auto overflow-x-hidden'
  }
})

function scrollToStart(): void {
  containerRef.value?.scrollTo({ top: 0, left: 0, behavior: 'smooth' })
}

function scrollToEnd(): void {
  const el = containerRef.value
  if (!el) return
  el.scrollTo({ top: el.scrollHeight, left: el.scrollWidth, behavior: 'smooth' })
}

function scrollToTop(): void {
  containerRef.value?.scrollTo({ top: 0, behavior: 'smooth' })
}

function scrollToBottom(): void {
  const el = containerRef.value
  if (!el) return
  el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
}

function getElement(): HTMLElement | null {
  return containerRef.value
}

defineExpose({
  scrollToStart,
  scrollToEnd,
  scrollToTop,
  scrollToBottom,
  getElement,
})
</script>

<template>
  <div
    ref="containerRef"
    :tabindex="focusable ? 0 : undefined"
    class="smooth-scroll"
    :class="[overflowClass, focusable ? 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500' : '']"
    :style="maxHeight ? { maxHeight } : undefined"
  >
    <slot />
  </div>
</template>
