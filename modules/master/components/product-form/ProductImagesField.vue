<script setup lang="ts">
import { ImagePlus, Plus, Star, Trash2 } from 'lucide-vue-next'

interface ImageRow {
  id?: number
  url: string
  isPrimary: boolean
  uploading?: boolean
}

const props = defineProps<{
  images: ImageRow[]
  uploading: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{
  add: [file: File]
  remove: [index: number]
  setPrimary: [index: number]
}>()

function onSelect(event: Event): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]

  if (file && !props.disabled && !props.uploading) {
    emit('add', file)
  }

  input.value = ''
}
</script>

<template>
  <section class="space-y-2">
    <!-- Header -->
    <div class="flex items-center justify-between gap-2">
      <div>
        <label class="text-xs font-semibold text-slate-700 dark:text-slate-300">Foto Produk</label>
        <p class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Pilih foto utama untuk tampilan produk.</p>
      </div>

      <span
        v-if="props.images.length"
        class="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
      >
        {{ props.images.length }} foto
      </span>
    </div>

    <!-- Image list -->
    <div class="flex flex-wrap gap-2">
      <div
        v-for="(img, index) in props.images"
        :key="img.id ?? `${img.url}-${index}`"
        class="group relative h-24 w-24 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
      >
        <img :src="img.url" class="h-full w-full object-cover" alt="Foto produk" />

        <!-- Upload overlay -->
        <div v-if="img.uploading" class="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
          <span class="h-5 w-5 animate-spin rounded-full border-2 border-white border-r-transparent" />
        </div>

        <template v-else>
          <!-- Primary image -->
          <button
            type="button"
            class="absolute bottom-1 left-1 inline-flex max-w-[calc(100%-8px)] items-center gap-1 rounded-md px-1.5 py-1 text-[9px] font-medium transition disabled:cursor-not-allowed disabled:opacity-50"
            :class="img.isPrimary ? 'bg-emerald-600 text-white' : 'bg-slate-800/80 text-white hover:bg-slate-900'"
            :disabled="props.disabled"
            @click="emit('setPrimary', index)"
          >
            <Star class="h-3 w-3 shrink-0" :class="{ 'fill-current': img.isPrimary }" />
            {{ img.isPrimary ? 'Utama' : 'Jadikan utama' }}
          </button>

          <!-- Remove -->
          <button
            type="button"
            class="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-md bg-rose-600/90 text-white opacity-100 transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40 sm:opacity-0 sm:group-hover:opacity-100"
            :disabled="props.disabled"
            aria-label="Hapus foto"
            title="Hapus foto"
            @click="emit('remove', index)"
          >
            <Trash2 class="h-3 w-3" />
          </button>
        </template>
      </div>

      <!-- Add image -->
      <label
        class="flex h-24 w-24 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/50 text-slate-500 transition hover:border-primary-500 hover:bg-primary-50/50 hover:text-primary-600 dark:border-slate-700 dark:bg-slate-800/30 dark:text-slate-400 dark:hover:bg-primary-950/20"
        :class="{
          'pointer-events-none cursor-not-allowed opacity-50': props.uploading || props.disabled,
          'cursor-pointer': !props.uploading && !props.disabled,
        }"
      >
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          class="hidden"
          :disabled="props.uploading || props.disabled"
          @change="onSelect"
        />

        <template v-if="!props.uploading">
          <div class="flex h-7 w-7 items-center justify-center rounded-md bg-white shadow-sm dark:bg-slate-800">
            <Plus class="h-4 w-4" />
          </div>

          <ImagePlus class="mt-1 h-4 w-4" />

          <span class="mt-1 text-[10px] font-medium">Tambah Foto</span>
        </template>

        <template v-else>
          <span class="h-5 w-5 animate-spin rounded-full border-2 border-primary-500 border-r-transparent" />
          <span class="mt-2 text-[10px]">Mengunggah...</span>
        </template>
      </label>
    </div>

    <!-- Helper -->
    <p class="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
      Format JPG, PNG, atau WEBP. Maksimal 2 MB per foto. Foto pertama otomatis menjadi foto utama.
    </p>
  </section>
</template>
