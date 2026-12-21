import { watch, type Ref } from 'vue'

export interface DismissableLayerOptions {
  /** Return true when the event target belongs to this layer (trigger, panel, nested panels). */
  isInside: (target: Element) => boolean
  onDismiss: () => void
}

/**
 * Calls `onDismiss` on a pointer-down or scroll that happens outside the layer.
 *
 * Listeners are attached only while `active` is true, so a menu tree with many
 * (closed) items does not register a global listener per item. Scrolling *inside*
 * the layer (e.g. a long submenu) is ignored.
 */
export function useDismissableLayer(active: Ref<boolean>, { isInside, onDismiss }: DismissableLayerOptions): void {
  watch(
    active,
    (isActive, _previous, onCleanup) => {
      if (!isActive) return

      const dismissIfOutside = (event: Event): void => {
        const target = event.target
        if (target instanceof Element && isInside(target)) return
        onDismiss()
      }

      document.addEventListener('pointerdown', dismissIfOutside)
      // Capture: scroll does not bubble, and we also want scrolls of ancestor containers.
      window.addEventListener('scroll', dismissIfOutside, { capture: true, passive: true })

      onCleanup(() => {
        document.removeEventListener('pointerdown', dismissIfOutside)
        window.removeEventListener('scroll', dismissIfOutside, { capture: true })
      })
    },
    { immediate: true }
  )
}
