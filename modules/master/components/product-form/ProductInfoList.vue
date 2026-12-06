<script setup lang="ts">
import { Plus, Trash2 } from 'lucide-vue-next'
import type { OptionItem } from '@/shared/composables/useOption'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import OptionSelect from '@/shared/components/ui/form/OptionSelect.vue'

interface InfoRow {
  id?: number
  group: string
  title: string
  content: string
}

const props = defineProps<{
  rows: InfoRow[]
  typeOptions: OptionItem[]
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:rows': [rows: InfoRow[]]
  add: []
  remove: [index: number]
}>()

function updateRow(index: number, patch: Partial<InfoRow>): void {
  const next = props.rows.map((row, i) => (i === index ? { ...row, ...patch } : row))

  emit('update:rows', next)
}
</script>

<template>
  <div class="space-y-3">
    <div class="flex items-center justify-between gap-3">
      <div>
        <h3 class="text-sm font-semibold text-slate-700 dark:text-slate-200">Informasi Tambahan</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400">Indikasi, efek samping, dosis, dan informasi lainnya.</p>
      </div>

      <span class="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
        {{ props.rows.length }} item
      </span>
    </div>

    <div
      v-if="props.rows.length === 0"
      class="rounded-lg border border-dashed border-slate-300 px-3 py-5 text-center text-xs text-slate-500 dark:border-slate-700"
    >
      Belum ada informasi tambahan.
    </div>

    <div v-else class="space-y-2">
      <div
        v-for="(row, index) in props.rows"
        :key="row.id ?? index"
        class="relative rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50"
      >
        <button
          type="button"
          class="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-md text-rose-500 transition hover:bg-rose-100 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-rose-900/30"
          :disabled="props.disabled"
          aria-label="Hapus informasi"
          @click="emit('remove', index)"
        >
          <Trash2 class="h-4 w-4" />
        </button>

        <div class="grid grid-cols-1 gap-3 pr-8 md:grid-cols-2">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Tipe Informasi</label>

            <OptionSelect
              :model-value="row.group"
              :options="props.typeOptions"
              placeholder="Pilih tipe..."
              :searchable="false"
              :disabled="props.disabled"
              @update:model-value="(v) => updateRow(index, { group: String(v ?? '') })"
            />
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Keterangan
              <span class="font-normal text-slate-400">(Opsional)</span>
            </label>

            <BaseInput
              :model-value="row.title"
              placeholder="Contoh: Dewasa, Anak 6–12 tahun"
              :disabled="props.disabled"
              @update:model-value="(v) => updateRow(index, { title: String(v ?? '') })"
            />
          </div>

          <div class="md:col-span-2">
            <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Isi Informasi</label>

            <BaseTextarea
              :model-value="row.content"
              placeholder="Masukkan isi informasi..."
              :rows="2"
              :disabled="props.disabled"
              @update:model-value="(v) => updateRow(index, { content: String(v ?? '') })"
            />
          </div>
        </div>
      </div>
    </div>

    <button
      type="button"
      class="inline-flex items-center justify-center gap-1.5 rounded-lg border border-primary-600 px-3 py-2 text-xs font-medium text-primary-700 transition hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-primary-500 dark:text-primary-400 dark:hover:bg-primary-900/20"
      :disabled="props.disabled"
      @click="emit('add')"
    >
      <Plus class="h-4 w-4" />
      Tambah Informasi
    </button>
  </div>
</template>
