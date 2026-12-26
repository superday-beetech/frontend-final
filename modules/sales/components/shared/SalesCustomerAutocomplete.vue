<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { AlertCircle, Search, UserRound, X } from '@lucide/vue'
import customerService from '../../services/customer.service'
import type { Customer } from '../../types/customer'

const props = withDefaults(defineProps<{
  modelValue: number | string | null
  disabled?: boolean
  placeholder?: string
  label?: string
  required?: boolean
  allowClear?: boolean
  minCharacters?: number
  limit?: number
}>(), {
  disabled: false,
  placeholder: 'Cari nama, kode, atau nomor telepon…',
  label: 'Pelanggan',
  required: false,
  allowClear: true,
  minCharacters: 2,
  limit: 15,
})
const emit = defineEmits<{ 'update:modelValue': [value: number | null]; select: [customer: Customer | null] }>()

const root = ref<HTMLElement | null>(null)
const query = ref('')
const selected = ref<Customer | null>(null)
const results = ref<Customer[]>([])
const loading = ref(false)
const error = ref('')
const open = ref(false)
const activeIndex = ref(-1)
let timer: ReturnType<typeof setTimeout> | undefined
let requestId = 0

const hasSelection = computed(() => selected.value !== null)
const showDropdown = computed(() => open.value && !hasSelection.value && !props.disabled)

function invalidate(): number {
  requestId += 1
  if (timer) clearTimeout(timer)
  timer = undefined
  loading.value = false
  return requestId
}

async function loadById(id: number): Promise<void> {
  const current = invalidate()
  try {
    const customer = await customerService.getById(id)
    if (current !== requestId) return
    selected.value = customer && Number(customer.is_active) === 1 ? customer : null
  } catch {
    if (current === requestId) selected.value = null
  }
}

async function searchCustomers(term: string): Promise<void> {
  const normalized = term.trim()
  if (normalized.length < props.minCharacters || props.disabled) {
    results.value = []
    loading.value = false
    return
  }
  const current = ++requestId
  loading.value = true
  error.value = ''
  try {
    const response = await customerService.getAll({ page: 1, per_page: props.limit, search: normalized, is_active: 1 })
    if (current !== requestId) return
    results.value = (response.items ?? []).filter(customer => Number(customer.is_active) === 1)
    activeIndex.value = results.value.length ? 0 : -1
    open.value = true
  } catch (cause) {
    if (current !== requestId) return
    results.value = []
    error.value = cause instanceof Error ? cause.message : 'Pencarian pelanggan gagal.'
    open.value = true
  } finally {
    if (current === requestId) loading.value = false
  }
}

watch(query, (value) => {
  if (hasSelection.value) return
  if (timer) clearTimeout(timer)
  error.value = ''
  const term = value.trim()
  if (term.length < props.minCharacters) {
    invalidate()
    results.value = []
    open.value = false
    return
  }
  open.value = true
  loading.value = true
  timer = setTimeout(() => { void searchCustomers(term) }, 250)
})

watch(() => props.modelValue, (value) => {
  const id = Number(value)
  if (!value || !Number.isSafeInteger(id) || id < 1) {
    selected.value = null
    return
  }
  if (selected.value?.id !== id) void loadById(id)
}, { immediate: true })

function choose(customer: Customer): void {
  if (props.disabled) return
  invalidate()
  selected.value = customer
  query.value = ''
  results.value = []
  open.value = false
  error.value = ''
  emit('update:modelValue', Number(customer.id))
  emit('select', customer)
}

function clear(): void {
  if (props.disabled) return
  invalidate()
  selected.value = null
  query.value = ''
  results.value = []
  open.value = false
  error.value = ''
  emit('update:modelValue', null)
  emit('select', null)
}

function onOutside(event: MouseEvent): void {
  if (root.value && !root.value.contains(event.target as Node)) open.value = false
}
function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') { open.value = false; return }
  if (event.key === 'ArrowDown' && results.value.length) {
    event.preventDefault()
    activeIndex.value = Math.min(activeIndex.value + 1, results.value.length - 1)
  } else if (event.key === 'ArrowUp' && results.value.length) {
    event.preventDefault()
    activeIndex.value = Math.max(activeIndex.value - 1, 0)
  } else if (event.key === 'Enter' && open.value && results.value[activeIndex.value]) {
    event.preventDefault()
    choose(results.value[activeIndex.value])
  }
}

onMounted(() => document.addEventListener('mousedown', onOutside))
onBeforeUnmount(() => {
  invalidate()
  document.removeEventListener('mousedown', onOutside)
})
</script>

<template>
  <div ref="root" class="relative w-full">
    <label class="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
      {{ label }}<span v-if="required" class="ml-1 text-rose-500" aria-hidden="true">*</span>
    </label>
    <div v-if="selected" class="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-primary-200 bg-primary-50/70 px-3 py-2 dark:border-primary-900/70 dark:bg-primary-950/20">
      <div class="flex min-w-0 items-center gap-2.5">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-primary-700 ring-1 ring-primary-100 dark:bg-slate-900 dark:text-primary-300 dark:ring-primary-900"><UserRound class="h-4 w-4" /></span>
        <span class="min-w-0"><span class="block truncate text-sm font-semibold text-slate-900 dark:text-white">{{ selected.name }}</span><span class="block truncate text-[11px] text-slate-500">{{ selected.code }}<span v-if="selected.phone"> · {{ selected.phone }}</span></span></span>
      </div>
      <button v-if="allowClear" type="button" :disabled="disabled" class="rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-slate-700 disabled:opacity-40 dark:hover:bg-slate-800 dark:hover:text-white" aria-label="Ganti pelanggan" @click="clear"><X class="h-4 w-4" /></button>
    </div>
    <div v-else class="relative">
      <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input v-model="query" type="search" :disabled="disabled" :placeholder="placeholder" :aria-expanded="showDropdown" aria-autocomplete="list" class="h-11 w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15 disabled:cursor-not-allowed disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-900" @focus="query.trim().length >= minCharacters && (open = true)" @keydown="onKeydown" />
      <div v-if="showDropdown" class="absolute inset-x-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900">
        <div v-if="loading" class="px-4 py-3 text-xs text-slate-500">Mencari pelanggan…</div>
        <div v-else-if="error" class="flex items-start gap-2 px-4 py-3 text-xs text-rose-600"><AlertCircle class="h-4 w-4 shrink-0" />{{ error }}</div>
        <div v-else-if="!results.length" class="px-4 py-4 text-center text-xs text-slate-500">Pelanggan tidak ditemukan.</div>
        <div v-else class="max-h-64 overflow-y-auto py-1" role="listbox">
          <button v-for="(customer, index) in results" :key="customer.id" type="button" role="option" :aria-selected="index === activeIndex" class="flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-slate-50 focus:bg-slate-50 focus:outline-none dark:hover:bg-slate-800 dark:focus:bg-slate-800" :class="index === activeIndex ? 'bg-slate-50 dark:bg-slate-800' : ''" @mouseenter="activeIndex = index" @click="choose(customer)">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800"><UserRound class="h-4 w-4" /></span>
            <span class="min-w-0 flex-1"><span class="block truncate text-sm font-medium text-slate-800 dark:text-slate-100">{{ customer.name }}</span><span class="block truncate text-[11px] text-slate-500">{{ customer.code }}<span v-if="customer.phone"> · {{ customer.phone }}</span></span></span>
          </button>
        </div>
      </div>
    </div>
    <p v-if="required && !selected && !query" class="mt-1.5 text-[11px] text-slate-400">Pilih pelanggan yang akan menerima pesanan.</p>
  </div>
</template>
