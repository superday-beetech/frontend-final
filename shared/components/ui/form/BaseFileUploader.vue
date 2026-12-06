<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import {
  AlertCircle,
  File as FileIcon,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Maximize2,
  RefreshCw,
  Upload,
  UploadCloud,
  X,
} from 'lucide-vue-next'

export interface UploaderFile {
  /** ID Storage atau objectURL lokal */
  value: string
  name: string
  size?: number
  type?: string
  /** URL dari backend (preview_url) */
  previewUrl?: string | null
}

const props = withDefaults(
  defineProps<{
    mode?: 'compact' | 'full'
    /** Bisa berupa ID string (single), atau array of UploaderFile (multi) */
    modelValue: string | UploaderFile | UploaderFile[] | null
    multiple?: boolean
    label?: string
    accept?: string
    maxSizeMB?: number
    uploading?: boolean
    disabled?: boolean
    emptyText?: string
    /** Fallback resolver jika backend tidak mengirim previewUrl */
    resolveUrl?: (id: string) => string
  }>(),
  {
    mode: 'compact',
    modelValue: null,
    multiple: false,
    label: '',
    accept: '.pdf,.jpg,.jpeg,.png,.webp,.txt,.csv,.xlsx,.docx',
    maxSizeMB: 10,
    uploading: false,
    disabled: false,
    emptyText: 'Belum ada file.',
    resolveUrl: undefined,
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | UploaderFile | UploaderFile[] | null): void
  (e: 'upload', file: File): void
  (e: 'remove', value: string): void
}>()

/* ---------- state ---------- */
const isDragging = ref(false)
const previewImage = ref<string | null>(null)
const filePreviewFailed = ref(false)
const objectUrls = new Map<File, string>()

/* ---------- derived ---------- */
const locked = computed(() => props.disabled || props.uploading)

/** Normalisasi modelValue menjadi array UploaderFile agar template seragam */
const files = computed<UploaderFile[]>(() => {
  if (!props.modelValue) return []

  // 1. Jika multiple / sudah berupa array
  if (Array.isArray(props.modelValue)) {
    return props.modelValue
  }

  // 2. Jika berupa object tunggal (DARI SettingValueCell)
  if (typeof props.modelValue === 'object') {
    return [props.modelValue as UploaderFile]
  }

  // 3. Jika berupa string (ID tunggal)
  const id = String(props.modelValue)
  return [{ value: id, name: fileNameFromPath(id) }]
})

const singleFile = computed<UploaderFile | null>(() => files.value[0] ?? null)

/** Helper untuk mengambil URL gambar yang siap dipakai */
function getPreviewSrc(file: UploaderFile): string | null {
  return file.previewUrl || (file.value.startsWith('blob:') ? file.value : null)
}

/* ---------- helpers ---------- */
function fileNameFromPath(p: string): string {
  const parts = p.split(/[\\/]/)
  return parts[parts.length - 1] || p
}

function extOf(name: string): string {
  return name.split('.').pop()?.toLowerCase() ?? ''
}

function isImage(f: UploaderFile): boolean {
  if (f.type?.startsWith('image/')) return true
  return ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(extOf(f.name))
}

function getIcon(f: UploaderFile) {
  const e = extOf(f.name)
  if (['pdf', 'doc', 'docx', 'txt'].includes(e)) return FileText
  if (['xls', 'xlsx', 'csv'].includes(e)) return FileSpreadsheet
  if (['zip', 'rar', '7z'].includes(e)) return FileArchive
  return FileIcon
}

function getColor(f: UploaderFile): string {
  const e = extOf(f.name)
  if (e === 'pdf') return 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/30'
  if (['doc', 'docx'].includes(e))
    return 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/30'
  if (['xls', 'xlsx', 'csv'].includes(e))
    return 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/30'
  if (['zip', 'rar', '7z'].includes(e))
    return 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/30'
  if (isImage(f))
    return 'bg-indigo-50 text-indigo-600 border-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-400 dark:border-indigo-500/30'
  return 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
}

function formatSize(bytes?: number): string {
  if (!bytes) return ''
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

function isOversize(f: UploaderFile): boolean {
  if (!f.size) return false
  return f.size > (props.maxSizeMB || 10) * 1024 * 1024
}

/* ---------- upload ---------- */
function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  const selected = input.files
  if (!selected?.length) return

  if (props.multiple) {
    const arr: UploaderFile[] = []
    for (const f of Array.from(selected)) {
      emit('upload', f)
      const url = URL.createObjectURL(f)
      objectUrls.set(f, url)
      arr.push({ value: url, name: f.name, size: f.size, type: f.type })
    }
    emit('update:modelValue', [...files.value, ...arr])
  } else {
    const f = selected[0]
    emit('upload', f)
    const url = URL.createObjectURL(f)
    objectUrls.set(f, url)
    emit('update:modelValue', url) // Emit string objectURL sebagai preview sementara
  }
  input.value = ''
}

