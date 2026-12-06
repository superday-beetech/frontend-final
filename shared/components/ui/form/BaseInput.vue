<!--shared/components/ui/form/BaseInput.vue-->
<script setup lang="ts">
import { computed, useAttrs } from 'vue'
import type { Component } from 'vue'

defineOptions({
  inheritAttrs: false,
})

type InputSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

const props = withDefaults(
  defineProps<{
    modelValue: string | number | null
    label?: string
    placeholder?: string
    type?: string
    error?: string
    required?: boolean
    disabled?: boolean
    readonly?: boolean
    maxlength?: string | number
    icon?: Component
    iconRight?: Component
    floating?: boolean
    prefixText?: string
    suffixText?: string
    size?: InputSize
  }>(),
  {
    type: 'text',
    disabled: false,
    readonly: false,
    floating: false,
    size: 'md',
  }
)

defineEmits<{
  'update:modelValue': [value: string]
  'click:icon': []
  'click:icon-right': []
}>()

const attrs = useAttrs()

const hasValue = computed(() => {
  return props.modelValue !== null && props.modelValue !== undefined && String(props.modelValue).trim() !== ''
})

/* =========================================================
 * SIZE CONFIG
 * ========================================================= */
const sizeConfig = computed(() => {
  const map: Record<
    InputSize,
    {
      input: string // padding & text-size input
      icon: string // ukuran icon kiri/kanan
      iconPos: string // posisi icon kiri
      iconRightPos: string // posisi icon kanan
      labelPad: string // padding kiri label (saat ada icon)
      labelPos: string // posisi label default (non-floating)
      prefixPos: string // posisi prefix text
      floatLabelLeft: string // posisi kiri floating label (dengan icon)
      floatLabelLeftPlain: string // posisi kiri floating label (tanpa icon)
      floatLabelTop: string // posisi top saat floating aktif
      errorText: string // text-size pesan error
    }
  > = {
    xs: {
      input: 'px-2.5 py-1.5 text-xs',
      icon: 'w-3.5 h-3.5',
      iconPos: 'left-2.5',
      iconRightPos: 'right-2',
      labelPad: 'pl-8',
      labelPos: 'text-[11px]',
      prefixPos: 'left-2.5 text-[11px]',
      floatLabelLeft: 'left-8',
      floatLabelLeftPlain: 'left-2.5',
      floatLabelTop: '-top-1.5 text-[9px]',
      errorText: 'text-[11px]',
    },
    sm: {
      input: 'px-3 py-2 text-xs',
      icon: 'w-4 h-4',
      iconPos: 'left-3',
      iconRightPos: 'right-2.5',
      labelPad: 'pl-9',
      labelPos: 'text-xs',
      prefixPos: 'left-3 text-xs',
      floatLabelLeft: 'left-9',
      floatLabelLeftPlain: 'left-3',
      floatLabelTop: '-top-2 text-[10px]',
      errorText: 'text-xs',
    },
    md: {
      input: 'px-3.5 py-2.5 text-sm',
      icon: 'w-4.5 h-4.5',
      iconPos: 'left-3.5',
      iconRightPos: 'right-3',
      labelPad: 'pl-10',
      labelPos: 'text-xs',
      prefixPos: 'left-3.5 text-xs',
      floatLabelLeft: 'left-10',
      floatLabelLeftPlain: 'left-3.5',
      floatLabelTop: '-top-2 text-[11px]',
      errorText: 'text-xs',
    },
    lg: {
      input: 'px-4 py-3 text-sm',
      icon: 'w-5 h-5',
      iconPos: 'left-4',
      iconRightPos: 'right-3.5',
      labelPad: 'pl-11',
      labelPos: 'text-sm',
      prefixPos: 'left-4 text-sm',
      floatLabelLeft: 'left-11',
      floatLabelLeftPlain: 'left-4',
      floatLabelTop: '-top-2.5 text-[11px]',
      errorText: 'text-xs',
    },
    xl: {
      input: 'px-5 py-3.5 text-base',
      icon: 'w-5.5 h-5.5',
      iconPos: 'left-5',
      iconRightPos: 'right-4',
      labelPad: 'pl-12',
      labelPos: 'text-base',
      prefixPos: 'left-5 text-base',
      floatLabelLeft: 'left-12',
      floatLabelLeftPlain: 'left-5',
      floatLabelTop: '-top-3 text-xs',
      errorText: 'text-sm',
    },
  }
  return map[props.size]
})
</script>

