<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { ChevronDown, Search, X, Check } from '@lucide/vue'

export interface SelectOption { id: string | number; label: string }

const props = defineProps<{ modelValue: (string | number)[]; options: SelectOption[]; label?: string; placeholder?: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: (string | number)[]] }>()

const isOpen = ref(false)
const searchQuery = ref('')
const rootRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const panelStyle = ref<Record<string, string>>({})

const filteredOptions = computed(() => {
  if (!searchQuery.value) return props.options
  return props.options.filter(opt => opt.label.toLowerCase().includes(searchQuery.value.toLowerCase()))
})

function updatePanelPosition(): void {
  const trigger = triggerRef.value
  if (!trigger) return
  const rect = trigger.getBoundingClientRect()
  const gap = 6
  const viewportPadding = 8
  const preferredHeight = Math.min(320, Math.max(180, window.innerHeight * 0.42))
  const spaceBelow = window.innerHeight - rect.bottom - viewportPadding
  const spaceAbove = rect.top - viewportPadding
  const placeAbove = spaceBelow < Math.min(preferredHeight, 220) && spaceAbove > spaceBelow
  const maxHeight = Math.max(120, Math.min(preferredHeight, placeAbove ? spaceAbove - gap : spaceBelow - gap))
  const width = Math.min(Math.max(rect.width, 240), window.innerWidth - viewportPadding * 2)
  const left = Math.min(Math.max(viewportPadding, rect.left), window.innerWidth - width - viewportPadding)
  panelStyle.value = {
    position: 'fixed',
    left: left + 'px',
    width: width + 'px',
    zIndex: '10050',
    maxHeight: maxHeight + 'px',
    ...(placeAbove
      ? { bottom: window.innerHeight - rect.top + gap + 'px' }
      : { top: rect.bottom + gap + 'px' }),
  }
}

async function openDropdown(): Promise<void> {
  isOpen.value = true
  searchQuery.value = ''
  await nextTick()
  updatePanelPosition()
}
function closeDropdown(): void { isOpen.value = false }
async function toggleDropdown(): Promise<void> {
  if (isOpen.value) closeDropdown()
  else await openDropdown()
}
function handleOption(id: string | number): void {
  const updated = [...props.modelValue]
  const index = updated.indexOf(id)
  if (index > -1) updated.splice(index, 1)
  else updated.push(id)
  emit('update:modelValue', updated)
}
function removeOption(id: string | number): void {
  emit('update:modelValue', props.modelValue.filter(item => item !== id))
}
function getLabel(id: string | number): string {
  return props.options.find(opt => opt.id === id)?.label || String(id)
}
function handleOutside(event: PointerEvent): void {
  const target = event.target as Node
  if (rootRef.value?.contains(target) || panelRef.value?.contains(target)) return
  closeDropdown()
}
function handleReposition(): void {
  if (isOpen.value) updatePanelPosition()
}
onMounted(() => {
  document.addEventListener('pointerdown', handleOutside, true)
  window.addEventListener('resize', handleReposition)
  window.addEventListener('scroll', handleReposition, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleOutside, true)
  window.removeEventListener('resize', handleReposition)
  window.removeEventListener('scroll', handleReposition, true)
})
</script>

<template>
  <div ref="rootRef" class="space-y-1.5">
    <label v-if="label" class="block text-xs font-medium text-slate-700">{{ label }}</label>
    <button
      ref="triggerRef"
      type="button"
      aria-haspopup="listbox"
      :aria-expanded="isOpen"
      @click="toggleDropdown"
      class="min-h-10.5 w-full rounded-xl border border-slate-300 bg-white p-2 flex flex-wrap items-center gap-1.5 cursor-pointer text-left focus:border-primary-500 focus:ring-3 focus:ring-primary-500/20 transition-all"
    >
      <span v-for="id in modelValue" :key="id" class="inline-flex items-center gap-1 rounded-lg bg-primary-50 px-2 py-1 text-xs font-medium text-primary-700 border border-primary-200">
        {{ getLabel(id) }}
        <span role="button" tabindex="-1" @click.stop="removeOption(id)" class="text-primary-400 hover:text-primary-700 cursor-pointer">
          <X class="w-3.5 h-3.5" />
        </span>
      </span>
      <span v-if="modelValue.length === 0" class="text-xs text-slate-400 px-1">{{ placeholder || 'Pilih opsi...' }}</span>
      <span class="ml-auto flex items-center pr-1 text-slate-400"><ChevronDown class="w-4 h-4" /></span>
    </button>

    <Teleport to="body">
      <div
        v-if="isOpen"
        ref="panelRef"
        :style="panelStyle"
        role="listbox"
        aria-multiselectable="true"
        class="flex flex-col rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden dark:border-slate-700 dark:bg-slate-900"
      >
        <div class="p-2.5 border-b border-slate-100 bg-slate-50 flex items-center gap-2 dark:border-slate-800 dark:bg-slate-950">
          <Search class="w-4 h-4 text-slate-400" />
          <input v-model="searchQuery" type="text" placeholder="Cari..." class="w-full bg-transparent text-xs text-slate-800 focus:outline-none dark:text-slate-100" @click.stop />
        </div>
        <div class="min-h-0 flex-1 overflow-y-auto divide-y divide-slate-100 smooth-scroll dark:divide-slate-800">
          <button
            v-for="opt in filteredOptions"
            :key="opt.id"
            type="button"
            role="option"
            :aria-selected="modelValue.includes(opt.id)"
            @click="handleOption(opt.id)"
            class="w-full px-3.5 py-2.5 text-xs flex items-center justify-between text-left hover:bg-slate-50 cursor-pointer transition-colors dark:hover:bg-slate-800"
            :class="modelValue.includes(opt.id) ? 'bg-primary-50/50 font-semibold text-primary-700 dark:bg-primary-950/40 dark:text-primary-300' : 'text-slate-700 dark:text-slate-200'"
          >
            <span>{{ opt.label }}</span>
            <Check v-if="modelValue.includes(opt.id)" class="w-4 h-4 text-primary-600" />
          </button>
          <div v-if="filteredOptions.length === 0" class="p-4 text-center text-xs text-slate-400">Tidak ada data ditemukan.</div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
