<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RefreshCw, Settings2 } from 'lucide-vue-next'

import PageHeader from '@/shared/components/ui/primitives/PageHeader.vue'
import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'
import { useOrganizationStore } from '@/modules/auth/stores/organization.store'

import OrganizationUnitTypeManager from '../components/OrganizationUnitTypeManager.vue'
import { organizationUnitTypesApi } from '../api/organization-unit-type.api'
import type { OrganizationUnitType } from '../types/organization.types'

const organizationStore = useOrganizationStore()
const organizationId = computed(() => Number(organizationStore.activeOrganization?.id ?? 0))

const types = ref<OrganizationUnitType[]>([])
const loading = ref(false)
const errorMessage = ref('')
const showManager = ref(false)

async function loadTypes(): Promise<void> {
  if (!organizationId.value) {
    types.value = []
    return
  }

  loading.value = true
  errorMessage.value = ''

  try {
    types.value = await organizationUnitTypesApi.index(organizationId.value, true)
  } catch (error) {
    const err = error as { response?: { data?: { message?: string } }; message?: string }
    errorMessage.value = err.response?.data?.message || err.message || 'Gagal memuat jenis unit.'
  } finally {
    loading.value = false
  }
}

watch(organizationId, () => {
  void loadTypes()
})

onMounted(async () => {
  try {
    if (!organizationStore.initialized) {
      await organizationStore.initialize()
    }
    await loadTypes()
  } catch (error) {
    const err = error as { message?: string }
    errorMessage.value = err.message || 'Gagal memuat konteks organisasi.'
  }
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Jenis Unit Organisasi"
      subtitle="Kelola katalog jenis unit untuk organisasi aktif."
      :breadcrumbs="[{ label: 'Core' }, { label: 'Organisasi', to: '/core/organizations' }, { label: 'Jenis Unit' }]"
    >
      <template #actions>
        <BaseButton variant="secondary" :loading="loading" @click="loadTypes">
          <RefreshCw class="h-4 w-4" />
          Refresh
        </BaseButton>
        <BaseButton :disabled="!organizationId" @click="showManager = true">
          <Settings2 class="h-4 w-4" />
          Kelola Jenis Unit
        </BaseButton>
      </template>
    </PageHeader>

    <div v-if="!organizationId" class="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
      Pilih organisasi aktif terlebih dahulu.
    </div>

    <div v-if="errorMessage" class="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
      {{ errorMessage }}
    </div>

    <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
        <h2 class="font-semibold text-slate-800 dark:text-white">Daftar Jenis Unit</h2>
        <p class="mt-1 text-xs text-slate-500">Jenis bawaan sistem dan jenis khusus organisasi.</p>
      </div>

      <div v-if="loading" class="p-8 text-center text-sm text-slate-500">Memuat jenis unit...</div>
      <div v-else-if="types.length === 0" class="p-8 text-center text-sm text-slate-500">Belum ada data jenis unit.</div>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th class="px-5 py-3">Kode</th>
              <th class="px-5 py-3">Nama</th>
              <th class="px-5 py-3">Deskripsi</th>
              <th class="px-5 py-3">Kategori</th>
              <th class="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="item in types" :key="item.id">
              <td class="px-5 py-3 font-mono text-xs">{{ item.code }}</td>
              <td class="px-5 py-3 font-medium text-slate-800 dark:text-white">{{ item.name }}</td>
              <td class="px-5 py-3 text-slate-500">{{ item.description || '-' }}</td>
              <td class="px-5 py-3 text-slate-500">{{ item.is_system ? 'Sistem' : 'Organisasi' }}</td>
              <td class="px-5 py-3">
                <span :class="item.status === 'active' ? 'text-emerald-700' : 'text-slate-500'">{{ item.status }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <OrganizationUnitTypeManager
      v-model="showManager"
      :organization-id="organizationId"
      :types="types"
      @changed="loadTypes"
    />
  </div>
</template>