<template>
  <div class="w-full">
    <!-- ========================================================= -->
    <!-- 1. MODE FLOATING LABEL                                    -->
    <!-- ========================================================= -->
    <div v-if="floating" class="relative">
      <div class="relative flex items-center">
        <!-- Left Icon -->
        <component
          v-if="icon"
          :is="icon"
          class="absolute pointer-events-none transition-colors"
          :class="[sizeConfig.icon, sizeConfig.iconPos, hasValue ? 'text-primary-500' : 'text-slate-400 peer-focus:text-primary-500']"
        />

        <input
          v-bind="attrs"
          :type="type"
          :value="modelValue"
          :maxlength="maxlength"
          :placeholder="placeholder || ' '"
          :disabled="disabled"
          :readonly="readonly"
          @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
          class="peer w-full rounded-xl border bg-white transition-all placeholder:text-transparent focus:outline-none focus:ring-3 disabled:bg-slate-100 disabled:text-slate-500"
          :class="[
            sizeConfig.input,
            icon ? sizeConfig.labelPad : '',
            iconRight || suffixText ? 'pr-10' : '',
            error
              ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
              : 'border-slate-300 focus:border-primary-500 focus:ring-primary-500/20',
          ]"
        />

        <!-- Floating Label -->
        <label
          class="absolute text-slate-500 transition-all pointer-events-none"
          :class="[
            icon ? sizeConfig.floatLabelLeft : sizeConfig.floatLabelLeftPlain,
            hasValue
              ? `${sizeConfig.floatLabelTop} px-1 font-semibold text-primary-600 bg-white rounded-md`
              : `peer-focus:${sizeConfig.floatLabelTop} peer-focus:px-1 peer-focus:font-semibold peer-focus:text-primary-600 peer-focus:bg-white peer-focus:rounded-md top-3.5 ${sizeConfig.labelPos} text-slate-500`,
          ]"
        >
          {{ label }}
          <span v-if="required" class="text-rose-500">*</span>
        </label>

        <!-- Right Icon / Suffix -->
        <div v-if="iconRight || suffixText" class="absolute flex items-center gap-1.5" :class="sizeConfig.iconRightPos">
          <component
            v-if="iconRight"
            :is="iconRight"
            @click="$emit('click:icon-right')"
            class="cursor-pointer transition-colors"
            :class="[
              sizeConfig.icon,
              hasValue ? 'text-primary-500 hover:text-primary-600' : 'text-slate-400 hover:text-slate-600 peer-focus:text-primary-500',
            ]"
          />
          <span
            v-if="suffixText"
            class="font-semibold transition-colors"
            :class="[sizeConfig.labelPos, hasValue ? 'text-primary-500' : 'text-slate-400']"
          >
            {{ suffixText }}
          </span>
        </div>
      </div>
    </div>

    <!-- ========================================================= -->
    <!-- 2. MODE STANDAR (Non-Floating)                            -->
    <!-- ========================================================= -->
    <div v-else>
      <label v-if="label" class="block font-medium text-slate-700 mb-1.5" :class="sizeConfig.labelPos">
        {{ label }}
        <span v-if="required" class="text-rose-500">*</span>
      </label>

      <div class="relative flex items-center">
        <!-- Left Icon -->
        <component
          v-if="icon"
          :is="icon"
          class="absolute text-slate-400 pointer-events-none"
          :class="[sizeConfig.icon, sizeConfig.iconPos]"
        />

        <!-- Prefix Text (Cth: Rp) -->
        <div v-if="prefixText" class="absolute font-bold text-slate-500 select-none" :class="sizeConfig.prefixPos">
          {{ prefixText }}
        </div>

        <input
          v-bind="attrs"
          :type="type"
          :value="modelValue"
          :maxlength="maxlength"
          :placeholder="placeholder"
          :disabled="disabled"
          :readonly="readonly"
          @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
          class="w-full rounded-xl border bg-white text-slate-800 transition-colors placeholder:text-slate-400 focus:outline-none focus:ring-3 disabled:bg-slate-100 disabled:text-slate-500"
          :class="[
            sizeConfig.input,
            icon ? sizeConfig.labelPad : prefixText ? sizeConfig.labelPad : '',
            iconRight || suffixText ? 'pr-10' : '',
            error
              ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
              : 'border-slate-300 focus:border-primary-500 focus:ring-primary-500/20',
          ]"
        />

        <!-- Right Icon / Suffix Text -->
        <div v-if="iconRight || suffixText" class="absolute flex items-center gap-1.5 text-slate-400" :class="sizeConfig.iconRightPos">
          <component
            v-if="iconRight"
            :is="iconRight"
            @click="$emit('click:icon-right')"
            class="cursor-pointer hover:text-slate-600 transition-colors"
            :class="sizeConfig.icon"
          />
          <span v-if="suffixText" class="font-semibold text-slate-500" :class="sizeConfig.labelPos">
            {{ suffixText }}
          </span>
        </div>
      </div>
    </div>

    <!-- Pesan Error Validasi -->
    <p v-if="error" class="mt-1.5 text-rose-600 font-medium" :class="sizeConfig.errorText">
      {{ error }}
    </p>
  </div>
</template>
