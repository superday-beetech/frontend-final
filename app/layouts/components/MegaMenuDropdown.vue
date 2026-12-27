<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick } from 'vue' // 'computed' tidak perlu di sini
import { LayoutGrid, ArrowUpRight } from '@lucide/vue'
import { useNavigationStore } from '@/app/navigation'
import { getLucideIcon } from '@/shared/composables/useLucideIcon'

const isOpen = ref(false)
const dropdownRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLButtonElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const panelStyle = ref<Record<string, string>>({})

const navigation = useNavigationStore()

function handleClickOutside(e: MouseEvent) {
  const target = e.target as Node
  if (dropdownRef.value?.contains(target) || triggerRef.value?.contains(target) || panelRef.value?.contains(target)) return
  isOpen.value = false
}

function updatePanelPosition() {
  if (window.innerWidth < 640) {
    panelStyle.value = {}
    return
  }
  const rect = triggerRef.value?.getBoundingClientRect()
  if (!rect) return
  const width = Math.min(460, window.innerWidth - 16)
  const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8)
  const estimatedHeight = Math.min(520, window.innerHeight - 16)
  const top = Math.min(rect.bottom + 10, window.innerHeight - estimatedHeight - 8)
  panelStyle.value = { position: 'fixed', left: left + 'px', top: Math.max(8, top) + 'px', width: width + 'px', maxHeight: 'min(70vh, 520px)', zIndex: '10060' }
}
function handleReposition() { if (isOpen.value) updatePanelPosition() }
async function toggleMenu() {
  isOpen.value = !isOpen.value
  if (isOpen.value) {
    await nextTick()
    updatePanelPosition()
  }
}
onMounted(() => {
  document.addEventListener('pointerdown', handleClickOutside, true)
  window.addEventListener('resize', handleReposition)
  window.addEventListener('scroll', handleReposition, true)
})
onUnmounted(() => {
  document.removeEventListener('pointerdown', handleClickOutside, true)
  window.removeEventListener('resize', handleReposition)
  window.removeEventListener('scroll', handleReposition, true)
})
</script>

<template>
  <div ref="dropdownRef" class="relative">
    <button
      type="button"
      ref="triggerRef"
      @click="toggleMenu"
      title="Pintasan Aplikasi"
      class="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
      :class="{ 'bg-primary-50 text-primary-600': isOpen }"
    >
      <LayoutGrid class="w-4.5 h-4.5" />
    </button>

    <Teleport to="body">
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 translate-y-1 scale-98"
      enter-to-class="opacity-100 translate-y-0 scale-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100 translate-y-0 scale-100"
      leave-to-class="opacity-0 translate-y-1 scale-98"
    >
      <div
        v-if="isOpen"
        ref="panelRef"
        :style="panelStyle"
        class="fixed left-3 right-3 top-15 sm:left-auto sm:right-auto sm:top-auto sm:mt-0 max-h-[min(70vh,520px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl z-[10060] dark:border-slate-700 dark:bg-slate-900"
      >
        <div class="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div>
            <h4 class="text-xs font-bold text-slate-800">Pintasan Modul & Aplikasi</h4>
            <p class="text-[11px] text-slate-400">Akses cepat ke fitur operasional utama</p>
          </div>
          <span class="rounded-md bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-primary-700">Cakra Suite</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <RouterLink
            v-for="item in navigation.visibleApps"
            :key="item.id"
            :to="item.path"
            @click="isOpen = false"
            class="group flex items-start gap-3 rounded-xl p-2.5 hover:bg-slate-50 border border-transparent hover:border-slate-200/80 transition-all"
          >
            <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-700">
              <!-- Tambahan class w-4.5 h-4.5 agar ukuran ikon pas -->
              <component :is="getLucideIcon(item.icon)" class="w-4.5 h-4.5" />
            </div>

            <div class="flex-1 min-w-0 leading-tight">
              <div class="flex items-center justify-between gap-1">
                <span class="text-xs font-semibold text-slate-800 group-hover:text-primary-600 truncate">
                  {{ item.title }}
                </span>
                <ArrowUpRight class="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 shrink-0" />
              </div>
              <div class="text-[11px] text-slate-400 mt-0.5 truncate">{{ item.description }}</div>
            </div>
          </RouterLink>
        </div>
      </div>
    </Transition>
    </Teleport>
  </div>
</template>
