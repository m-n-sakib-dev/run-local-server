import type { Terminal } from '@xterm/xterm'

/** Finger scrolling with momentum. xterm only scrolls with a wheel or scrollbar. */
export function attachTouchScroll(host: HTMLElement, term: Terminal): () => void {
  let lastY = 0
  let lastTime = 0
  /** Pixels per millisecond, positive towards newer output. */
  let velocity = 0
  /** Distance not yet big enough to make up a whole line. */
  let remainder = 0
  let frame = 0

  const scrollBy = (pixels: number): void => {
    const rowHeight = (term.element?.clientHeight ?? 0) / term.rows || 16
    remainder += pixels
    const lines = Math.trunc(remainder / rowHeight)
    if (lines === 0) return
    remainder -= lines * rowHeight
    term.scrollLines(lines)
  }

  const onStart = (event: TouchEvent): void => {
    cancelAnimationFrame(frame)
    lastY = event.touches[0].clientY
    lastTime = event.timeStamp
    velocity = 0
    remainder = 0
  }

  const onMove = (event: TouchEvent): void => {
    event.preventDefault()
    // Keep xterm's own gesture handling from scrolling a second time.
    event.stopPropagation()
    const y = event.touches[0].clientY
    const moved = lastY - y
    const elapsed = Math.max(1, event.timeStamp - lastTime)
    velocity = 0.7 * (moved / elapsed) + 0.3 * velocity
    lastY = y
    lastTime = event.timeStamp
    scrollBy(moved)
  }

  const onEnd = (event: TouchEvent): void => {
    // Finger rested before lifting: the user stopped on purpose.
    if (event.timeStamp - lastTime > 80) return
    let previous = performance.now()
    const glide = (now: number): void => {
      const elapsed = now - previous
      previous = now
      scrollBy(velocity * elapsed)
      velocity *= Math.exp(-elapsed / 325)
      if (Math.abs(velocity) > 0.02) frame = requestAnimationFrame(glide)
    }
    frame = requestAnimationFrame(glide)
  }

  host.addEventListener('touchstart', onStart, { passive: true, capture: true })
  host.addEventListener('touchmove', onMove, { passive: false, capture: true })
  host.addEventListener('touchend', onEnd, { passive: true, capture: true })

  return () => {
    cancelAnimationFrame(frame)
    host.removeEventListener('touchstart', onStart, { capture: true })
    host.removeEventListener('touchmove', onMove, { capture: true })
    host.removeEventListener('touchend', onEnd, { capture: true })
  }
}
