import { computed, ref } from 'vue'

import productService from '../../services/productService'
import { BACKEND_URL, IMAGE_ALLOWED_TYPES, IMAGE_MAX_SIZE } from '../constants/product'

export interface ImageRow {
  id?: number
  url: string
  isPrimary: boolean
  uploading?: boolean
  tempUrl?: string
}

interface UseProductImagesOptions {
  onError?: (message: string) => void
  onSuccess?: (message: string) => void
  onWarning?: (message: string) => void
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message
  return fallback
}

function getFilename(url: string): string | null {
  try {
    const pathname = new URL(url, window.location.origin).pathname
    const filename = pathname.split('/').filter(Boolean).pop()

    return filename ? decodeURIComponent(filename) : null
  } catch {
    return null
  }
}

export function useProductImages(options: UseProductImagesOptions = {}) {
  const images = ref<ImageRow[]>([])
  const activeUploads = ref(0)

  const uploading = computed(() => activeUploads.value > 0)

  function revokePreview(row: ImageRow): void {
    if (!row.tempUrl) return

    URL.revokeObjectURL(row.tempUrl)
    row.tempUrl = undefined
  }

  async function deleteTemporaryUpload(url: string): Promise<void> {
    if (!url.includes('/uploads/products/temp/')) return

    const filename = getFilename(url)
    if (!filename) return

    try {
      const response = await productService.deleteImage(filename)

      if (response.data?.error) {
        throw new Error(typeof response.data.message === 'string' ? response.data.message : 'Gagal menghapus file sementara.')
      }
    } catch (error) {
      options.onWarning?.(getErrorMessage(error, 'File sementara gagal dibersihkan.'))
    }
  }

  async function add(file: File): Promise<void> {
    if (!(file instanceof File)) {
      options.onWarning?.('File gambar tidak valid.')
      return
    }

    if (!IMAGE_ALLOWED_TYPES.includes(file.type as (typeof IMAGE_ALLOWED_TYPES)[number])) {
      options.onWarning?.('Format gambar harus JPG, PNG, atau WEBP.')
      return
    }

    if (file.size <= 0 || file.size > IMAGE_MAX_SIZE) {
      options.onWarning?.('Ukuran gambar maksimal 2MB.')
      return
    }

    const tempUrl = URL.createObjectURL(file)

    const row: ImageRow = {
      url: tempUrl,
      tempUrl,
      isPrimary: images.value.length === 0,
      uploading: true,
    }

    images.value.push(row)
    activeUploads.value++

    try {
      const response = await productService.uploadImage(file)
      const result = response.data

      if (result.error || !result.data?.url) {
        throw new Error(typeof result.message === 'string' ? result.message : 'Gagal mengunggah gambar.')
      }

      const currentIndex = images.value.indexOf(row)

      // Baris mungkin telah dihapus atau form di-reset saat upload berjalan.
      if (currentIndex === -1) {
        const uploadedUrl = result.data.url.startsWith('http') ? result.data.url : `${BACKEND_URL}${result.data.url}`

        await deleteTemporaryUpload(uploadedUrl)
        revokePreview(row)
        return
      }

      row.url = result.data.url.startsWith('http') ? result.data.url : `${BACKEND_URL}${result.data.url}`

      row.uploading = false
      revokePreview(row)

      options.onSuccess?.('Gambar berhasil diunggah.')
    } catch (error) {
      const currentIndex = images.value.indexOf(row)

      if (currentIndex !== -1) {
        images.value.splice(currentIndex, 1)
      }

      revokePreview(row)

      if (images.value.length > 0 && !images.value.some((item) => item.isPrimary)) {
        images.value[0].isPrimary = true
      }

      options.onError?.(getErrorMessage(error, 'Gagal mengunggah gambar.'))
    } finally {
      activeUploads.value = Math.max(0, activeUploads.value - 1)
    }
  }

  async function remove(index: number): Promise<void> {
    const row = images.value[index]
    if (!row) return

    // Hapus dari UI berdasarkan identitas row, bukan indeks lama.
    images.value.splice(index, 1)

    revokePreview(row)

    if (row.url !== row.tempUrl) {
      await deleteTemporaryUpload(row.url)
    }

    if (images.value.length > 0 && !images.value.some((item) => item.isPrimary)) {
      images.value[0].isPrimary = true
    }
  }

  function setPrimary(index: number): void {
    if (!images.value[index]) return

    images.value.forEach((image, currentIndex) => {
      image.isPrimary = currentIndex === index
    })
  }

  function reset(rows: ImageRow[] = []): void {
    // Lepaskan semua object URL yang dibuat browser.
    for (const row of images.value) {
      revokePreview(row)
    }

    images.value = rows.map((row) => ({
      ...row,
      uploading: false,
      tempUrl: undefined,
    }))
  }

  return {
    images,
    uploading,
    add,
    remove,
    setPrimary,
    reset,
  }
}
