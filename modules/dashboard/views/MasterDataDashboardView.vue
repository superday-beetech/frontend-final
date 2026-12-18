<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RefreshCw, Package, Users, Truck, Stethoscope } from 'lucide-vue-next'
import productService from '@/modules/master/services/productService'
import customerService from '@/modules/master/services/customerService'
import supplierService from '@/modules/master/services/supplierService'
import doctorService from '@/modules/master/services/doctorService'

const loading = ref(false)
const error = ref('')
const counts = ref({ products: 0, customers: 0, suppliers: 0, doctors: 0 })
function total(response: any): number {
  return Number(response?.data?.data?.pagination?.total ?? response?.data?.pagination?.total ?? 0)
}
async function loadDashboard(): Promise<void> {
  loading.value = true
  error.value = ''
  const results = await Promise.allSettled([
    productService.getAll({ page: 1, per_page: 1 }),
    customerService.getAll({ page: 1, per_page: 1 }),
    supplierService.getAll({ page: 1, per_page: 1 }),
    doctorService.getAll({ page: 1, per_page: 1 }),
  ])
  const keys = ['products', 'customers', 'suppliers', 'doctors'] as const
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') counts.value[keys[index]] = total(result.value)
  })
  const failed = results.filter((result) => result.status === 'rejected').length
  if (failed) error.value = `${failed} data master gagal dimuat. Angka yang tersedia tetap ditampilkan.`
  loading.value = false
}
const number = (value: number) => value.toLocaleString('id-ID')
onMounted(() => { void loadDashboard() })
</script>

<template>
  <section class="space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-3"><div><p class="text-xs font-bold uppercase tracking-[.18em] text-primary-600">Master Data</p><h1 class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Dashboard Data Induk</h1><p class="mt-1 text-sm text-slate-500">Jumlah data referensi utama yang tersedia pada organisasi dan unit aktif.</p></div><button type="button" :disabled="loading" class="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800" @click="loadDashboard"><RefreshCw class="size-4" :class="{ 'animate-spin': loading }" /> Refresh</button></header>
    <div v-if="error" role="status" class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">{{ error }}</div>
    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Produk <Package class="size-5" /></div><p class="mt-2 text-3xl font-bold">{{ number(counts.products) }}</p><p class="mt-1 text-xs text-slate-500">Jumlah produk terdaftar</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Pelanggan <Users class="size-5" /></div><p class="mt-2 text-3xl font-bold">{{ number(counts.customers) }}</p><p class="mt-1 text-xs text-slate-500">Jumlah pelanggan terdaftar</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Supplier <Truck class="size-5" /></div><p class="mt-2 text-3xl font-bold">{{ number(counts.suppliers) }}</p><p class="mt-1 text-xs text-slate-500">Jumlah pemasok terdaftar</p></article>
      <article class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div class="flex items-center justify-between text-sm text-slate-500">Dokter <Stethoscope class="size-5" /></div><p class="mt-2 text-3xl font-bold">{{ number(counts.doctors) }}</p><p class="mt-1 text-xs text-slate-500">Jumlah dokter terdaftar</p></article>
    </div>
    <section class="rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-6 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">Angka di atas mengambil total pagination dari API master data, bukan menghitung hanya baris yang sedang tampil pada halaman pertama.</section>
  </section>
</template>
