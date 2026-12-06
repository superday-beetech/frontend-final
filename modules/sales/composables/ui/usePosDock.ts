import { onBeforeUnmount, onMounted, reactive, readonly } from 'vue'

/* ================================================================== */
/* Types                                                               */
/* ================================================================== */

export type DockEdge = 'left' | 'right' | 'top' | 'bottom'

export type DockCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

export type DockPosition = DockEdge | DockCorner

export type DockMode = 'edge' | 'corner' | 'floating'

export interface DockState {
  visible: boolean
  open: boolean
  position: DockPosition
  edge: DockEdge
  offset: number
  snap: boolean
  mode: DockMode
  /** Posisi bebas saat mode floating (persen 0–100). */
  floatX: number
  floatY: number
}

export interface UsePosDockOptions {
  storageKey?: string
  snapThreshold?: number
  minOffset?: number
  maxOffset?: number
  /** Default offset saat pindah edge. */
  defaultOffset?: number
  /** Aktifkan sinkronisasi antar-tab via storage event. */
  syncTabs?: boolean
}

interface SavedDockState {
  version?: number
  visible?: boolean
  position?: DockPosition
  edge?: DockEdge
  offset?: number
  snap?: boolean
  mode?: DockMode
  floatX?: number
  floatY?: number
}

/* ================================================================== */
/* Constants & guards                                                  */
/* ================================================================== */

const STORAGE_VERSION = 3

const DOCK_EDGES: readonly DockEdge[] = ['left', 'right', 'top', 'bottom'] as const

const DOCK_CORNERS: readonly DockCorner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const

const DOCK_MODES: readonly DockMode[] = ['edge', 'corner', 'floating'] as const

const FALLBACK_KEY = 'pos.dock.v3'
const LEGACY_KEY = 'pos.dock.v2'

const isEdge = (v: unknown): v is DockEdge => typeof v === 'string' && (DOCK_EDGES as readonly string[]).includes(v)

const isCorner = (v: unknown): v is DockCorner => typeof v === 'string' && (DOCK_CORNERS as readonly string[]).includes(v)

const isPosition = (v: unknown): v is DockPosition =>
  typeof v === 'string' && ((DOCK_EDGES as readonly string[]).includes(v) || (DOCK_CORNERS as readonly string[]).includes(v))

const isMode = (v: unknown): v is DockMode => typeof v === 'string' && (DOCK_MODES as readonly string[]).includes(v)

const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/* ================================================================== */
/* Helpers                                                             */
/* ================================================================== */

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function splitCorner(corner: DockCorner): [DockEdge, DockEdge] {
  const [v, h] = corner.split('-') as [DockEdge, DockEdge]
  return [v, h]
}

/** Tepi utama (untuk arah panel & styling). */
function primaryEdge(position: DockPosition): DockEdge {
  if (isEdge(position)) return position
  const [, horizontal] = splitCorner(position)
  return horizontal
}

/** Pojok dari tepi + ujung. */
export function cornerFromEdge(edge: DockEdge, end: 'start' | 'end'): DockCorner {
  switch (edge) {
    case 'left':
      return end === 'start' ? 'top-left' : 'bottom-left'
    case 'right':
      return end === 'start' ? 'top-right' : 'bottom-right'
    case 'top':
      return end === 'start' ? 'top-left' : 'top-right'
    case 'bottom':
      return end === 'start' ? 'bottom-left' : 'bottom-right'
  }
}

function isVerticalEdge(edge: DockEdge): boolean {
  return edge === 'left' || edge === 'right'
}

/** Cek apakah posisi cocok dengan edge saat ini. */
function edgeMatchesPosition(edge: DockEdge, position: DockPosition): boolean {
  if (position === edge) return true
  if (isCorner(position)) {
    const [v, h] = splitCorner(position)
    return v === edge || h === edge
  }
  return false
}

/* ================================================================== */
/* Storage layer (SSR-safe + multi-tab)                                */
/* ================================================================== */

interface StorageAdapter {
  read(key: string): string | null
  write(key: string, value: string): void
  remove(key: string): void
  onExternalChange(cb: (key: string) => void): () => void
}

