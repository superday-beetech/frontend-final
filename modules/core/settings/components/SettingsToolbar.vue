<script setup lang="ts">
import { Search } from 'lucide-vue-next'
import type { OrganizationSettingScope } from '../types/organization-settings.types'

const search = defineModel<string>('search', { required: true })
const scope = defineModel<OrganizationSettingScope>('scope', { required: true })

defineProps<{
  unitAvailable: boolean
}>()

const emit = defineEmits<{ (e: 'change-scope', scope: OrganizationSettingScope): void }>()

function selectScope(next: OrganizationSettingScope): void {
  if (scope.value === next) return
  scope.value = next
  emit('change-scope', next)
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-3">
    <div class="relative min-w-[200px] flex-1">
      <Search class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        v-model="search"
        type="search"
        placeholder="Cari nama, label, atau key pengaturan..."
        class="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
      />
    </div>

    <div class="flex rounded-lg border border-slate-200 bg-white p-1">
      <button
        type="button"
        class="rounded-md px-3 py-1.5 text-xs font-semibold transition-colors"
        :class="scope === 'organization' ? 'bg-primary-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'"
        @click="selectScope('organization')"
      >
        Organization
      </button>
      <button
        type="button"
        :disabled="!unitAvailable"
        class="rounded-md px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
        :class="scope === 'unit' ? 'bg-primary-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'"
        @click="selectScope('unit')"
      >
        Unit
      </button>
    </div>
  </div>
</template>
