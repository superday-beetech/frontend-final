import { computed, ref, toValue, watch, type CSSProperties, type MaybeRefOrGetter, type Ref } from 'vue'

/**
 * - `bottom-start`: below the trigger, left edges aligned (root menu level).
 * - `side-start`:   beside the anchor, flipping to the other side when it does not fit (submenus).
 */
export type FloatingPlacement = 'bottom-start' | 'side-start'

export interface FloatingPanelOptions {
  open: Ref<boolean>
  trigger: Ref<HTMLElement | null>
  panel: Ref<HTMLElement | null>
  placement: MaybeRefOrGetter<FloatingPlacement>
  /** Element a `side-start` panel is positioned against. Falls back to the trigger. */
  getAnchor?: (trigger: HTMLElement) => HTMLElement | null
  /** Distance between anchor and panel, in px. */
  gap?: number
  /** Minimum distance kept from every viewport edge, in px. */
  viewportPadding?: number
  minWidth?: number
  /** Vertical nudge so a submenu's first row lines up with its trigger. */
  alignOffset?: number
  /** Panel height assumed before it has been measured, as a fraction of the viewport. */
  fallbackHeightRatio?: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, Math.max(min, max)))
}

/**
 * Positions a `position: fixed` panel next to its trigger and keeps it inside the viewport.
 *
 * The panel is reported as hidden until its first measurement, which avoids a one-frame
 * flash at (0, 0). The resize listener only exists while the panel is open.
 */
export function useFloatingPanel(options: FloatingPanelOptions) {
  const {
    open,
    trigger,
    panel,
    placement,
    getAnchor,
    gap = 8,
    viewportPadding = 8,
    minWidth = 240,
    alignOffset = 6,
    fallbackHeightRatio = 0.7,
  } = options

  const coords = ref({ top: 0, left: 0 })
  const positioned = ref(false)
  /** True when a `side-start` panel had to open towards the left. */
  const flipped = ref(false)

  function update(): void {
    const triggerEl = trigger.value
    const panelEl = panel.value
    if (!triggerEl || !panelEl) return

    const vw = window.innerWidth
    const vh = window.innerHeight
    const maxLeft = (width: number) => vw - width - viewportPadding
    const width = Math.min(Math.max(panelEl.offsetWidth, minWidth), vw - viewportPadding * 2)
    const height = Math.min(panelEl.offsetHeight || vh * fallbackHeightRatio, vh - viewportPadding * 2)

    let left: number
    let top: number

    if (toValue(placement) === 'bottom-start') {
      const rect = triggerEl.getBoundingClientRect()
      left = rect.left
      top = rect.bottom + gap
      flipped.value = false
    } else {
      const triggerRect = triggerEl.getBoundingClientRect()
      const anchorRect = (getAnchor?.(triggerEl) ?? triggerEl).getBoundingClientRect()
      const rightCandidate = anchorRect.right + gap
      const leftCandidate = anchorRect.left - width - gap
      const fitsRight = rightCandidate + width <= vw - viewportPadding
      const fitsLeft = leftCandidate >= viewportPadding

      // Prefer the right; flip only if it fits on the left; otherwise use the roomier side.
      flipped.value = fitsRight ? false : fitsLeft ? true : anchorRect.left > vw - anchorRect.right

      left = flipped.value ? leftCandidate : rightCandidate
      top = triggerRect.top - alignOffset
    }

    coords.value = {
      left: clamp(left, viewportPadding, maxLeft(width)),
      top: clamp(top, viewportPadding, vh - height - viewportPadding),
    }
    positioned.value = true
  }

  watch(
    open,
    (isOpen, _previous, onCleanup) => {
      if (!isOpen) {
        positioned.value = false
        return
      }
      update()
      window.addEventListener('resize', update)
      onCleanup(() => window.removeEventListener('resize', update))
    },
    // After the DOM patch, so the teleported panel exists and can be measured.
    { flush: 'post' }
  )

  const style = computed<CSSProperties>(() => ({
    top: `${coords.value.top}px`,
    left: `${coords.value.left}px`,
    visibility: positioned.value ? 'visible' : 'hidden',
  }))

  return { style, flipped, update }
}
