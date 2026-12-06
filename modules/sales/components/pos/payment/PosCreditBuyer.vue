<script setup lang="ts">
defineProps<{
  buyerName: string
  buyerPhone: string
  collateralNote: string
  disabled?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:buyerName', v: string): void
  (e: 'update:buyerPhone', v: string): void
  (e: 'update:collateralNote', v: string): void
}>()
</script>

<template>
  <section class="space-y-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm dark:border-amber-900 dark:bg-amber-950/20">
    <div class="flex items-center gap-2 border-b border-amber-200/60 pb-2 dark:border-amber-800/60">
      <h3 class="text-sm font-bold text-amber-800 dark:text-amber-200">Pembeli Tempo</h3>
      <span class="text-[10px] text-amber-600 dark:text-amber-400">(belum terdaftar)</span>
    </div>

    <div class="space-y-1">
      <label class="pos-label text-xs">
        Nama pembeli
        <span class="text-rose-600">*</span>
      </label>
      <input
        class="pos-input"
        :value="buyerName"
        :disabled="disabled"
        placeholder="Nama lengkap"
        @input="emit('update:buyerName', ($event.target as HTMLInputElement).value)"
      />
    </div>

    <div class="space-y-1">
      <label class="pos-label text-xs">Telepon</label>
      <input
        class="pos-input"
        :value="buyerPhone"
        :disabled="disabled"
        placeholder="0812xxxxxxx"
        @input="emit('update:buyerPhone', ($event.target as HTMLInputElement).value)"
      />
    </div>

    <div class="space-y-1">
      <label class="pos-label text-xs">
        Jaminan
        <span class="text-rose-600">*</span>
      </label>
      <input
        class="pos-input"
        placeholder="mis. KTP, STNK, jam tangan"
        :value="collateralNote"
        :disabled="disabled"
        @input="emit('update:collateralNote', ($event.target as HTMLInputElement).value)"
      />
    </div>
  </section>
</template>
