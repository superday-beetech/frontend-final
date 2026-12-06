<script setup lang="ts">
import { ref, computed, onBeforeUnmount, onMounted, watch, nextTick } from 'vue'

import PosIcon from '../shared/PosIcon.vue'
import customerService from '../../../services/customer.service.ts'
import type { Customer } from '../../../types/customer.ts'

interface Props {
  modelValue: number | string | null
  disabled?: boolean
  placeholder?: string
  label?: string
  required?: boolean
  allowClear?: boolean
  minCharacters?: number
  limit?: number
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  placeholder: 'Cari nama, kode, atau scan barcode...',
  label: 'Pelanggan',
  required: false,
  allowClear: true,
  minCharacters: 2,
  limit: 15,
})

const emit = defineEmits<{
  (event: 'update:modelValue', value: number | null): void
  (event: 'select', customer: Customer | null): void
}>()

const keyword = ref('')
const selectedCustomer = ref<Customer | null>(null)
const results = ref<Customer[]>([])

const loading = ref(false)
const dropdownOpen = ref(false)

const errorMessage = ref('')
const infoMessage = ref('')

const activeIndex = ref(-1)
const resultsRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLElement | null>(null)

const dropdownStyle = ref<Record<string, string>>({})

let debounceTimer: ReturnType<typeof setTimeout> | null = null
let requestSequence = 0

const hasSelection = computed(() => selectedCustomer.value !== null)

function normalize(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
}

function isExactMatch(customer: Customer, value: string): boolean {
  const target = normalize(value)
  if (!target) return false
  return [customer.code, customer.member_number, customer.barcode, customer.phone].some((item) => normalize(item) === target)
}

function getCustomerType(customer: Customer): string {
  return customer.member_number ? 'Anggota' : 'Umum'
}

