<script setup lang="ts">
import PosIcon from './PosIcon.vue'

withDefaults(
  defineProps<{
    title?: string
    subtitle?: string
    icon?: string
    tone?: 'primary' | 'info' | 'success' | 'warning' | 'danger'
    shortcut?: string
    flush?: boolean
    scroll?: boolean
  }>(),
  { tone: 'primary' }
)
</script>

<template>
  <section class="pos-panel">
    <header
      v-if="title || subtitle || icon || shortcut || $slots.actions"
      class="pos-panel-head"
      :class="{ 'justify-between': title || subtitle || icon }"
    >
      <span v-if="icon" class="pos-icon-tile" :class="`tone-${tone}`" aria-hidden="true">
        <PosIcon :name="icon" />
      </span>

      <div v-if="title || subtitle" class="pos-panel-title">
        <h6 v-if="title">{{ title }}</h6>
        <small v-if="subtitle">{{ subtitle }}</small>
      </div>

      <!-- Jika tidak ada title/icon, pos-panel-extra jadi flex-1 agar full width -->
      <div class="pos-panel-extra" :class="{ 'flex-1': !title && !subtitle && !icon, 'justify-end': !title && !subtitle && !icon }">
        <slot name="actions" />
        <kbd v-if="shortcut">{{ shortcut }}</kbd>
      </div>
    </header>

    <div class="pos-panel-body" :class="{ 'is-flush': flush, 'is-scroll': scroll }">
      <slot />
    </div>

    <footer v-if="$slots.footer" class="pos-panel-foot">
      <slot name="footer" />
    </footer>
  </section>
</template>
<!-- <script setup lang="ts">
import PosIcon from './PosIcon.vue'

withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    icon?: string
    tone?: 'primary' | 'info' | 'success' | 'warning' | 'danger'
    shortcut?: string
    flush?: boolean
    scroll?: boolean
  }>(),
  { tone: 'primary' }
)
</script>

<template>
  <section class="pos-panel">
    <header class="pos-panel-head">
      <span v-if="icon" class="pos-icon-tile" :class="`tone-${tone}`" aria-hidden="true">
        <PosIcon :name="icon" />
      </span>
      <div class="pos-panel-title">
        <h6>{{ title }}</h6>
        <small v-if="subtitle">{{ subtitle }}</small>
      </div>
      <div class="pos-panel-extra">
        <slot name="actions" />
        <kbd v-if="shortcut">{{ shortcut }}</kbd>
      </div>
    </header>
    <div class="pos-panel-body" :class="{ 'is-flush': flush, 'is-scroll': scroll }">
      <slot />
    </div>
    <footer v-if="$slots.footer" class="pos-panel-foot"><slot name="footer" /></footer>
  </section>
</template>
 -->
