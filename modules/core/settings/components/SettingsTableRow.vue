<script setup lang="ts">
import { computed } from 'vue'
import { Save, Settings2, Trash2, X, Pencil } from 'lucide-vue-next'

import type { OrganizationSetting, OrganizationSettingScope } from '../types/organization-settings.types'
import { getInputType } from '../utils/setting-value'
import { parseOptions } from '../utils/setting-options'
import { sourceOf, sourceBadgeClass, sourceDescription } from '../utils/setting-source'
import SettingValueInput from './SettingValueInput.vue'
import SettingValueDisplay from './SettingValueCell.vue'

const props = defineProps<{
  item: OrganizationSetting
  editing: boolean
  editValue: string
  saving: boolean
  uploading: boolean
  deleting: boolean
  scope: OrganizationSettingScope
  canDelete: boolean
}>()

const emit = defineEmits<{
  (e: 'start-edit'): void
  (e: 'cancel-edit'): void
  (e: 'save'): void
  (e: 'upload', file: File): void
  (e: 'delete'): void
  (e: 'update:editValue', value: string): void
  (e: 'quick-save', value: string): void
  (e: 'open-full-edit'): void
}>()

const inputType = computed(() => getInputType(props.item))
const options = computed(() => parseOptions(props.item.options))
const source = computed(() => sourceOf(props.item))
/** Radio & checkbox langsung simpan — tidak butuh tombol Edit. */
const canEdit = computed(() => !['radio', 'checkbox', 'file'].includes(inputType.value))

/**
 * Tipe file tidak butuh tombol hapus di pojok kanan atas
 * karena sudah ada tombol hapus di dalam BaseFileUploader.
 * Tipe radio & checkbox juga tidak butuh karena bisa di-toggle langsung.
 */
const canDeleteRow = computed(() => {
  return props.canDelete && !['radio', 'checkbox', 'file'].includes(inputType.value)
})
</script>

<template>
  <tr class="transition-colors hover:bg-slate-50/70" :class="editing ? 'bg-primary-50/30' : ''">
    <!-- Identitas -->
    <td class="px-5 py-4 align-top">
      <p class="text-sm font-semibold text-slate-800">{{ item.label || item.name }}</p>
      <p class="mt-1 break-all font-mono text-[11px] text-slate-400">{{ item.name }}</p>
      <p v-if="item.help_text" class="mt-2 max-w-[250px] text-xs leading-relaxed text-slate-500">
        {{ item.help_text }}
      </p>
    </td>

    <!-- Nilai -->
    <td class="relative px-5 py-4 align-top">
      <!-- Tombol pojok atas -->
      <div class="absolute right-3 top-3 z-10 flex items-center gap-1">
        <template v-if="editing">
          <button
            type="button"
            :disabled="saving"
            class="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
            aria-label="Batalkan edit"
            @click="emit('cancel-edit')"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </template>
        <template v-else>
          <button
            v-if="canEdit"
            type="button"
            :disabled="saving || deleting"
            class="rounded-md p-1 text-slate-400 transition hover:bg-primary-50 hover:text-primary-700 disabled:opacity-40"
            aria-label="Edit"
            @click="emit('start-edit')"
          >
            <Settings2 class="h-3.5 w-3.5" />
          </button>
          <button
            v-if="canDeleteRow"
            type="button"
            :disabled="deleting || saving"
            class="rounded-md p-1 text-rose-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
            aria-label="Hapus override"
            @click="emit('delete')"
          >
            <Trash2 class="h-3.5 w-3.5" />
          </button>
        </template>
      </div>

      <!-- Mode edit (hanya untuk tipe yang butuh) -->
      <div v-if="editing" class="pr-8">
        <SettingValueInput
          :type="inputType"
          :model-value="editValue"
          :options="options"
          :disabled="saving"
          @update:model-value="(v) => emit('update:editValue', v)"
        />

        <div class="mt-2 flex items-center gap-2">
          <button
            type="button"
            :disabled="saving"
            class="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
            @click="emit('save')"
          >
            <Save class="h-3.5 w-3.5" />
            {{ saving ? 'Menyimpan...' : 'Simpan' }}
          </button>
          <button
            type="button"
            :disabled="saving"
            class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
            @click="emit('cancel-edit')"
          >
            Batal
          </button>
        </div>
      </div>

      <!-- Mode baca -->
      <SettingValueDisplay
        v-else
        :item="item"
        :saving="saving"
        :uploading="uploading"
        @start-edit="emit('start-edit')"
        @upload="(f) => emit('upload', f)"
        @quick-save="(v) => emit('quick-save', v)"
      />
    </td>

    <!-- Sumber -->
    <td class="px-5 py-4 align-top">
      <div class="inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ring-1 ring-inset" :class="sourceBadgeClass[source]">
        {{ source }}
      </div>
      <p class="mt-1.5 text-[10px] text-slate-400">{{ sourceDescription[source] }}</p>
    </td>
    <td class="px-5 py-4 align-top text-right">
      <div v-if="!editing" class="flex items-center justify-end gap-1">
        <!-- Tombol Edit Lengkap (Selalu muncul kecuali tipe file/radio/checkbox yang tak butuh modal) -->
        <button
          type="button"
          :disabled="saving || deleting"
          class="rounded-md p-1.5 text-slate-400 transition hover:bg-primary-50 hover:text-primary-700 disabled:opacity-40"
          title="Edit Pengaturan Lengkap"
          @click="emit('open-full-edit')"
        >
          <Pencil class="h-4 w-4" />
        </button>

        <!-- Tombol Hapus Override -->
        <button
          v-if="canDeleteRow"
          type="button"
          :disabled="deleting || saving"
          class="rounded-md p-1.5 text-rose-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
          title="Hapus override"
          @click="emit('delete')"
        >
          <Trash2 class="h-4 w-4" />
        </button>
      </div>
    </td>
  </tr>
</template>
