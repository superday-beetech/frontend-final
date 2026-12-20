<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import PosIcon from '../shared/PosIcon.vue'
import InventoryLocationSelect from '@/modules/inventory/components/InventoryLocationSelect.vue'

type PosMenuItem = {
  id?: string
  label?: string
  shortcut?: string
  disabled?: boolean
  separator?: boolean
  checked?: boolean
}

type PosMenu = {
  id: string
  label: string
  items: PosMenuItem[]
}

const props = withDefaults(
  defineProps<{
    menus: PosMenu[]
    clock?: string
    greeting?: string
    cashier?: string
    cashierName?: string
    fullscreen?: boolean
    compact?: boolean
    workspace?: string
    userTitle?: string

    /** Varian tampilan identitas: inline (pill statis) atau dropdown modern */
    identityMode?: 'inline' | 'dropdown'

    saleNumber?: string | null
    saleLoading?: string | null
    status?: string
    processing?: boolean
    loadingHeld?: boolean
    canHold?: boolean
    canNew?: boolean
    clockTime?: string
    soundEnabled?: boolean
    locationId?: number | null
    locationDisabled?: boolean
  }>(),
  {
    canHold: true,
    canNew: true,
    soundEnabled: true,
    identityMode: 'dropdown',
  }
)

const emit = defineEmits<{
  action: [id: string]
  newTransaction: []
  holdTransaction: []
  refresh: []
  back: []
  toggleSound: []
  toggleShortcuts: []
  updateLocation: [value: number | null]
}>()

const root = ref<HTMLElement | null>(null)
const openId = ref<string | null>(null)

const statusClass = computed(() => ({
  'is-done': props.status === 'Selesai' || props.status === 'posted',
  'is-draft': props.status === 'Draft' || props.status === 'draft',
  'is-new': props.status !== 'Selesai' && props.status !== 'Draft' && props.status !== 'posted' && props.status !== 'draft',
}))

// --- Identity dropdown (workspace + kasir) ---
const identityOpen = ref(false)
const identityRef = ref<HTMLElement | null>(null)

const displayedCashier = computed(() => props.cashierName || props.cashier)

function toggleIdentity(): void {
  identityOpen.value = !identityOpen.value
  // tutup dropdown menu utama kalau identity dibuka
  if (identityOpen.value) openId.value = null
}

function toggle(id: string): void {
  openId.value = openId.value === id ? null : id
  if (openId.value) identityOpen.value = false
}

function hover(id: string): void {
  if (openId.value) openId.value = id
}

function pick(item: PosMenuItem): void {
  if (item.disabled || !item.id) return

  openId.value = null
  emit('action', item.id)
}

function onDocumentDown(event: MouseEvent): void {
  const target = event.target as Node

  if (openId.value && !root.value?.contains(target)) {
    openId.value = null
  }
  if (identityOpen.value && !identityRef.value?.contains(target)) {
    identityOpen.value = false
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    if (identityOpen.value) {
      identityOpen.value = false
      return
    }
    if (openId.value) {
      openId.value = null
      return
    }
  }

  if (!openId.value) return

  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    const ids = props.menus.map((menu) => menu.id)
    const currentIndex = ids.indexOf(openId.value)
    const step = event.key === 'ArrowRight' ? 1 : -1

    if (ids.length > 0) {
      openId.value = ids[(currentIndex + step + ids.length) % ids.length]
    }
  }
}