function handleDrop(e: DragEvent) {
  isDragging.value = false
  if (locked.value) return
  const dt = e.dataTransfer
  if (!dt?.files?.length) return

  if (props.multiple) {
    const arr: UploaderFile[] = []
    for (const f of Array.from(dt.files)) {
      emit('upload', f)
      const url = URL.createObjectURL(f)
      objectUrls.set(f, url)
      arr.push({ value: url, name: f.name, size: f.size, type: f.type })
    }
    emit('update:modelValue', [...files.value, ...arr])
  } else {
    const f = dt.files[0]
    emit('upload', f)
    const url = URL.createObjectURL(f)
    objectUrls.set(f, url)
    emit('update:modelValue', url)
  }
}

function removeAt(value: string) {
  if (locked.value) return

  if (props.multiple) {
    emit(
      'update:modelValue',
      files.value.filter((f) => f.value !== value)
    )
  } else {
    emit('update:modelValue', null)
  }
  emit('remove', value)

  // revoke objectURL
  for (const [file, url] of objectUrls) {
    if (url === value) {
      URL.revokeObjectURL(url)
      objectUrls.delete(file)
      break
    }
  }
}

function openLightbox(file: UploaderFile) {
  const src = getPreviewSrc(file)
  if (isImage(file) && src) {
    previewImage.value = src
  }
}

function closeLightbox() {
  previewImage.value = null
}

onUnmounted(() => {
  objectUrls.forEach((url) => URL.revokeObjectURL(url))
  objectUrls.clear()
})
</script>

