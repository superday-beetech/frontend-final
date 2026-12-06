<script setup lang="ts">
import { computed } from 'vue'
import type { OrganizationSettingInputType } from '../types/organization-settings.types'
import type { SettingOption } from '../utils/setting-options'

import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseCheckbox from '@/shared/components/ui/form/BaseCheckbox.vue'
import BaseRadioGroup from '@/shared/components/ui/form/BaseRadioGroup.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'
import RichTextInput from '@/shared/components/ui/editor/RichTextEditor.vue'

const props = defineProps<{
  type: OrganizationSettingInputType
  modelValue: string
  options: SettingOption[]
  disabled?: boolean
}>()

const emit = defineEmits<{ (e: 'update:modelValue', v: string): void }>()

const radioOptions = computed(() => props.options.map((o) => ({ label: o.label, value: o.value })))
const selectOptions = computed(() => props.options.map((o) => ({ label: o.label, value: o.value })))

function update(v: string): void {
  emit('update:modelValue', v)
}
</script>

<template>
  <!-- CHECKBOX -->
  <BaseCheckbox
    v-if="type === 'checkbox'"
    :model-value="modelValue"
    true-value="1"
    false-value="0"
    :label="modelValue === '1' ? 'Aktif' : 'Nonaktif'"
    :disabled="disabled"
    variant="default"
    @update:model-value="(v) => update(String(v))"
  />

  <!-- 🟢 TEXTAREA (Auto Rich Text / Textarea Biasa) -->
  <div v-else-if="type === 'textarea'" class="w-full min-w-[300px]">
    <RichTextInput
      :model-value="modelValue"
      :disabled="disabled"
      :min-height="120"
      placeholder="Mulai menulis..."
      @update:model-value="update"
    />
  </div>
  <!-- DROPDOWN -->
  <BaseSelect
    v-else-if="type === 'dropdown'"
    :model-value="modelValue"
    :options="selectOptions"
    :disabled="disabled"
    clearable
    @update:model-value="(v) => update(v == null ? '' : String(v))"
  />

  <!-- TIMEZONES -->
  <BaseSelect
    v-else-if="type === 'timezones'"
    :model-value="modelValue"
    :options="selectOptions"
    :disabled="disabled"
    searchable
    search-placeholder="Cari zona waktu..."
    placeholder="— Pilih zona waktu —"
    @update:model-value="(v) => update(v == null ? '' : String(v))"
  />

  <!-- RADIO -->
  <BaseRadioGroup
    v-else-if="type === 'radio' && options.length"
    :model-value="modelValue"
    :options="radioOptions"
    :disabled="disabled"
    variant="card"
    @update:model-value="(v) => update(String(v))"
  />

  <!-- INPUT default -->
  <BaseInput v-else :model-value="modelValue" :disabled="disabled" @update:model-value="update" />
</template>
