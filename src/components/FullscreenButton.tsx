import { MaximizeIcon, MinimizeIcon } from './Icons'
import { useFullscreen } from '../hooks/useFullscreen'

export function FullscreenButton({ className = 'icon-btn' }: { className?: string }) {
  const { supported, isFull, toggle } = useFullscreen()
  if (!supported) return null
  return (
    <button
      className={className}
      onClick={toggle}
      aria-label={isFull ? 'Exit fullscreen' : 'Fullscreen'}
      title={isFull ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}
    >
      {isFull ? <MinimizeIcon /> : <MaximizeIcon />}
    </button>
  )
}
