import { useEffect, useState } from 'react'

export function fullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false
  return !!document.fullscreenEnabled || 'webkitRequestFullscreen' in document.documentElement
}

export function toggleFullscreen() {
  if (typeof document === 'undefined') return
  try {
    if (!document.fullscreenElement) {
      const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }
      const req = el.requestFullscreen?.bind(el) ?? el.webkitRequestFullscreen?.bind(el)
      void req?.()
    } else {
      const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> }
      const exit = doc.exitFullscreen?.bind(doc) ?? doc.webkitExitFullscreen?.bind(doc)
      void exit?.()
    }
  } catch {
    /* denied or unsupported */
  }
}

export function useFullscreen() {
  const [isFull, setIsFull] = useState(false)
  const supported = fullscreenSupported()

  useEffect(() => {
    const update = () => setIsFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', update)
    document.addEventListener('webkitfullscreenchange', update as EventListener)
    update()
    return () => {
      document.removeEventListener('fullscreenchange', update)
      document.removeEventListener('webkitfullscreenchange', update as EventListener)
    }
  }, [])

  return { isFull, supported, toggle: toggleFullscreen }
}
