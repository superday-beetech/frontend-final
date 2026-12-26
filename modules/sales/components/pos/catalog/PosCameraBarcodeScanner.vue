<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode'
import PosModal from '../shared/PosModal.vue'
import { requirePlatformCapability } from '@/shared/platform/platform-access.service'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; detected: [value: string] }>()

const scannerId = 'pos-camera-scanner-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
const scanner = ref<Html5Qrcode | null>(null)
const loading = ref(false)
const errorMessage = ref('')
let generation = 0

async function stopScanner(): Promise<void> {
  const current = scanner.value
  scanner.value = null
  if (!current) return

  try {
    if (current.isScanning) await current.stop()
  } catch {
    // Camera may already have been stopped by the browser or permission revocation.
  }
  try {
    current.clear()
  } catch {
    // The DOM node may already have been removed by the modal.
  }
}

async function startScanner(): Promise<void> {
  const currentGeneration = ++generation
  loading.value = true
  errorMessage.value = ''

  try {
    await requirePlatformCapability('browser.camera')
    await nextTick()

    if (!props.open || currentGeneration !== generation) return
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Browser ini tidak menyediakan akses kamera. Gunakan scanner barcode USB atau input manual.')
    }

    const instance = new Html5Qrcode(scannerId, {
      verbose: false,
      formatsToSupport: [
        Html5QrcodeSupportedFormats.EAN_13,
        Html5QrcodeSupportedFormats.EAN_8,
        Html5QrcodeSupportedFormats.UPC_A,
        Html5QrcodeSupportedFormats.UPC_E,
        Html5QrcodeSupportedFormats.CODE_128,
        Html5QrcodeSupportedFormats.CODE_39,
        Html5QrcodeSupportedFormats.ITF,
        Html5QrcodeSupportedFormats.QR_CODE,
      ],
    })
    scanner.value = instance

    await instance.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 280, height: 150 }, aspectRatio: 1.777778 },
      async (decodedText) => {
        const value = decodedText.trim()
        if (!value || currentGeneration !== generation) return
        generation += 1
        await stopScanner()
        emit('detected', value)
        emit('close')
      },
      () => {
        // Decode misses are expected between frames; only surface camera/start errors.
      },
    )

    if (currentGeneration !== generation || !props.open) await stopScanner()
  } catch (error) {
    if (currentGeneration === generation) {
      errorMessage.value = error instanceof Error
        ? error.message
        : 'Kamera tidak dapat diakses. Periksa izin kamera dan koneksi HTTPS.'
      await stopScanner()
    }
  } finally {
    if (currentGeneration === generation) loading.value = false
  }
}

function close(): void {
  generation += 1
  void stopScanner()
  emit('close')
}

watch(
  () => props.open,
  (open) => {
    if (open) void startScanner()
    else {
      generation += 1
      loading.value = false
      void stopScanner()
    }
  },
)

onBeforeUnmount(() => {
  generation += 1
  void stopScanner()
})
</script>

<template>
  <PosModal :open="open" title="Scan Barcode dengan Kamera" @close="close">
    <div class="flex h-full min-h-0 flex-col gap-3 p-4">
      <div class="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
        <span class="font-semibold">Petunjuk:</span>
        <span>Arahkan kamera belakang ke barcode produk. Scanner USB tetap dapat digunakan kapan saja.</span>
      </div>

      <div class="relative min-h-[240px] flex-1 overflow-hidden rounded-xl bg-slate-950">
        <div :id="scannerId" class="h-full w-full [&_video]:max-h-[60dvh] [&_video]:object-contain"></div>
        <div v-if="loading" class="absolute inset-0 flex items-center justify-center bg-slate-950/70 text-sm font-medium text-white">
          Mengaktifkan kamera…
        </div>
        <div v-else-if="errorMessage" class="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white">
          {{ errorMessage }}
        </div>
      </div>

      <p class="text-xs text-slate-500 dark:text-slate-400">
        Kamera hanya aktif selama jendela pemindaian terbuka. Setelah barcode terbaca, kamera otomatis dihentikan.
      </p>

      <div class="flex justify-end">
        <button type="button" class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" @click="close">
          Tutup kamera
        </button>
      </div>
    </div>
  </PosModal>
</template>
