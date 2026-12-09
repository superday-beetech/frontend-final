import { onBeforeUnmount } from 'vue'

// Counter modul-level: aman jika modal dan offcanvas aktif bersamaan
let lockCount = 0
let previousOverflow = ''

export function useBodyScrollLock() {
  let locked = false

  function lock() {
    if (locked) return
    if (lockCount === 0) {
      previousOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    lockCount++
    locked = true
  }

  function unlock() {
    if (!locked) return
    locked = false
    lockCount = Math.max(0, lockCount - 1)
    if (lockCount === 0) document.body.style.overflow = previousOverflow
  }

  onBeforeUnmount(unlock)

  return { lock, unlock }
}