<template>
  <div class="space-y-2 font-sans">
    <label v-if="label" class="block text-sm font-semibold text-slate-700 dark:text-slate-200">
      {{ label }}
    </label>

    <!-- ============================ MODE COMPACT ============================ -->
    <template v-if="mode === 'compact'">
      <div
        v-if="singleFile"
        class="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
      >
        <img
          v-if="isImage(singleFile) && getPreviewSrc(singleFile) && !filePreviewFailed"
          :src="getPreviewSrc(singleFile)!"
          :alt="singleFile.name"
          class="h-7 w-7 shrink-0 cursor-pointer rounded object-cover"
          @error="filePreviewFailed = true"
          @click="openLightbox(singleFile)"
        />
        <span v-else class="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-white text-slate-400 dark:bg-slate-700">
          <ImageIcon v-if="isImage(singleFile)" class="h-4 w-4" />
          <FileText v-else class="h-4 w-4" />
        </span>

        <div class="min-w-0 flex-1">
          <!-- Tampilkan nama asli -->
          <p class="truncate font-medium" :title="singleFile.name">{{ singleFile.name }}</p>
          <p class="truncate text-[11px] text-slate-400 dark:text-slate-500">
            {{ singleFile.value }}
          </p>
        </div>

        <button
          v-if="!locked"
          type="button"
          class="rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-500/10 cursor-pointer"
          aria-label="Hapus file"
          @click="removeAt(singleFile.value)"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      </div>

      <p v-else class="text-xs italic text-slate-400 dark:text-slate-500">
        {{ emptyText }}
      </p>

      <label
        class="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-primary-500 dark:hover:bg-primary-500/10"
        :class="{ 'pointer-events-none opacity-50': locked }"
      >
        <input type="file" class="hidden" :accept="accept" :disabled="locked" @change="onFileChange" />
        <RefreshCw v-if="uploading" class="h-3.5 w-3.5 animate-spin" />
        <Upload v-else class="h-3.5 w-3.5" />
        {{ uploading ? 'Mengunggah...' : singleFile ? 'Ganti File' : 'Pilih File' }}
      </label>
    </template>

    <!-- ============================ MODE FULL ============================ -->
    <template v-else>
      <div
        class="group relative overflow-hidden rounded-3xl border-2 border-dashed p-8 text-center transition-all duration-300"
        :class="[
          isDragging
            ? 'scale-[0.99] border-primary-500 bg-primary-50 shadow-inner dark:border-primary-500 dark:bg-primary-500/10'
            : 'border-slate-300 bg-slate-50 hover:border-primary-400 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-primary-500 dark:hover:bg-slate-800',
          locked ? 'pointer-events-none cursor-wait opacity-80' : 'cursor-pointer',
        ]"
        @dragover.prevent="!locked && (isDragging = true)"
        @dragleave.prevent="isDragging = false"
        @drop.prevent="!locked && handleDrop($event)"
      >
        <input
          type="file"
          :multiple="multiple"
          :accept="accept"
          class="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          :disabled="locked"
          @change="onFileChange"
        />

        <div class="pointer-events-none flex flex-col items-center justify-center space-y-3">
          <div
            class="flex h-16 w-16 items-center justify-center rounded-full shadow-sm transition-all duration-500"
            :class="
              isDragging
                ? 'scale-110 bg-primary-500 text-white shadow-primary-500/40'
                : 'bg-white text-primary-600 group-hover:scale-110 group-hover:shadow-md dark:bg-slate-800 dark:text-primary-400'
            "
          >
            <UploadCloud v-if="!uploading" class="h-8 w-8" />
            <RefreshCw v-else class="h-8 w-8 animate-spin" />
          </div>

          <div class="text-sm font-bold text-slate-800 dark:text-slate-100">
            <template v-if="uploading">Memproses file...</template>
            <template v-else>
              <span class="text-primary-600 dark:text-primary-400">Klik untuk upload</span>
              atau drag & drop
            </template>
          </div>

          <p class="mx-auto max-w-sm text-xs font-medium text-slate-400 dark:text-slate-500">
            Mendukung format
            <span class="font-bold text-slate-500 dark:text-slate-400">PNG, JPG, WEBP, PDF, DOCX, XLSX, ZIP</span>
            (Maksimal {{ maxSizeMB }}MB per file)
          </p>
        </div>
      </div>

      <div v-if="files.length" class="mt-4 space-y-3">
        <div
          v-for="f in files"
          :key="f.value"
          class="group relative flex items-center justify-between rounded-2xl border bg-white p-2.5 pr-4 shadow-sm transition-all duration-200 hover:shadow-md dark:bg-slate-900"
          :class="
            isOversize(f)
              ? 'border-rose-300 bg-rose-50/30 dark:border-rose-500/40 dark:bg-rose-500/5'
              : 'border-slate-200 dark:border-slate-700'
          "
        >
          <div class="flex items-center gap-4">
            <div
              class="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-slate-50 transition-all dark:bg-slate-800"
              :class="[isImage(f) ? 'cursor-pointer border-slate-200 dark:border-slate-700' : getColor(f)]"
              @click="openLightbox(f)"
            >
              <template v-if="isImage(f) && getPreviewSrc(f)">
                <img :src="getPreviewSrc(f)!" :alt="f.name" class="h-full w-full object-cover" />
                <div
                  class="absolute inset-0 flex items-center justify-center bg-slate-900/40 opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100"
                >
                  <Maximize2 class="h-5 w-5 text-white" />
                </div>
              </template>
              <component :is="getIcon(f)" v-else class="h-7 w-7" />
            </div>

            <div class="flex min-w-0 flex-col justify-center">
              <div class="flex items-center gap-2">
                <span class="rounded border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider" :class="getColor(f)">
                  {{ extOf(f.name).toUpperCase() || 'FILE' }}
                </span>
                <div
                  class="truncate pr-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
                  :class="isImage(f) ? 'cursor-pointer transition-colors hover:text-primary-600' : ''"
                  @click="openLightbox(f)"
                >
                  {{ f.name }}
                </div>
              </div>

              <div class="mt-1 flex items-center gap-2 text-xs">
                <span v-if="f.size" class="font-medium text-slate-500 dark:text-slate-400">
                  {{ formatSize(f.size) }}
                </span>
                <span
                  v-if="isOversize(f)"
                  class="flex items-center gap-1 rounded bg-rose-100 px-1.5 py-0.5 font-semibold text-rose-600 dark:bg-rose-500/10 dark:text-rose-400"
                >
                  <AlertCircle class="h-3 w-3" />
                  Melebihi batas
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            class="cursor-pointer rounded-xl p-2 text-slate-400 transition-all duration-200 hover:bg-rose-100 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-500/10"
            :disabled="locked"
            title="Hapus file"
            @click="removeAt(f.value)"
          >
            <X class="h-5 w-5" />
          </button>
        </div>
      </div>
    </template>

    <!-- LIGHTBOX -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-300 ease-out"
        enter-from-class="opacity-0 scale-95"
        enter-to-class="opacity-100 scale-100"
        leave-active-class="transition duration-200 ease-in"
        leave-from-class="opacity-100 scale-100"
        leave-to-class="opacity-0 scale-95"
      >
        <div
          v-if="previewImage"
          class="fixed inset-0 z-100 flex cursor-zoom-out items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md sm:p-8"
          @click="closeLightbox"
        >
          <button
            class="absolute right-6 top-6 z-10 rounded-full bg-white/10 p-2.5 text-white backdrop-blur-md transition-all hover:scale-110 hover:bg-rose-500"
            @click.stop="closeLightbox"
          >
            <X class="h-6 w-6" />
          </button>

          <div class="relative flex max-h-full max-w-full cursor-default items-center justify-center" @click.stop>
            <img
              :src="previewImage"
              class="max-h-[85vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl ring-1 ring-white/20"
              alt="Preview Penuh"
            />
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