onMounted(() => {
  document.addEventListener('mousedown', onDocumentDown)
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocumentDown)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="pos-menubar-wrapper">
    <nav ref="root" class="pos-menubar" role="menubar" aria-label="Menu kasir">
      <div class="pos-menubar-brand" aria-label="Point of Sale">
        <span class="pos-menubar-brand-icon"><PosIcon name="receipt" :size="16" /></span>
        <strong>Point of Sale</strong>
      </div>
      <!-- Menu utama -->
      <div v-for="menu in menus" :key="menu.id" class="pos-menu">
        <button
          type="button"
          class="pos-menu-btn"
          :class="{ 'is-open': openId === menu.id }"
          role="menuitem"
          aria-haspopup="true"
          :aria-expanded="openId === menu.id"
          @click="toggle(menu.id)"
          @mouseenter="hover(menu.id)"
        >
          {{ menu.label }}
        </button>

        <ul v-if="openId === menu.id" class="pos-menu-list" role="menu">
          <template v-for="(item, index) in menu.items" :key="index">
            <li v-if="item.separator" class="pos-menu-sep" role="separator" />

            <li v-else role="none">
              <button type="button" class="pos-menu-item" role="menuitem" :disabled="item.disabled" @click="pick(item)">
                <span class="pos-menu-check">
                  {{ item.checked ? '✓' : '' }}
                </span>

                <span class="pos-menu-label">
                  {{ item.label }}
                </span>

                <kbd v-if="item.shortcut">
                  {{ item.shortcut }}
                </kbd>
              </button>
            </li>
          </template>
        </ul>
      </div>

      <!-- Informasi transaksi -->
      <div class="pos-menubar-transaction">
        <div class="pos-menubar-trx">
          <small>Transaksi</small>

          <strong>
            {{ saleNumber || 'Transaksi baru' }}
          </strong>

          <span v-if="status" class="pos-chip" :class="statusClass">
            {{ status }}
          </span>
        </div>
      </div>

      <!-- Aksi dan informasi kanan -->
      <div class="pos-menubar-end">
        <!-- Jam -->
        <div v-if="clockTime" class="pos-clock">
          <strong>{{ clockTime }}</strong>
          <small v-if="greeting">{{ greeting }}</small>
        </div>

        <!-- Bantuan shortcut -->
        <button
          type="button"
          class="pos-icon-button"
          title="Bantuan shortcut"
          aria-label="Bantuan shortcut"
          @click="emit('toggleShortcuts')"
        >
          <PosIcon name="keyboard" />
        </button>

        <!-- Refresh transaksi tertahan -->
        <button
          type="button"
          class="pos-icon-button"
          title="Muat ulang transaksi tertahan"
          aria-label="Muat ulang transaksi tertahan"
          :disabled="loadingHeld"
          @click="emit('refresh')"
        >
          <PosIcon name="refresh-cw" :class="{ 'animate-spin': loadingHeld }" />
        </button>

        <!-- Toggle suara -->
        <button
          type="button"
          class="pos-icon-button"
          :title="soundEnabled ? 'Matikan suara' : 'Aktifkan suara'"
          :aria-label="soundEnabled ? 'Matikan suara' : 'Aktifkan suara'"
          :aria-pressed="soundEnabled"
          @click="emit('toggleSound')"
        >
          <PosIcon :name="soundEnabled ? 'volume-2' : 'volume-x'" />
        </button>
        <!-- Tahan transaksi -->
        <!--
        <button type="button" class="pos-button" :disabled="processing || !canHold" @click="emit('holdTransaction')">
          <PosIcon name="pause" :size="16" />
          <span class="pos-button-label">Tahan</span>
          <kbd>F10</kbd>
        </button>

        <button type="button" class="pos-button" :disabled="processing || !canNew" @click="emit('newTransaction')">
            <PosIcon name="plus" :size="16" />
            <span class="pos-button-label">Transaksi baru</span>
            <kbd>F11</kbd>
        </button> -->
        <!-- Transaksi baru -->

        <!-- Jam tambahan -->
        <span v-if="clock" class="pos-menubar-clock" :title="greeting">
          <PosIcon name="clock-3" :size="15" />
          {{ clock }}
        </span>

        <!-- Mode ringkas -->
        <button
          type="button"
          class="pos-menubar-icon"
          :title="compact ? 'Tampilkan header' : 'Mode ringkas'"
          :aria-label="compact ? 'Tampilkan header' : 'Mode ringkas'"
          @click="emit('action', 'compact')"
        >
          <PosIcon :name="compact ? 'panel-top-open' : 'panel-top-close'" />
        </button>

        <!-- Fullscreen -->
        <button
          type="button"
          class="pos-menubar-icon"
          :title="fullscreen ? 'Keluar layar penuh' : 'Layar penuh'"
          :aria-label="fullscreen ? 'Keluar layar penuh' : 'Layar penuh'"
          @click="emit('action', 'fullscreen')"
        >
          <PosIcon :name="fullscreen ? 'minimize' : 'maximize'" />
        </button>
        <!-- Lokasi stok untuk transaksi POS -->
        <div class="pos-location-select">
          <InventoryLocationSelect
            compact
            empty-label="Semua Lokasi"
            :model-value="locationId ?? null"
            :disabled="locationDisabled"
            :searchable="false"
            @update:model-value="emit('updateLocation', $event)"
          />
        </div>
        <!-- ============ IDENTITAS (2 varian) ============ -->

        <!-- VARIAN 1: inline (pill statis, seperti awal) -->
        <template v-if="identityMode === 'inline'">
          <span v-if="workspace" class="pos-identity-inline" title="Organisasi / unit aktif">
            <PosIcon name="building-2" :size="15" />
            <span class="pos-identity-inline-label">{{ workspace }}</span>
          </span>

          <span v-if="displayedCashier" class="pos-identity-inline" :title="userTitle || 'Kasir yang sedang aktif'">
            <PosIcon name="user-round" :size="15" />
            <span class="pos-identity-inline-label">{{ displayedCashier }}</span>
          </span>
        </template>

        <!-- VARIAN 2: dropdown modern -->
        <span v-else-if="workspace || displayedCashier" ref="identityRef" class="pos-identity">
          <button
            type="button"
            class="pos-identity-trigger"
            :class="{ 'is-open': identityOpen }"
            :title="userTitle || 'Organisasi & kasir aktif'"
            aria-haspopup="true"
            :aria-expanded="identityOpen"
            @click="toggleIdentity"
          >
            <PosIcon name="building-2" :size="15" />
            <!-- uncomment kalau mau label tampil di pill -->
            <!-- <span class="pos-identity-label">{{ workspace || '-' }}</span> -->
            <span class="pos-identity-sep" />
            <PosIcon name="user-round" :size="15" />
            <span class="pos-identity-label">{{ displayedCashier || '-' }}</span>
            <PosIcon name="chevron-down" :size="14" class="pos-identity-chevron" />
          </button>

          <transition name="pos-drop">
            <div v-if="identityOpen" class="pos-identity-menu" role="menu">
              <div class="pos-identity-section">
                <div class="pos-identity-title">Organisasi / Unit</div>
                <div class="pos-identity-value">
                  <PosIcon name="building-2" :size="15" />
                  <span>{{ workspace || 'Belum dipilih' }}</span>
                </div>
              </div>

              <div class="pos-identity-section">
                <div class="pos-identity-title">Kasir Aktif</div>
                <div class="pos-identity-value">
                  <PosIcon name="user-round" :size="15" />
                  <div>
                    <div class="pos-identity-name">{{ displayedCashier || '-' }}</div>
                    <div v-if="userTitle" class="pos-identity-sub">{{ userTitle }}</div>
                  </div>
                </div>
              </div>
            </div>
          </transition>
        </span>

        <!-- Kembali ke dashboard -->
        <button type="button" class="pos-icon-button" title="Kembali ke dashboard" aria-label="Kembali ke dashboard" @click="emit('back')">
          <PosIcon name="arrow-left" />
        </button>
      </div>
    </nav>
  </div>
</template>

<style scoped>
/* ============================================
   VARIAN 1: inline (pill statis)
   ============================================ */
.pos-identity-inline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(255, 255, 255, 0.75);
  font-size: 13px;
  color: inherit;
  white-space: nowrap;
  transition:
    background 0.15s,
    border-color 0.15s;
}
.pos-identity-inline:hover {
  background: #fff;
  border-color: rgba(0, 0, 0, 0.15);
}

