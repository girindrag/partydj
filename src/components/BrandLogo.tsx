import { useId } from 'react'

export interface BrandLogoProps {
  size?: 'sm' | 'md' | 'hero'
  subtitle?: string
  className?: string
}

const SIZE_DIMENSIONS: Record<NonNullable<BrandLogoProps['size']>, { width: number; height: number }> = {
  sm: { width: 132, height: 32 },
  md: { width: 180, height: 44 },
  hero: { width: 444, height: 108 },
}

export function BrandLogo({ size = 'md', subtitle, className }: BrandLogoProps) {
  const rawId = useId()
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '')
  const dims = SIZE_DIMENSIONS[size]
  const classes = ['brand-logo', `brand-logo-${size}`, `brand-logo--${size}`, size, className]
    .filter(Boolean)
    .join(' ')

  return (
    <span className={classes} data-size={size}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 444 108"
        width={dims.width}
        height={dims.height}
        role="img"
        aria-label="Party DJ"
        className="brand-logo-svg"
      >
        <defs>
          <radialGradient id={`${uid}-vinyl`} cx="45%" cy="42%" r="60%">
            <stop offset="0%" stopColor="#14281f" />
            <stop offset="55%" stopColor="#0f1f18" />
            <stop offset="100%" stopColor="#07110d" />
          </radialGradient>
          <linearGradient id={`${uid}-ring`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="55%" stopColor="#1ed760" />
            <stop offset="100%" stopColor="#16a34a" />
          </linearGradient>
          <linearGradient id={`${uid}-dj`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#1ed760" />
          </linearGradient>
        </defs>

        {/* Vinyl Turntable Emblem */}
        <g>
          <circle cx="54" cy="54" r="46" fill="#07110d" stroke={`url(#${uid}-ring)`} strokeWidth="2.8" />
          <circle cx="54" cy="54" r="43" fill={`url(#${uid}-vinyl)`} />

          {/* Vinyl micro-grooves */}
          <circle cx="54" cy="54" r="37.5" fill="none" stroke="#1b392b" strokeWidth="0.95" />
          <circle cx="54" cy="54" r="32.5" fill="none" stroke="#08140f" strokeWidth="1" />
          <circle cx="54" cy="54" r="27.5" fill="none" stroke="#1b392b" strokeWidth="0.95" />
          <circle cx="54" cy="54" r="22.5" fill="none" stroke="#08140f" strokeWidth="1" />

          {/* Specular emerald groove highlights */}
          <path
            d="M 23.2 39.6 A 34 34 0 0 1 45.2 21.2"
            fill="none"
            stroke="#34d399"
            strokeWidth="2"
            strokeLinecap="round"
            strokeOpacity="0.55"
          />
          <path
            d="M 29.8 40.0 A 28 28 0 0 1 44.4 27.7"
            fill="none"
            stroke="#1ed760"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeOpacity="0.45"
          />
          <path
            d="M 84.8 68.4 A 34 34 0 0 1 62.8 86.8"
            fill="none"
            stroke="#34d399"
            strokeWidth="2"
            strokeLinecap="round"
            strokeOpacity="0.45"
          />

          {/* Center label & spindle */}
          <circle cx="54" cy="54" r="16.5" fill="#0f1f18" stroke="#1ed760" strokeWidth="2.4" />
          <circle cx="54" cy="54" r="11" fill="none" stroke="#34d399" strokeWidth="1" strokeOpacity="0.55" />
          <circle cx="54" cy="54" r="4.3" fill="#ecfdf5" />
          <circle cx="54" cy="54" r="1.5" fill="#07110d" />

          {/* Tonearm */}
          <circle cx="95" cy="20" r="7.2" fill="#0f1f18" stroke="#1ed760" strokeWidth="2" />
          <circle cx="95" cy="20" r="2.7" fill="#34d399" />
          <path
            d="M 93.2 26.8 L 83.5 58.5 L 74.8 69.2"
            fill="none"
            stroke="#1ed760"
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M 93.2 26.8 L 83.5 58.5 L 74.8 69.2"
            fill="none"
            stroke="#34d399"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect
            x="70.8"
            y="64.2"
            width="7.2"
            height="10.4"
            rx="2"
            fill="#ecfdf5"
            transform="rotate(38 74.8 69.2)"
          />
          <circle cx="72.4" cy="71.6" r="1.7" fill="#1ed760" />
        </g>

        {/* Stylized PARTY DJ. Wordmark */}
        <g>
          {/* PARTY */}
          <path
            fill="#ecfdf5"
            fillRule="evenodd"
            d="M118 26 H143 C152.5 26 158 31.8 158 41.5 C158 51.2 152.5 57 143 57 H130 V82 H118 V26 Z M130 36.2 V46.8 H141 C144.8 46.8 146.5 44.8 146.5 41.5 C146.5 38.2 144.8 36.2 141 36.2 H130 Z"
          />
          <path
            fill="#ecfdf5"
            fillRule="evenodd"
            d="M173.5 26 H186.5 L201 82 H188.5 L186 70.5 H174 L171.5 82 H159 L173.5 26 Z M176.2 60.2 H183.8 L180 41.2 L176.2 60.2 Z"
          />
          <path
            fill="#ecfdf5"
            fillRule="evenodd"
            d="M207 26 H232 C241.5 26 247 31.5 247 40.8 C247 47.8 243.5 52.8 237.5 54.8 L248.5 82 H235.5 L226 57 H219 V82 H207 V26 Z M219 36.2 V46.8 H230 C233.8 46.8 235.5 44.8 235.5 41.5 C235.5 38.2 233.8 36.2 230 36.2 H219 Z"
          />
          <path fill="#ecfdf5" d="M251 26 H287 V37 H275 V82 H263 V37 H251 V26 Z" />
          <path fill="#ecfdf5" d="M289 26 H302 L310 47.5 L318 26 H331 L316 59.5 V82 H304 V59.5 L289 26 Z" />

          {/* DJ. */}
          <path
            fill={`url(#${uid}-dj)`}
            fillRule="evenodd"
            d="M344 26 H367 C378.5 26 385 33.5 385 54 C385 74.5 378.5 82 367 82 H344 V26 Z M356 36.8 V71.2 H365.5 C370.8 71.2 373 66.8 373 54 C373 41.2 370.8 36.8 365.5 36.8 H356 Z"
          />
          <path
            fill={`url(#${uid}-dj)`}
            d="M409 26 H421 V63.5 C421 76.2 414.5 83 402.5 83 C392.8 83 388.5 78.2 388 67.5 H399.5 C399.8 71.2 401 72.5 403.8 72.5 C407.2 72.5 409 70 409 64 V26 Z"
          />
          <rect x="426" y="70" width="11" height="12" rx="3" fill="#34d399" />
        </g>
      </svg>

      {subtitle ? <span className="brand-logo-subtitle">{subtitle}</span> : null}
    </span>
  )
}

export default BrandLogo