function createStorageAdapter(): StorageAdapter {
  const hasWindow = typeof window !== 'undefined'
  const hasStorage = (() => {
    if (!hasWindow) return false
    try {
      const k = '__dock_probe__'
      window.localStorage.setItem(k, '1')
      window.localStorage.removeItem(k)
      return true
    } catch {
      return false
    }
  })()

  const memory = new Map<string, string>()
  const listeners = new Set<(key: string) => void>()

  return {
    read(key) {
      if (hasStorage) {
        try {
          return window.localStorage.getItem(key)
        } catch {
          /* fallthrough */
        }
      }
      return memory.get(key) ?? null
    },
    write(key, value) {
      memory.set(key, value)
      if (hasStorage) {
        try {
          window.localStorage.setItem(key, value)
        } catch {
          /* quota / private mode — abaikan */
        }
      }
    },
    remove(key) {
      memory.delete(key)
      if (hasStorage) {
        try {
          window.localStorage.removeItem(key)
        } catch {
          /* ignore */
        }
      }
    },
    onExternalChange(cb) {
      if (!hasWindow) return () => {}
      const handler = (e: StorageEvent) => {
        if (e.key) cb(e.key)
      }
      window.addEventListener('storage', handler)
      listeners.add(cb)
      return () => {
        window.removeEventListener('storage', handler)
        listeners.delete(cb)
      }
    },
  }
}

function parseSaved(raw: string | null): SavedDockState {
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }
    return parsed as SavedDockState
  } catch {
    return {}
  }
}

/* ================================================================== */
/* Composable                                                          */
/* ================================================================== */

