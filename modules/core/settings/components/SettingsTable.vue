<script setup lang="ts">
import { computed } from 'vue'
import { Plus, RefreshCw, Settings2 } from 'lucide-vue-next'
import type { OrganizationSetting, OrganizationSettingScope } from '../types/organization-settings.types'
import SettingsRow from './SettingsTableRow.vue'

const props = defineProps<{
  items: OrganizationSetting[]
  loading: boolean
  activeType: string
  searchQuery: string
  editingName: string | null
  editValue: string
  savingName: string | null
  uploadingName: string | null
  deletingName: string | null
  selectedScope: OrganizationSettingScope
  organizationId: number
  unitId: number
  activeTypeLabel?: string
}>()

const emit = defineEmits<{
  (e: 'start-edit', name: string, value: string | null): void
  (e: 'cancel-edit'): void
  (e: 'save-inline', item: OrganizationSetting, raw: string): void
  (e: 'quick-save', item: OrganizationSetting, value: string): void
  (e: 'upload', item: OrganizationSetting, file: File): void
  (e: 'delete', item: OrganizationSetting): void
  (e: 'update:edit-value', value: string): void
  (e: 'create'): void
  (e: 'open-full-edit', item: OrganizationSetting): void
}>()

const visible = computed(() => {
  const q = props.searchQuery.trim().toLowerCase()
  return props.items.filter((item) => {
    const type = item.type?.trim() || 'general'
    if (type !== props.activeType) return false
    if (!q) return true
    return item.name.toLowerCase().includes(q) || (item.label ?? '').toLowerCase().includes(q)
  })
})

function canDelete(item: OrganizationSetting): boolean {
  if (props.selectedScope === 'unit') {
    return props.unitId > 0 && item.unit_id !== null && Number(item.unit_id) === props.unitId
  }
  return item.organization_id !== null && Number(item.organization_id) === props.organizationId && item.unit_id === null
}
</script>

<template>
  <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
    <!-- Loading -->
    <div v-if="loading" class="flex flex-col items-center justify-center gap-3 p-16">
      <RefreshCw class="h-6 w-6 animate-spin text-primary-600" />
      <p class="text-sm text-slate-500">Memuat konfigurasi...</p>
    </div>

    <!-- Empty -->
    <div v-else-if="!visible.length" class="flex flex-col items-center justify-center p-16 text-center">
      <div class="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100">
        <Settings2 class="h-6 w-6 text-slate-400" />
      </div>
      <h3 class="text-sm font-semibold text-slate-700">Tidak ada pengaturan</h3>
      <p class="mt-1 max-w-sm text-xs text-slate-500">
        Tidak ada pengaturan pada kategori
        <strong>{{ activeTypeLabel || activeType }}</strong>
        <span v-if="searchQuery">untuk pencarian "{{ searchQuery }}"</span>
        .
      </p>
      <!-- di empty state, ganti tombol -->
      <button
        type="button"
        class="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-2 text-xs font-semibold text-white hover:bg-primary-700"
        @click="emit('create')"
      >
        <Plus class="h-3.5 w-3.5" />
        Tambah pengaturan di kategori ini
      </button>
    </div>

    <!-- Table -->
    <div v-else class="overflow-x-auto">
      <table class="w-full min-w-[900px] text-left">
        <thead class="bg-slate-50">
          <tr class="border-b border-slate-200">
            <th class="w-[28%] px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Pengaturan</th>
            <th class="w-[52%] px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Nilai Konfigurasi</th>
            <th class="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Sumber</th>
            <th class="w-[100px] px-5 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Aksi</th>
          </tr>
        </thead>

        <tbody class="divide-y divide-slate-100">
          <SettingsRow
            v-for="item in visible"
            :key="item.id"
            :item="item"
            :editing="editingName === item.name"
            :edit-value="editingName === item.name ? editValue : ''"
            :saving="savingName === item.name"
            :uploading="uploadingName === item.name"
            :deleting="deletingName === item.name"
            :scope="selectedScope"
            :can-delete="canDelete(item)"
            @start-edit="emit('start-edit', item.name, item.value)"
            @cancel-edit="emit('cancel-edit')"
            @quick-save="(v) => emit('quick-save', item, v)"
            @save="emit('save-inline', item, editValue)"
            @upload="(file) => emit('upload', item, file)"
            @update:edit-value="(v) => emit('update:edit-value', v)"
            @open-full-edit="emit('open-full-edit', item)"
          />
        </tbody>
      </table>
    </div>

    <!-- Footer -->
    <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-5 py-3">
      <p class="text-[11px] text-slate-500">Menampilkan {{ visible.length }} dari {{ items.length }} pengaturan.</p>
      <p class="text-[11px] text-slate-400">Perubahan disimpan pada scope yang dipilih.</p>
    </div>
  </section>
</template>
