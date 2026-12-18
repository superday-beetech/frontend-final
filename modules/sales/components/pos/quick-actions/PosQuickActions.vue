<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import PosIcon from '../shared/PosIcon.vue'

type ShortcutAction =
  'new-transaction' | 'cash-out' | 'promo' | 'price-check' | 'open-shift' | 'close-shift' | 'shift-report' | 'hold-transaction' | 'held-transactions' | 'sales-history' | 'cancel-transaction'

type ShortcutItem = {
  id: ShortcutAction
  label: string
  icon: string
  key: string
}

const emit = defineEmits<{
  action: [value: ShortcutAction]
}>()

const actions: ShortcutItem[] = [
  { id: 'new-transaction', label: 'Transaksi Baru', icon: 'plus', key: 'N' },
  { id: 'cash-out', label: 'Kas Keluar', icon: 'wallet', key: 'O' },
  { id: 'promo', label: 'Promo', icon: 'badge-percent', key: 'P' },
  { id: 'price-check', label: 'Cek Harga', icon: 'search', key: 'C' },
  { id: 'open-shift', label: 'Open Shift', icon: 'panel-top-open', key: 'S' },
  { id: 'close-shift', label: 'Close Shift', icon: 'panel-top-close', key: 'X' },
  { id: 'shift-report', label: 'Laporan Kasir', icon: 'chart-column', key: 'R' },
  { id: 'hold-transaction', label: 'Tahan Transaksi', icon: 'pause', key: 'K' },
  {
    id: 'held-transactions',
    label: 'Transaksi Ditahan',
    icon: 'clipboard-list',
    key: 'T',
  },
  { id: 'sales-history', label: 'Riwayat Penjualan', icon: 'history', key: 'H' },
  { id: 'cancel-transaction', label: 'Batalkan Transaksi', icon: 'x', key: 'B' },
]

// Aksi transaksi utama ditampilkan di area kasir khusus, bukan di toolbar bawah.
const visibleActions = computed(() => actions.filter((item) => ![
  'hold-transaction',
  'held-transactions',
  'sales-history',
  'cancel-transaction',
].includes(item.id)))

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }

  return target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]') !== null
}

function handleKeydown(event: KeyboardEvent): void {
  // Shortcut hanya aktif dengan Alt, tanpa Ctrl atau Meta.
  if (event.defaultPrevented || event.repeat || !event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(event.target)) {
    return
  }

  const key = event.key.toUpperCase()
  const action = actions.find((item) => item.key === key)

  if (!action) {
    return
  }

  event.preventDefault()
  emit('action', action.id)
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <nav
    aria-label="Shortcut operasional POS"
    class="flex shrink-0 flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900"
  >
    <button
      v-for="item in visibleActions"
      :key="item.id"
      type="button"
      class="relative inline-flex min-h-9 shrink-0 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 pr-12 text-xs font-semibold text-slate-700 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:flex-none"
      @click="emit('action', item.id)"
    >
      <PosIcon :name="item.icon" :size="15" />
      {{ item.label }}

      <kbd
        class="absolute right-1 top-1 inline-flex h-4 items-center justify-center rounded border border-slate-300 bg-white px-1 text-[9px] font-bold leading-none text-slate-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300"
        aria-hidden="true"
      >
        Alt+{{ item.key }}
      </kbd>
    </button>
  </nav>
</template>
