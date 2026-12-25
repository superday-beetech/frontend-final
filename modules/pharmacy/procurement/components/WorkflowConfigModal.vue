<script setup lang="ts">
import { computed, reactive } from 'vue'
import { ChevronDown, ChevronUp } from '@lucide/vue'

interface WorkflowStep {
  key: 'review' | 'approve' | 'final_approve'
  label: string
  permission: string
}
interface PermissionOption {
  name: string
  description?: string | null
}
const props = defineProps<{
  config: { workflow_name: string; steps: WorkflowStep[] }
  permissions: PermissionOption[]
}>()
const emit = defineEmits<{ select: [payload: { workflow_name: string; steps: WorkflowStep[] }] }>()

const form = reactive({
  workflow_name: props.config.workflow_name || 'Workflow Purchase Order',
  steps: props.config.steps.map((step) => ({ ...step })),
})
const permissionOptions = computed(() => props.permissions.map((permission) => ({
  value: permission.name,
  label: permission.name,
})))
const canAddStep = computed(() => form.steps.length < 20)

function addStep(): void {
  if (!canAddStep.value) return
  const finalIndex = form.steps.findIndex((step) => step.key === 'final_approve')
  const step: WorkflowStep = {
    key: 'review',
    label: 'Review',
    permission: props.permissions.find((item) => item.name === 'procurement.purchase-api.review')?.name
      || props.permissions[0]?.name
      || '',
  }
  form.steps.splice(finalIndex < 0 ? form.steps.length : finalIndex, 0, step)
}
function moveStep(index: number, direction: -1 | 1): void {
  const target = index + direction
  if (index < 0 || target < 0 || target >= form.steps.length - 1) return
  const [step] = form.steps.splice(index, 1)
  form.steps.splice(target, 0, step)
}
function removeStep(index: number): void {
  if (form.steps[index]?.key === 'final_approve' || form.steps.length <= 1) return
  form.steps.splice(index, 1)
}
function setStepType(index: number, key: WorkflowStep['key']): void {
  const step = form.steps[index]
  if (!step || step.key === 'final_approve') return
  step.key = key
  step.label = key === 'review' ? 'Review' : 'Persetujuan'
  const defaultPermission = key === 'review'
    ? 'procurement.purchase-api.review'
    : 'procurement.purchase-api.approve'
  if (props.permissions.some((item) => item.name === defaultPermission)) step.permission = defaultPermission
}
function save(): void {
  if (!form.workflow_name.trim() || !form.steps.length) return
  const final = form.steps[form.steps.length - 1]
  if (final.key !== 'final_approve') return
  emit('select', {
    workflow_name: form.workflow_name.trim(),
    steps: form.steps.map((step) => ({ ...step })),
  })
}
</script>

<template>
  <div class="space-y-5">
    <div class="rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs leading-relaxed text-sky-900">
      Kewenangan tiap tahap mengikuti permission RBAC. Workflow yang dikonfigurasi menerapkan pemisahan tugas: pembuat PO tidak dapat menyetujui/menolak PO sendiri dan setiap tahap harus diproses petugas berbeda. Untuk proses satu operator, gunakan alur persetujuan default tanpa konfigurasi workflow. Perubahan hanya berlaku untuk PO yang diajukan setelah konfigurasi diaktifkan.
    </div>
    <div>
      <label class="mb-1.5 block text-xs font-semibold text-slate-600">Nama workflow</label>
      <input v-model="form.workflow_name" maxlength="120" class="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15" />
    </div>
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-sm font-semibold text-slate-900">Urutan tahapan</h3>
          <p class="text-xs text-slate-500">Tahap persetujuan akhir harus berada paling bawah.</p>
        </div>
        <button type="button" :disabled="!canAddStep" class="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40" @click="addStep">Tambah tahap</button>
      </div>
      <div v-for="(step, index) in form.steps" :key="index" class="rounded-xl border border-slate-200 bg-white p-3">
        <div class="mb-3 flex items-center justify-between gap-3">
          <span class="text-xs font-bold text-slate-500">TAHAP {{ index + 1 }}</span>
          <div v-if="step.key !== 'final_approve'" class="ml-auto flex items-center gap-1">
            <button type="button" :disabled="index === 0" class="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 disabled:opacity-30" aria-label="Naikkan tahap" @click="moveStep(index, -1)">
              <ChevronUp class="h-3.5 w-3.5" />
            </button>
            <button type="button" :disabled="index >= form.steps.length - 2" class="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 disabled:opacity-30" aria-label="Turunkan tahap" @click="moveStep(index, 1)">
              <ChevronDown class="h-3.5 w-3.5" />
            </button>
          </div>
          <button v-if="step.key !== 'final_approve'" type="button" class="text-xs font-semibold text-rose-600 hover:text-rose-700" @click="removeStep(index)">Hapus</button>
          <span v-else class="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">Tahap wajib terakhir</span>
        </div>
        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-600">Jenis tahap</label>
            <select :value="step.key" :disabled="step.key === 'final_approve'" class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" @change="setStepType(index, ($event.target as HTMLSelectElement).value as WorkflowStep['key'])">
              <option value="review">Review</option>
              <option value="approve">Persetujuan</option>
              <option value="final_approve" disabled>Persetujuan akhir</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-600">Nama tahap</label>
            <input v-model="step.label" maxlength="120" class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div class="sm:col-span-2">
            <label class="mb-1 block text-xs font-medium text-slate-600">Permission RBAC yang wajib dimiliki</label>
            <select v-model="step.permission" class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
              <option v-for="permission in permissionOptions" :key="permission.value" :value="permission.value">{{ permission.label }}</option>
            </select>
          </div>
        </div>
      </div>
    </div>
    <div class="flex justify-end border-t border-slate-100 pt-4">
      <button type="button" class="rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700" @click="save">Aktifkan workflow ini</button>
    </div>
  </div>
</template>
