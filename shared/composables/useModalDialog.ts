import { nextTick, onBeforeUnmount, watch, type Ref } from 'vue'
import { useBodyScrollLock } from './useBodyScrollLock'

const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

interface Options {
  open: Ref<boolean>
  container: Ref<HTMLElement | null>
  onEscape: () => void
}

/** Scroll lock, ESC, focus trap, dan restore fokus untuk modal. */
export function useModalDialog({ open, container, onEscape }: Options) {
  const { lock, unlock } = useBodyScrollLock()
  let lastFocused: HTMLElement | null = null

  // Event dari dialog bertingkat (offcanvas date picker, dll.) ditangani dialog itu sendiri
  const isFromInnerDialog = (target: EventTarget | null) => !!(target as HTMLElement | null)?.closest?.('[data-inner-dialog="true"]')

  function onKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || isFromInnerDialog(event.target)) return

    if (event.key === 'Escape') {
      event.preventDefault()
      onEscape()
      return
    }

    const root = container.value
    if (event.key !== 'Tab' || !root) return

    const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null)
    if (!items.length) return

    const first = items[0]!
    const last = items[items.length - 1]!
    const active = document.activeElement

    if (event.shiftKey && (active === first || active === root)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  watch(
    open,
    async (isOpen) => {
      if (isOpen) {
        lastFocused = document.activeElement as HTMLElement | null
        lock()
        document.addEventListener('keydown', onKeydown)
        await nextTick()
        if (open.value) container.value?.focus()
      } else {
        document.removeEventListener('keydown', onKeydown)
        unlock()
        lastFocused?.focus?.()
        lastFocused = null
      }
    },
    { immediate: true }
  )

  onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))
}