function getCustomerIdentifier(customer: Customer): string {
  return [
    customer.code ? `Kode: ${customer.code}` : null,
    customer.member_number ? `Anggota: ${customer.member_number}` : null,
    customer.phone ? `Telp: ${customer.phone}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

function clearTimer(): void {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
}

function resetMessages(): void {
  errorMessage.value = ''
  infoMessage.value = ''
}

function invalidateRequests(): void {
  requestSequence++
  clearTimer()
  loading.value = false
}

async function searchCustomers(searchTerm: string, exactLookup = false): Promise<void> {
  const term = searchTerm.trim()

  if (props.disabled || term.length < props.minCharacters) {
    results.value = []
    dropdownOpen.value = false
    loading.value = false
    return
  }

  const currentSequence = ++requestSequence
  loading.value = true
  resetMessages()

  try {
    const response = await customerService.getAll({
      page: 1,
      per_page: props.limit,
      search: term,
      is_active: 1,
    })

    if (currentSequence !== requestSequence) return

    const customers = response.items ?? []
    results.value = customers.filter((customer) => Number(customer.is_active) === 1)

    if (exactLookup) {
      const exactCustomer = results.value.find((customer) => isExactMatch(customer, term))
      if (exactCustomer) {
        selectCustomer(exactCustomer)
        return
      }
      dropdownOpen.value = results.value.length > 0
      infoMessage.value =
        results.value.length > 0
          ? 'Tidak ditemukan kecocokan persis. Silakan pilih pelanggan dari hasil pencarian.'
          : 'Pelanggan tidak ditemukan.'
      return
    }

    dropdownOpen.value = results.value.length > 0
    if (results.value.length === 0) {
      infoMessage.value = 'Pelanggan tidak ditemukan.'
    }
  } catch (error: unknown) {
    if (currentSequence !== requestSequence) return
    results.value = []
    dropdownOpen.value = false
    errorMessage.value = error instanceof Error ? error.message : 'Terjadi kesalahan saat mencari pelanggan.'
  } finally {
    if (currentSequence === requestSequence) {
      loading.value = false
    }
  }
}

function handleInput(): void {
  if (props.disabled) return

  resetMessages()
  selectedCustomer.value = null

  if (props.modelValue !== null) {
    emit('update:modelValue', null)
    emit('select', null)
  }

  invalidateRequests()
  results.value = []
  activeIndex.value = -1
  const term = keyword.value.trim()

  if (term.length < props.minCharacters) {
    dropdownOpen.value = false
    return
  }

  debounceTimer = setTimeout(() => {
    void searchCustomers(term)
  }, 300)
}

async function handleEnter(): Promise<void> {
  if (props.disabled) return

  if (dropdownOpen.value && activeIndex.value >= 0 && results.value[activeIndex.value]) {
    selectCustomer(results.value[activeIndex.value])
    return
  }

  clearTimer()
  invalidateRequests()
  resetMessages()

  const term = keyword.value.trim()
  if (!term) return
  await searchCustomers(term, true)
}

function closeDropdown(): void {
  dropdownOpen.value = false
  activeIndex.value = -1
}

function selectCustomer(customer: Customer): void {
  if (props.disabled) return
  invalidateRequests()

  selectedCustomer.value = customer
  keyword.value = ''
  results.value = []
  dropdownOpen.value = false
  resetMessages()

  emit('update:modelValue', Number(customer.id))
  emit('select', customer)
}

function clearSelection(): void {
  if (props.disabled) return
  invalidateRequests()

  selectedCustomer.value = null
  keyword.value = ''
  results.value = []
  dropdownOpen.value = false
  resetMessages()

  emit('update:modelValue', null)
  emit('select', null)
}

function handleFocus(): void {
  if (results.value.length > 0) {
    dropdownOpen.value = true
  }
}

function handleOutsideClick(event: MouseEvent): void {
  const target = event.target as HTMLElement | null
  if (!target?.closest('.customer-autocomplete') && !target?.closest('.customer-dropdown-portal')) {
    closeDropdown()
  }
}

async function loadCustomerById(id: number): Promise<void> {
  const currentSequence = ++requestSequence
  try {
    const response = await customerService.getById(id)
    if (currentSequence !== requestSequence) return
    const customer = response
    selectedCustomer.value = customer && Number(customer.is_active) === 1 ? customer : null
  } catch {
    if (currentSequence !== requestSequence) return
    selectedCustomer.value = null
  }
}

// ============================================
// POSITIONING (Teleport)
// ============================================
function updateDropdownPosition() {
  if (!triggerRef.value) return
  const rect = triggerRef.value.getBoundingClientRect()
  dropdownStyle.value = {
    position: 'fixed',
    left: `${rect.left}px`,
    top: `${rect.bottom + 4}px`,
    width: `${rect.width}px`,
    zIndex: '9999',
  }
}

watch(dropdownOpen, async (open) => {
  if (open) {
    await nextTick()
    updateDropdownPosition()
    window.addEventListener('scroll', updateDropdownPosition, true)
    window.addEventListener('resize', updateDropdownPosition)
  } else {
    window.removeEventListener('scroll', updateDropdownPosition, true)
    window.removeEventListener('resize', updateDropdownPosition)
  }
})

watch(
  () => props.modelValue,
  (value) => {
    if (value === null || value === undefined || value === '') {
      selectedCustomer.value = null
      return
    }
    const customerId = Number(value)
    if (!Number.isSafeInteger(customerId) || customerId <= 0) {
      selectedCustomer.value = null
      return
    }
    if (selectedCustomer.value?.id !== customerId) {
      void loadCustomerById(customerId)
    }
  },
  { immediate: true }
)

watch(activeIndex, async () => {
  await nextTick()
  const buttons = resultsRef.value?.querySelectorAll('button')
  if (buttons && activeIndex.value >= 0) {
    buttons[activeIndex.value]?.scrollIntoView({ block: 'nearest' })
  }
})

function move(step: 1 | -1): void {
  const total = results.value.length
  if (!total) return
  if (activeIndex.value < 0) {
    activeIndex.value = 0
  } else {
    activeIndex.value = (activeIndex.value + step + total) % total
  }
}

onMounted(() => {
  document.addEventListener('click', handleOutsideClick)
})

onBeforeUnmount(() => {
  clearTimer()
  requestSequence++
  document.removeEventListener('click', handleOutsideClick)
  window.removeEventListener('scroll', updateDropdownPosition, true)
  window.removeEventListener('resize', updateDropdownPosition)
})
</script>

<template>
  <div class="customer-autocomplete relative w-full transition-all duration-300">
    <!-- STATE 1: PELANGGAN DIPILIH -->
    <div
      v-if="hasSelection && selectedCustomer"
      class="flex items-center justify-between rounded-b-2xl border border-emerald-200/60 bg-linear-to-r from-emerald-50 to-emerald-100/30 px-3 py-1.5 shadow-sm dark:border-emerald-900/50 dark:from-emerald-950/20 dark:to-emerald-900/10 transition-all duration-300"
    >
      <div class="flex items-center gap-2 min-w-0">
        <div
          class="relative flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-200 text-emerald-800 font-bold text-xs shadow-inner ring-2 ring-white dark:ring-emerald-950"
        >
          {{ selectedCustomer.name.charAt(0).toUpperCase() }}
          <span
            class="absolute -bottom-0.5 -right-0.5 flex size-3 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900"
          >
            <PosIcon name="check" :size="7" class="text-white" />
          </span>
        </div>

        <div class="min-w-0 flex flex-col">
          <div class="flex items-center gap-1.5">
            <span class="font-bold text-xs text-slate-800 dark:text-slate-100 truncate">{{ selectedCustomer.name }}</span>
            <span
              class="pos-badge text-[8px] px-1.5 py-0 uppercase tracking-wider font-bold"
              :class="selectedCustomer.member_number ? 'bg-emerald-200 text-emerald-800' : 'bg-slate-200 text-slate-600'"
            >
              {{ getCustomerType(selectedCustomer) }}
            </span>
          </div>
          <span class="text-[9px] text-slate-500 truncate">{{ getCustomerIdentifier(selectedCustomer) }}</span>
        </div>
      </div>

      <button
        v-if="allowClear"
        type="button"
        class="flex size-6 items-center justify-center rounded-full text-slate-400 hover:bg-rose-100 hover:text-rose-600 transition-colors"
        :disabled="disabled"
        @click="clearSelection"
        title="Hapus pelanggan"
      >
        <PosIcon name="x" :size="12" />
      </button>
    </div>

    <!-- STATE 2: INPUT PENCARIAN -->
    <div v-else class="relative">
      <div ref="triggerRef" class="relative flex items-center group">
        <PosIcon
          name="user-round-search"
          class="absolute left-3 text-slate-400 group-focus-within:text-primary-500 transition-colors"
          :size="16"
        />
        <input
          v-model="keyword"
          type="text"
          class="pos-input pl-9 pr-16 w-full bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 dark:focus:ring-primary-900/30 rounded-md text-sm shadow-sm transition-all placeholder:text-slate-400"
          :placeholder="placeholder"
          :disabled="disabled"
          autocomplete="off"
          @input="handleInput"
          @keydown.enter.prevent="handleEnter"
          @keydown.down.prevent="move(1)"
          @keydown.up.prevent="move(-1)"
          @focus="handleFocus"
          @keydown.esc="closeDropdown"
        />
        <div class="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
          <span v-if="loading" class="pos-spinner pos-spinner-sm text-primary-600"></span>
          <kbd
            v-if="!loading"
            class="pointer-events-none rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-400 shadow-sm"
          >
            F2
          </kbd>
        </div>
      </div>
    </div>

    <!-- PESAN ERROR -->
    <div v-if="errorMessage" class="mt-1.5 flex items-center gap-1 text-[10px] text-rose-600 bg-rose-50 px-2 py-0.5 rounded">
      <PosIcon name="circle-alert" :size="10" />
      {{ errorMessage }}
    </div>

    <!-- DROPDOWN TELEPORT KE BODY -->
    <Teleport to="body">
      <div
        v-if="dropdownOpen && results.length > 0"
        ref="resultsRef"
        class="customer-dropdown-portal overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
        :style="dropdownStyle"
      >
        <div class="max-h-60 overflow-y-auto p-1">
          <button
            v-for="(customer, index) in results"
            :key="customer.id"
            type="button"
            class="flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition-colors"
            :class="
              index === activeIndex
                ? 'bg-primary-50 dark:bg-primary-500/10 ring-1 ring-inset ring-primary-200 dark:ring-primary-800'
                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
            "
            @click="selectCustomer(customer)"
            @mouseenter="activeIndex = index"
          >
            <div
              class="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
            >
              <PosIcon name="user" :size="14" />
            </div>
            <div class="min-w-0 flex-1">
              <div class="font-semibold text-xs text-slate-800 dark:text-slate-100 truncate">{{ customer.name }}</div>
              <div class="text-[10px] text-slate-500 truncate">{{ getCustomerIdentifier(customer) }}</div>
            </div>
            <span class="pos-badge text-[9px] px-2 py-0.5" :class="customer.member_number ? 'pos-badge-success' : 'pos-badge-neutral'">
              {{ getCustomerType(customer) }}
            </span>
          </button>
        </div>
        <div
          class="border-t border-slate-100 bg-slate-50/80 px-3 py-1 flex items-center justify-between text-[9px] text-slate-400 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <span class="flex items-center gap-1">
            <kbd class="rounded bg-white px-1 border border-slate-200 dark:bg-slate-800 dark:border-slate-700">↑</kbd>
            <kbd class="rounded bg-white px-1 border border-slate-200 dark:bg-slate-800 dark:border-slate-700">↓</kbd>
            navigasi
          </span>
          <span class="flex items-center gap-1">
            <kbd class="rounded bg-white px-1 border border-slate-200 dark:bg-slate-800 dark:border-slate-700">Enter</kbd>
            pilih
          </span>
        </div>
      </div>

      <!-- Empty State -->
      <div
        v-if="dropdownOpen && results.length === 0 && keyword.length >= minCharacters && !loading"
        class="customer-dropdown-portal overflow-hidden rounded-xl border border-slate-200 bg-white p-3 text-center text-xs text-slate-500 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        :style="dropdownStyle"
      >
        <PosIcon name="user-round-x" :size="20" class="mx-auto mb-1.5 text-slate-300" />
        Pelanggan tidak ditemukan.
      </div>
    </Teleport>
  </div>
</template>