.pos-identity-inline-label {
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ============================================
   VARIAN 2: dropdown modern
   ============================================ */
.pos-identity {
  position: relative;
  display: inline-flex;
}

.pos-identity-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(255, 255, 255, 0.75);
  cursor: pointer;
  font-size: 13px;
  color: inherit;
  transition:
    background 0.15s,
    border-color 0.15s,
    box-shadow 0.15s;
}
.pos-identity-trigger:hover,
.pos-identity-trigger.is-open {
  background: #fff;
  border-color: rgba(0, 0, 0, 0.15);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.pos-identity-label {
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pos-identity-sep {
  width: 1px;
  height: 14px;
  background: rgba(0, 0, 0, 0.15);
  margin: 0 2px;
}

.pos-identity-chevron {
  opacity: 0.6;
  transition: transform 0.2s;
}
.pos-identity-trigger.is-open .pos-identity-chevron {
  transform: rotate(180deg);
}

.pos-identity-menu {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  min-width: 260px;
  padding: 8px;
  border-radius: 12px;
  background: #fff;
  border: 1px solid rgba(0, 0, 0, 0.08);
  box-shadow:
    0 12px 32px rgba(0, 0, 0, 0.12),
    0 2px 6px rgba(0, 0, 0, 0.06);
  z-index: 1000;
}

.pos-identity-section {
  padding: 8px 10px;
  border-radius: 8px;
}
.pos-identity-section + .pos-identity-section {
  border-top: 1px solid rgba(0, 0, 0, 0.06);
  margin-top: 4px;
  padding-top: 12px;
}

.pos-identity-title {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #888;
  margin-bottom: 6px;
}

.pos-identity-value {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
}

.pos-identity-name {
  font-weight: 600;
}
.pos-identity-sub {
  font-size: 12px;
  color: #888;
  font-weight: 400;
}

/* animasi */
.pos-drop-enter-active,
.pos-drop-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}
.pos-drop-enter-from,
.pos-drop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}
</style>
