<script setup lang="ts">
import { computed } from 'vue'
import { ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    currentPage: number
    totalPages: number
    loading?: boolean
    /** Tampilkan tombol lompat ke halaman pertama & terakhir. */
    showEdges?: boolean
    /** Tampilkan teks "Sebelumnya"/"Selanjutnya" alih-alih ikon. */
    showPrevNextText?: boolean
  }>(),
  {
    loading: false,
    showEdges: true,
    showPrevNextText: false,
  }
)

const emit = defineEmits<{
  'update:page': [page: number]
}>()

// ==================================================
// Guards & Derived
// ==================================================

const safeTotal = computed(() => Math.max(0, Math.floor(props.totalPages)))
const safePage = computed(() => {
  if (safeTotal.value === 0) return 1
  return Math.min(Math.max(1, Math.floor(props.currentPage)), safeTotal.value)
})

const isFirst = computed(() => safePage.value <= 1)
const isLast = computed(() => safeTotal.value === 0 || safePage.value >= safeTotal.value)
const isDisabled = computed(() => props.loading || safeTotal.value === 0)

// ==================================================
// Page Numbers
// ==================================================

/**
 * Menentukan angka halaman yang ditampilkan.
 * - total <= 7 : tampil semua
 * - dekat awal : 1 2 3 4 5 … N
 * - dekat akhir: 1 … N-4 N-3 N-2 N-1 N
 * - di tengah  : 1 … c-1 c c+1 … N
 */
const visiblePages = computed<Array<number | 'ellipsis-left' | 'ellipsis-right'>>(() => {
  const total = safeTotal.value
  const current = safePage.value

  if (total <= 0) return []
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)

  if (current <= 4) {
    return [1, 2, 3, 4, 5, 'ellipsis-right', total]
  }

  if (current >= total - 3) {
    return [1, 'ellipsis-left', total - 4, total - 3, total - 2, total - 1, total]
  }

  return [1, 'ellipsis-left', current - 1, current, current + 1, 'ellipsis-right', total]
})

// ==================================================
// Handlers
// ==================================================

function changePage(page: number): void {
  if (isDisabled.value) return
  if (!Number.isInteger(page) || page < 1 || page > safeTotal.value) return
  if (page === safePage.value) return

  emit('update:page', page)
}

// ==================================================
// Shared classes
// ==================================================

const baseBtn =
  'inline-flex h-8 items-center justify-center border border-slate-300 bg-white text-slate-500 transition-colors ' +
  'hover:bg-slate-100 hover:text-slate-700 ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 focus-visible:z-10 ' +
  'disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-slate-500 ' +
  'dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 ' +
  'dark:hover:bg-slate-800 dark:hover:text-slate-200 dark:disabled:hover:bg-slate-900'

const numberBtn =
  'inline-flex h-8 min-w-[2rem] items-center justify-center border px-2.5 text-sm font-medium transition-colors ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 focus-visible:z-10 ' +
  'disabled:cursor-not-allowed disabled:opacity-50'
</script>

<template>
  <nav v-if="safeTotal > 0" aria-label="Navigasi halaman" class="inline-flex">
    <ul class="inline-flex items-center -space-x-px">
      <!-- Pertama -->
      <li v-if="showEdges">
        <button
          type="button"
          :class="[baseBtn, 'w-8 rounded-l-lg']"
          :disabled="isFirst || isDisabled"
          aria-label="Halaman pertama"
          title="Halaman pertama"
          @click="changePage(1)"
        >
          <ChevronsLeft class="h-4 w-4" aria-hidden="true" />
        </button>
      </li>

      <!-- Sebelumnya -->
      <li>
        <button
          type="button"
          :class="[baseBtn, showEdges ? 'w-8' : 'w-8 rounded-l-lg', showPrevNextText ? 'px-3 w-auto' : '']"
          :disabled="isFirst || isDisabled"
          :aria-label="showPrevNextText ? undefined : 'Halaman sebelumnya'"
          title="Halaman sebelumnya"
          @click="changePage(safePage - 1)"
        >
          <span v-if="showPrevNextText" class="text-sm">Sebelumnya</span>
          <ChevronLeft v-else class="h-4 w-4" aria-hidden="true" />
        </button>
      </li>

      <!-- Angka & Elipsis -->
      <li v-for="(page, index) in visiblePages" :key="`${page}-${index}`">
        <span
          v-if="page === 'ellipsis-left' || page === 'ellipsis-right'"
          class="inline-flex h-8 w-8 items-center justify-center border border-slate-300 bg-white text-sm text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500"
          aria-hidden="true"
        >
          &hellip;
        </span>

        <button
          v-else
          type="button"
          :class="[
            numberBtn,
            page === safePage
              ? 'z-10 border-primary-600 bg-primary-600 text-white hover:bg-primary-600'
              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800',
          ]"
          :disabled="isDisabled"
          :aria-label="`Halaman ${page}`"
          :aria-current="page === safePage ? 'page' : undefined"
          @click="changePage(page)"
        >
          {{ page }}
        </button>
      </li>

      <!-- Selanjutnya -->
      <li>
        <button
          type="button"
          :class="[baseBtn, showEdges ? 'w-8' : 'w-8 rounded-r-lg', showPrevNextText ? 'px-3 w-auto' : '']"
          :disabled="isLast || isDisabled"
          :aria-label="showPrevNextText ? undefined : 'Halaman selanjutnya'"
          title="Halaman selanjutnya"
          @click="changePage(safePage + 1)"
        >
          <span v-if="showPrevNextText" class="text-sm">Selanjutnya</span>
          <ChevronRight v-else class="h-4 w-4" aria-hidden="true" />
        </button>
      </li>

      <!-- Terakhir -->
      <li v-if="showEdges">
        <button
          type="button"
          :class="[baseBtn, 'w-8 rounded-r-lg']"
          :disabled="isLast || isDisabled"
          aria-label="Halaman terakhir"
          title="Halaman terakhir"
          @click="changePage(safeTotal)"
        >
          <ChevronsRight class="h-4 w-4" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </nav>
</template>
