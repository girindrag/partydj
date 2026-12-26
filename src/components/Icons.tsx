import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

export const PlayIcon = (p: P) => (
  <svg {...base} fill="currentColor" stroke="none" viewBox="0 0 24 24" {...p}>
    <path d="M8 5.4v13.2a1 1 0 0 0 1.53.85l10.4-6.6a1 1 0 0 0 0-1.7L9.53 4.55A1 1 0 0 0 8 5.4Z" />
  </svg>
)

export const PauseIcon = (p: P) => (
  <svg {...base} fill="currentColor" stroke="none" viewBox="0 0 24 24" {...p}>
    <rect x="6.5" y="4.5" width="3.6" height="15" rx="1.2" />
    <rect x="13.9" y="4.5" width="3.6" height="15" rx="1.2" />
  </svg>
)

export const NextIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M5 5.8v12.4a.9.9 0 0 0 1.38.76l9.2-6.2a.9.9 0 0 0 0-1.52l-9.2-6.2A.9.9 0 0 0 5 5.8Z" fill="currentColor" stroke="none" />
    <path d="M19 5v14" />
  </svg>
)

export const PrevIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M19 5.8v12.4a.9.9 0 0 1-1.38.76l-9.2-6.2a.9.9 0 0 1 0-1.52l9.2-6.2A.9.9 0 0 1 19 5.8Z" fill="currentColor" stroke="none" />
    <path d="M5 5v14" />
  </svg>
)

export const CloseIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)

export const ChevronLeft = (p: P) => (
  <svg {...base} {...p}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
)

export const ChevronDown = (p: P) => (
  <svg {...base} {...p}>
    <path d="M6 9l6 6 6-6" />
  </svg>
)

export const ArrowRight = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 12h15M13 6l6 6-6 6" />
  </svg>
)

export const SaveIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M6 4.8A1.8 1.8 0 0 1 7.8 3h8.4A1.8 1.8 0 0 1 18 4.8V21l-6-4-6 4V4.8Z" />
  </svg>
)

export const QueueIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 6h11M4 12h11M4 18h7" />
    <path d="M18 15.5v-8l4 2" />
  </svg>
)

export const VolumeIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 9.5h3.2L12 5.5v13L7.2 14.5H4v-5Z" fill="currentColor" stroke="none" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" />
  </svg>
)

export const MuteIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 9.5h3.2L12 5.5v13L7.2 14.5H4v-5Z" fill="currentColor" stroke="none" />
    <path d="M16 9.5l5 5M21 9.5l-5 5" />
  </svg>
)

export const CheckIcon = (p: P) => (
  <svg {...base} strokeWidth={2.6} {...p}>
    <path d="M4.5 12.5l5 5 10-11" />
  </svg>
)

export const PlusIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const TrashIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 7h16M9.5 7V4.8A.8.8 0 0 1 10.3 4h3.4a.8.8 0 0 1 .8.8V7M6.5 7l.8 12.2a1 1 0 0 0 1 .8h7.4a1 1 0 0 0 1-.8L17.5 7" />
  </svg>
)

export const ShareIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M12 16V3M7.5 7.5 12 3l4.5 4.5" />
    <path d="M5 13v6.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V13" />
  </svg>
)

export const DownloadIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M12 3v12M7.5 10.5 12 15l4.5-4.5" />
    <path d="M5 17v3h14v-3" />
  </svg>
)

export const SearchIcon = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5 21 21" />
  </svg>
)

export const SparkIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4L12 3Z" fill="currentColor" stroke="none" />
  </svg>
)

export const WifiOffIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3 3l18 18M8.5 15.5a5 5 0 0 1 7 0M5 12a10 10 0 0 1 4-2.4M15.4 9.7A10 10 0 0 1 19 12M12 19h.01" />
  </svg>
)

export const BarsIcon = ({ level = 1, ...p }: P & { level?: number }) => (
  <svg viewBox="0 0 44 24" fill="currentColor" aria-hidden {...p}>
    {[4, 8, 12, 16, 20, 24, 28, 32, 36, 40].map((x, i) => {
      const h = 4 + Math.abs(Math.sin(i * 0.9 + level)) * 16
      return <rect key={x} x={x} y={24 - h} width="2.4" height={h} rx="1.2" opacity={0.45 + (i % 3) * 0.2} />
    })}
  </svg>
)

export const PeopleIcon = ({ n = 3, ...p }: P & { n?: number }) => (
  <svg viewBox="0 0 44 24" fill="currentColor" aria-hidden {...p}>
    {Array.from({ length: n }).map((_, i) => {
      const x = 22 - (n - 1) * 6 + i * 12
      return (
        <g key={i} opacity={0.55 + i * 0.15}>
          <circle cx={x} cy="7" r="3.4" />
          <path d={`M${x - 6} 22c0-4 2.7-7 6-7s6 3 6 7`} />
        </g>
      )
    })}
  </svg>
)

export const MaximizeIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" />
  </svg>
)

export const MinimizeIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3 8h5V3M21 8h-5V3M3 16h5v5M21 16h-5v5" />
  </svg>
)

export const HeartIcon = ({ filled = false, ...p }: P & { filled?: boolean }) => (
  <svg {...base} fill={filled ? 'currentColor' : 'none'} {...p}>
    <path d="M12 20.5s-7-4.35-9.2-8.7C1.2 8.6 3.2 5 6.8 5c2 0 3.7 1.1 5.2 2.8C13.5 6.1 15.2 5 17.2 5c3.6 0 5.6 3.6 4 6.8-2.2 4.35-9.2 8.7-9.2 8.7Z" />
  </svg>
)

export const SlidersIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
  </svg>
)

export const LockIcon = (p: P) => (
  <svg {...base} {...p}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
)

export const BanIcon = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="m5.7 5.7 12.6 12.6" />
  </svg>
)

export const ArrowUpIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </svg>
)

export const RefreshIcon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3 12a9 9 0 0 1 15.36-6.36L21 8" />
    <path d="M21 3v5h-5" />
    <path d="M21 12a9 9 0 0 1-15.36 6.36L3 16" />
    <path d="M8 16H3v5" />
  </svg>
)
