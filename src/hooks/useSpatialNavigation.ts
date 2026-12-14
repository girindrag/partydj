import { useEffect } from 'react'

const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

type Direction = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'

function isVisible(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect()
  if (r.width < 2 || r.height < 2) return false
  const s = getComputedStyle(el)
  if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false
  if (el.closest('[aria-hidden="true"]') || el.closest('.yt-host')) return false
  return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth
}

/** Arrow keys move focus between controls — the Android TV / remote model. */
export function useSpatialNavigation() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
      const dir = e.key as Direction
      const active = document.activeElement as HTMLElement | null

      // Let text fields keep Left/Right cursor movement and sliders keep Left/Right adjustment,
      // while allowing Up/Down to escape back to surrounding TV controls.
      if (active) {
        if (active.isContentEditable) return
        if (active.tagName === 'TEXTAREA' || active.tagName === 'SELECT') return
        if (active.tagName === 'INPUT') {
          if (dir === 'ArrowLeft' || dir === 'ArrowRight') return
        }
      }

      const dialog = document.querySelector<HTMLElement>('.sheet')
      const scope: ParentNode = dialog ?? document
      const items = [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(isVisible)
      if (!items.length) return

      const tv = document.documentElement.classList.contains('tv')
      if (!active || !items.includes(active)) {
        // From the page background: TV remotes need an entry point, desktop
        // keyboards should keep normal scrolling.
        if (!tv && (!active || active === document.body)) return
        const primary = tv ? scope.querySelector<HTMLElement>('[data-tv-primary]') : null
        e.preventDefault()
        const target = primary && isVisible(primary) ? primary : items[0]
        target.focus()
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        return
      }

      const rect = active.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      let best: HTMLElement | null = null
      let bestScore = Number.POSITIVE_INFINITY

      for (const el of items) {
        if (el === active) continue
        const r = el.getBoundingClientRect()
        const x = r.left + r.width / 2
        const y = r.top + r.height / 2
        const dx = x - cx
        const dy = y - cy
        let primary = 0
        let cross = 0
        if (dir === 'ArrowRight') {
          if (dx <= 4) continue
          primary = dx
          cross = Math.abs(dy)
        } else if (dir === 'ArrowLeft') {
          if (dx >= -4) continue
          primary = -dx
          cross = Math.abs(dy)
        } else if (dir === 'ArrowDown') {
          if (dy <= 4) continue
          primary = dy
          cross = Math.abs(dx)
        } else {
          if (dy >= -4) continue
          primary = -dy
          cross = Math.abs(dx)
        }
        // Prefer the element most directly in that direction.
        const score = primary + cross * 2.1
        if (score < bestScore) {
          bestScore = score
          best = el
        }
      }

      if (best) {
        e.preventDefault()
        best.focus({ preventScroll: true })
        best.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
