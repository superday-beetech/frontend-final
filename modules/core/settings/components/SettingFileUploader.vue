<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { FileText, Image as ImageIcon, Upload, X, ZoomIn } from 'lucide-vue-next'
import BaseAvatarModal from '@/shared/components/ui/overlay/BaseAvatarModal.vue' // 🟢 Import Modal

interface SettingFile {
  value?: string
  name: string
  size?: number
  type?: string
  previewUrl?: string | null
}

const props = withDefaults(
  defineProps<{
    modelValue: SettingFile | null
    uploading?: boolean
    disabled?: boolean
    accept?: string
    maxSizeMB?: number
  }>(),
  {
    uploading: false,
    disabled: false,
    accept: 'image/*',
    maxSizeMB: 10,
  }
)

const emit = defineEmits<{
  upload: [file: File]
  remove: []
}>()

const fileInput = ref<HTMLInputElement | null>(null)
const selectedFile = ref<File | null>(null)
const localPreviewUrl = ref<string | null>(null)
const showLightbox = ref(false)
const imageError = ref(false)

// 🟢 State untuk Modal Avatar
const showAvatarModal = ref(false)

/* ---------- derived ---------- */
const isImage = computed(() => {
  const type = selectedFile.value?.type ?? props.modelValue?.type
  const name = selectedFile.value?.name ?? props.modelValue?.name ?? ''

  return Boolean(type?.startsWith('image/')) || Boolean(name.match(/\.(jpe?g|png|webp|gif|svg)$/i))
})

const isDisabled = computed(() => props.disabled || props.uploading)

const hasFile = computed(() => {
  return Boolean(selectedFile.value || props.modelValue?.value)
})

const fileName = computed(() => {
  return selectedFile.value?.name ?? props.modelValue?.name ?? ''
})

