<script setup lang="ts">
import { computed, onUnmounted, watch } from 'vue'
import { X } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    open: boolean
    title?: string
  }>(),
  {
    title: 'Pembayaran Transaksi',
  }
)

const emit = defineEmits<{
  close: []
}>()

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.open) {
    emit('close')
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      document.addEventListener('keydown', onKeydown)
    } else {
      document.removeEventListener('keydown', onKeydown)
    }
  },
  { immediate: true }
)

onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
})

const dialogClass = computed(() => (props.open ? 'opacity-100 scale-100' : 'opacity-0 scale-95'))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/50 p-2 backdrop-blur-[1px] sm:p-4"
      @click.self="emit('close')"
    >
      <section
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        class="flex h-[min(760px,94dvh)] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl transition-all dark:border-slate-700 dark:bg-slate-900"
        :class="dialogClass"
      >
        <header class="flex shrink-0 items-center justify-between border-b border-slate-200 px-3 py-2.5 dark:border-slate-800 sm:px-4">
          <h2 class="text-sm font-bold text-slate-800 dark:text-slate-100">
            {{ title }}
          </h2>

          <button
            type="button"
            aria-label="Tutup modal"
            class="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
            @click="emit('close')"
          >
            <X class="h-4 w-4" />
          </button>
        </header>

        <div class="min-h-0 flex-1 overflow-hidden">
          <slot />
        </div>
      </section>
    </div>
  </Teleport>
</template>
