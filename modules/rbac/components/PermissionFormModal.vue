<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { KeyRound } from '@lucide/vue'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'

const props = defineProps<{
  mode: 'create' | 'edit'
  initialName?: string
  initialDescription?: string | null
}>()

const emit = defineEmits<{
  select: [value: { name: string; description: string | null }]
  close: []
}>()

const name = ref(props.initialName ?? '')
const description = ref(props.initialDescription ?? '')
const nameError = ref('')
const descriptionError = ref('')

const isCreate = computed(() => props.mode === 'create')

watch(name, () => { nameError.value = '' })
watch(description, () => { descriptionError.value = '' })

function submit() {
  const normalizedName = name.value.trim()
  const normalizedDescription = description.value.trim()

  if (isCreate.value && !/^[a-z][a-z0-9_-]*(?:\\.[a-z][a-z0-9_-]*)+$/.test(normalizedName)) {
    nameError.value = 'Gunakan format bertingkat, misalnya inventory.stock.view.'
    return
  }
  if (normalizedName.length > 150) {
    nameError.value = 'Maksimal 150 karakter.'
    return
  }
  if (normalizedDescription.length > 255) {
    descriptionError.value = 'Deskripsi maksimal 255 karakter.'
    return
  }

  emit('select', {
    name: normalizedName,
    description: normalizedDescription || null,
  })
}
</script>

<template>
  <form class="space-y-5" @submit.prevent="submit">
    <div class="flex items-start gap-3 rounded-xl bg-primary-50 p-3 dark:bg-primary-950/20">
      <KeyRound class="mt-0.5 h-5 w-5 shrink-0 text-primary-600" />
      <p class="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        {{ isCreate ? 'Nama permission menjadi kunci akses untuk route, grup, dan pengguna.' : 'Nama permission dikunci agar seluruh referensi akses tetap konsisten.' }}
      </p>
    </div>

    <BaseInput
      v-if="isCreate"
      v-model="name"
      label="Nama permission"
      placeholder="inventory.stock.view"
      maxlength="150"
      required
      :error="nameError"
      hint="Gunakan huruf kecil dan format modul.fitur.aksi."
      data-autofocus
    />
    <div v-else class="space-y-1.5">
      <label class="block text-xs font-medium text-slate-700 dark:text-slate-300">Nama permission</label>
      <div class="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 font-mono text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">{{ initialName }}</div>
    </div>

    <BaseInput
      v-model="description"
      label="Deskripsi"
      placeholder="Jelaskan tindakan yang diizinkan..."
      maxlength="255"
      :error="descriptionError"
      hint="Opsional, maksimal 255 karakter."
    />

    <div class="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
      <BaseButton variant="secondary" @click="emit('close')">Batal</BaseButton>
      <BaseButton type="submit">{{ isCreate ? 'Buat Permission' : 'Simpan Perubahan' }}</BaseButton>
    </div>
  </form>
</template>
