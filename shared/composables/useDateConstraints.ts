// composables/useDateConstraints.ts
import { toLocalISO } from '@/core/utils/formatter'
import { computed, unref, type Ref } from 'vue'

interface DateConstraintsOptions {
  min?: Ref<string | undefined> | string
  max?: Ref<string | undefined> | string
  /** Tambahkan batas maksimal otomatis (misal: +1 tahun dari hari ini) */
  maxYearFromNow?: number
}

export function useDateConstraints(options: DateConstraintsOptions = {}) {
  // Unwrap value jika yang dikirim berupa Ref
  const minSource = computed(() => unref(options.min))
  const maxSource = computed(() => unref(options.max))

  const minDate = computed(() => {
    if (minSource.value) return minSource.value
    return undefined
  })

  const maxDate = computed(() => {
    // 1. Jika parent mengirim max spesifik, pakai itu
    if (maxSource.value) return maxSource.value

    // 2. Jika tidak, tapi minta max N tahun dari sekarang, hitung otomatis
    if (options.maxYearFromNow) {
      const d = new Date()
      d.setFullYear(d.getFullYear() + options.maxYearFromNow)
      return toLocalISO(d)
    }

    return undefined
  })

  // Fungsi general untuk cek validasi urutan tanggal
  const isValidRange = (start?: string | null, end?: string | null) => {
    if (!start || !end) return true
    return end >= start // string ISO 'YYYY-MM-DD' aman dibandingkan dengan operator perbandingan
  }

  return {
    minDate,
    maxDate,
    isValidRange,
  }
}