export function usePosDock(options: UsePosDockOptions = {}) {
  const { storageKey = FALLBACK_KEY, snapThreshold = 8, minOffset = 8, maxOffset = 92, defaultOffset = 50, syncTabs = true } = options

  const storage = createStorageAdapter()

  /* ---------- Load & sanitize ---------- */
  const rawSaved = storage.read(storageKey) ?? storage.read(LEGACY_KEY) ?? null
  const saved = parseSaved(rawSaved)

  const initialPosition: DockPosition = isPosition(saved.position)
    ? saved.position
    : isCorner(saved.edge as unknown as DockCorner)
      ? (saved.edge as unknown as DockCorner)
      : isEdge(saved.edge)
        ? saved.edge
        : 'left'

  const initialEdge: DockEdge = isEdge(saved.edge) ? saved.edge : primaryEdge(initialPosition)

  const initialMode: DockMode = isMode(saved.mode) ? saved.mode : isCorner(initialPosition) ? 'corner' : 'edge'

  const state = reactive<DockState>({
    visible: saved.visible !== false,
    open: false,
    position: initialPosition,
    edge: initialEdge,
    offset: isFiniteNumber(saved.offset) ? clamp(saved.offset, minOffset, maxOffset) : defaultOffset,
    snap: saved.snap === true,
    mode: initialMode,
    floatX: isFiniteNumber(saved.floatX) ? clamp(saved.floatX, 0, 100) : 50,
    floatY: isFiniteNumber(saved.floatY) ? clamp(saved.floatY, 0, 100) : 50,
  })

  let disposed = false
  let saveScheduled = false
  let unsubStorage: (() => void) | null = null

  /* ---------- Persistence ---------- */
  function persist(): void {
    if (disposed) return
    saveScheduled = false
    const payload: SavedDockState = {
      version: STORAGE_VERSION,
      visible: state.visible,
      position: state.position,
      edge: state.edge,
      offset: state.offset,
      snap: state.snap,
      mode: state.mode,
      floatX: state.floatX,
      floatY: state.floatY,
    }
    try {
      storage.write(storageKey, JSON.stringify(payload))
    } catch {
      /* never break POS */
    }
  }

  /** Debounce tulis (drag bisa memicu ratusan update). */
  function scheduleSave(): void {
    if (saveScheduled || disposed) return
    saveScheduled = true
    if (typeof queueMicrotask === 'function') {
      queueMicrotask(persist)
    } else {
      Promise.resolve().then(persist)
    }
  }

  /* ---------- Reload dari storage (multi-tab) ---------- */
  function reloadFromStorage(): void {
    const next = parseSaved(storage.read(storageKey))
    if (next.version !== STORAGE_VERSION) return

    if (typeof next.visible === 'boolean') state.visible = next.visible
    if (isPosition(next.position)) state.position = next.position
    if (isEdge(next.edge)) state.edge = next.edge
    if (isFiniteNumber(next.offset)) state.offset = clamp(next.offset, minOffset, maxOffset)
    if (typeof next.snap === 'boolean') state.snap = next.snap
    if (isMode(next.mode)) state.mode = next.mode
    if (isFiniteNumber(next.floatX)) state.floatX = clamp(next.floatX, 0, 100)
    if (isFiniteNumber(next.floatY)) state.floatY = clamp(next.floatY, 0, 100)
  }

  /* ---------- Lifecycle ---------- */
  onMounted(() => {
    if (!syncTabs) return
    unsubStorage = storage.onExternalChange((key) => {
      if (key === storageKey) reloadFromStorage()
    })
  })

  onBeforeUnmount(() => {
    disposed = true
    unsubStorage?.()
    unsubStorage = null
  })

  /* ---------- Actions ---------- */
  function toggleDock(): void {
    state.open = !state.open
  }

  function closeDock(): void {
    state.open = false
  }

  function openDock(): void {
    state.open = true
  }

  function toggleDockVisibility(): void {
    state.visible = !state.visible
    scheduleSave()
  }

  function setVisible(visible: boolean): void {
    state.visible = visible
    scheduleSave()
  }

  function moveDock(edge: DockEdge, offset = defaultOffset): void {
    if (!isEdge(edge)) return
    state.position = edge
    state.edge = edge
    state.offset = clamp(offset, minOffset, maxOffset)
    state.snap = false
    state.mode = 'edge'
    scheduleSave()
  }

  function moveDockCorner(corner: DockCorner, snapToEdge = true): void {
    if (!isCorner(corner)) return
    state.position = corner
    state.edge = primaryEdge(corner)
    state.offset = clamp(defaultOffset, minOffset, maxOffset)
    state.snap = snapToEdge
    state.mode = 'corner'
    scheduleSave()
  }

  function moveDockTo(position: DockPosition, offset = defaultOffset, snap = true): void {
    if (!isPosition(position)) return
    state.position = position
    state.edge = primaryEdge(position)
    state.offset = clamp(offset, minOffset, maxOffset)
    state.snap = snap
    state.mode = isCorner(position) ? 'corner' : 'edge'
    scheduleSave()
  }

  function moveFloating(x: number, y: number): void {
    state.mode = 'floating'
    state.floatX = clamp(x, 0, 100)
    state.floatY = clamp(y, 0, 100)
    scheduleSave()
  }

  /**
   * Geser sepanjang tepi aktif. Snap ke ujung bila mendekati batas.
   * `edge` opsional untuk override (mis. saat drag melewati sudut).
   */
  function slideDock(rawOffset: number, snap: boolean = state.snap, edgeOverride?: DockEdge): void {
    const edge = edgeOverride && isEdge(edgeOverride) ? edgeOverride : state.edge
    let next = clamp(rawOffset, minOffset, maxOffset)

    let snappedCorner: DockCorner | null = null
    if (snap) {
      if (next <= snapThreshold) {
        next = 0
        snappedCorner = cornerFromEdge(edge, 'start')
      } else if (next >= 100 - snapThreshold) {
        next = 100
        snappedCorner = cornerFromEdge(edge, 'end')
      }
    }

    state.edge = edge
    state.offset = next

    if (snappedCorner) {
      state.position = snappedCorner
      state.mode = 'corner'
      state.snap = true
    } else {
      state.position = edge
      state.mode = 'edge'
    }

    scheduleSave()
  }

  /** Geser saat mode floating (drag bebas). */
  function slideFloating(rawX: number, rawY: number): void {
    state.mode = 'floating'
    state.floatX = clamp(rawX, 0, 100)
    state.floatY = clamp(rawY, 0, 100)
    scheduleSave()
  }

  /** Kembalikan ke default. */
  function resetDock(): void {
    state.visible = true
    state.open = false
    state.position = 'left'
    state.edge = 'left'
    state.offset = defaultOffset
    state.snap = false
    state.mode = 'edge'
    state.floatX = 50
    state.floatY = 50
    scheduleSave()
  }

  return {
    dock: readonly(state) as Readonly<DockState>,
    /** Akses mentah untuk handler drag (hindari reaktivitas berlebih). */
    rawState: state,
    toggleDock,
    openDock,
    closeDock,
    toggleDockVisibility,
    setVisible,
    moveDock,
    moveDockCorner,
    moveDockTo,
    moveFloating,
    slideDock,
    slideFloating,
    resetDock,
    /* helpers */
    isEdge,
    isCorner,
    isPosition,
    primaryEdge,
    cornerFromEdge,
    isVerticalEdge,
    edgeMatchesPosition,
  }
}