const fileSize = computed(() => {
  const size = selectedFile.value?.size ?? props.modelValue?.size
  if (size == null) return ''
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(2)} MB`
})

const previewUrl = computed(() => {
  if (localPreviewUrl.value) return localPreviewUrl.value
  if (imageError.value || !props.modelValue?.previewUrl) return null
  return props.modelValue.previewUrl
})

/* ---------- actions ---------- */
function openLightbox() {
  if (!previewUrl.value || !isImage.value) return
  showLightbox.value = true
}

function closeLightbox() {
  showLightbox.value = false
}

// 🟢 Ubah openFilePicker: Jika gambar, buka Modal. Jika dokumen, buka file picker biasa.
function openFilePicker() {
  if (isDisabled.value) return

  if (props.accept.includes('image/')) {
    showAvatarModal.value = true
  } else {
    fileInput.value?.click()
  }
}

function revokeLocalPreview() {
  if (localPreviewUrl.value) {
    URL.revokeObjectURL(localPreviewUrl.value)
    localPreviewUrl.value = null
  }
}

function handleFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]

  if (!file) return

  const maxSize = props.maxSizeMB * 1024 * 1024
  if (file.size > maxSize) {
    window.alert(`Ukuran file maksimal ${props.maxSizeMB} MB.`)
    input.value = ''
    return
  }

  revokeLocalPreview()
  imageError.value = false
  selectedFile.value = file

  if (file.type.startsWith('image/')) {
    localPreviewUrl.value = URL.createObjectURL(file)
  }

  emit('upload', file)
  input.value = ''
}

// 🟢 Tangkap event dari BaseAvatarModal
async function handleAvatarSave(base64Url: string) {
  try {
    // Ubah Base64 dari modal menjadi File asli
    const res = await fetch(base64Url)
    const blob = await res.blob()

    // Buat nama file baru (karena dari crop)
    const ext = blob.type.split('/')[1] || 'png'
    const file = new File([blob], `upload.${ext}`, { type: blob.type })

    // Simpan preview lokal
    revokeLocalPreview()
    localPreviewUrl.value = base64Url
    selectedFile.value = file

    // Kirim ke parent
    emit('upload', file)
  } catch (error) {
    console.error('Gagal memproses gambar dari modal:', error)
    alert('Gagal memproses gambar.')
  }
}

function handleRemove() {
  if (isDisabled.value) return
  selectedFile.value = null
  revokeLocalPreview()
  imageError.value = false
  emit('remove')
}

watch(
  () => props.modelValue,
  () => {
    selectedFile.value = null
    revokeLocalPreview()
    imageError.value = false
  }
)

onBeforeUnmount(() => {
  revokeLocalPreview()
})
</script>

<template>
  <div class="flex flex-col gap-3">
    <input ref="fileInput" type="file" :accept="accept" class="hidden" :disabled="isDisabled" @change="handleFileChange" />

    <!-- FILE ADA -->
    <div
      v-if="hasFile"
      class="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"
    >
      <!-- Area Preview -->
      <div
        class="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
        :class="{ 'cursor-zoom-in group': isImage && previewUrl }"
        @click="openLightbox"
      >
        <template v-if="isImage && previewUrl">
          <img
            :src="previewUrl"
            :alt="fileName"
            class="h-full w-full object-cover transition-transform group-hover:scale-105"
            @error="imageError = true"
          />
          <div
            class="absolute inset-0 flex items-center justify-center bg-slate-900/40 opacity-0 transition-opacity group-hover:opacity-100"
          >
            <ZoomIn class="h-5 w-5 text-white" />
          </div>
        </template>
        <template v-else>
          <ImageIcon v-if="isImage" class="h-6 w-6 text-slate-400" />
          <FileText v-else class="h-6 w-6 text-slate-400" />
        </template>
      </div>

      <!-- Info File -->
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
          {{ fileName }}
        </p>
        <div class="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span v-if="fileSize">{{ fileSize }}</span>
          <span v-if="uploading" class="animate-pulse text-primary-600 dark:text-primary-400">Mengunggah...</span>
        </div>
      </div>

      <!-- Tombol Aksi -->
      <div class="flex shrink-0 items-center gap-2">
        <button
          type="button"
          class="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          :disabled="isDisabled"
          @click="openFilePicker"
        >
          Ganti
        </button>
        <button
          type="button"
          class="rounded-md px-2 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-rose-500/10"
          :disabled="isDisabled"
          @click="handleRemove"
        >
          Hapus
        </button>
      </div>
    </div>

    <!-- BELUM ADA FILE -->
    <button
      v-else
      type="button"
      class="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-4 text-sm font-medium text-slate-600 transition hover:border-primary-400 hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-400 dark:hover:border-primary-500 dark:hover:bg-primary-500/10"
      :disabled="isDisabled"
      @click="openFilePicker"
    >
      <Upload v-if="!uploading" class="h-5 w-5 text-slate-400" />
      <div v-else class="h-5 w-5 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
      <span>{{ uploading ? 'Mengunggah...' : 'Pilih File' }}</span>
    </button>

    <p class="text-xs text-slate-400 dark:text-slate-500">Maksimal {{ maxSizeMB }} MB.</p>

    <!-- LIGHTBOX -->
    <Teleport to="body">
      <div
        v-if="showLightbox && previewUrl"
        class="fixed inset-0 z-9999 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        @click.self="closeLightbox"
        @keydown.esc="closeLightbox"
      >
        <button
          type="button"
          class="absolute right-5 top-5 rounded-full bg-white/10 p-2.5 text-white transition hover:scale-110 hover:bg-rose-500"
          aria-label="Tutup preview"
          @click="closeLightbox"
        >
          <X class="h-6 w-6" />
        </button>

        <img
          :src="previewUrl"
          :alt="fileName"
          class="max-h-[90vh] max-w-[95vw] rounded-xl object-contain shadow-2xl ring-1 ring-white/20"
        />
      </div>
    </Teleport>

    <!-- 🟢 MODAL UPLOAD GAMBAR -->
    <BaseAvatarModal v-model="showAvatarModal" :current-avatar="props.modelValue?.previewUrl ?? undefined" @save="handleAvatarSave" />
  </div>
</template>
