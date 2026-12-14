import { useRef, useState } from 'react'
import type { TurntableTheme } from '../types'
import { fmtTime } from '../lib/format'

interface TurntableDeckProps {
  title: string
  artist: string
  videoId?: string
  theme?: TurntableTheme
  playing: boolean
  buffering: boolean
  crossfading: boolean
  playFull: boolean
  pos: number
  hookStart: number
  hookEnd: number
  totalDur: number
  onSeek: (seconds: number) => void
  onTogglePlay: () => void
}

const THEME_PALETTES: Record<
  TurntableTheme,
  { accent: string; rim0: string; rim1: string; vinyl0: string; vinyl1: string; glow: string }
> = {
  obsidian: {
    accent: '#d9ff3a',
    rim0: '#35383f',
    rim1: '#1c1e22',
    vinyl0: '#26282c',
    vinyl1: '#0a0b0c',
    glow: 'rgba(217,255,58,0.28)',
  },
  gold: {
    accent: '#f5c451',
    rim0: '#755618',
    rim1: '#2b2009',
    vinyl0: '#292218',
    vinyl1: '#0c0a07',
    glow: 'rgba(245,196,81,0.32)',
  },
  crimson: {
    accent: '#ff4d6d',
    rim0: '#4a1b26',
    rim1: '#1b0a0e',
    vinyl0: '#5a1628',
    vinyl1: '#18050b',
    glow: 'rgba(255,77,109,0.32)',
  },
  ice: {
    accent: '#38e8ff',
    rim0: '#2e4a5e',
    rim1: '#111d26',
    vinyl0: '#172531',
    vinyl1: '#080e14',
    glow: 'rgba(56,232,255,0.3)',
  },
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
}

function arcPath(cx: number, cy: number, r: number, startD: number, sweepD: number) {
  if (sweepD <= 0.4) return ''
  const s = polar(cx, cy, r, startD)
  const e = polar(cx, cy, r, startD + sweepD)
  const largeArc = sweepD > 180 ? 1 : 0
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`
}

export function TurntableDeck({
  title,
  artist,
  videoId,
  theme = 'obsidian',
  playing,
  buffering,
  crossfading,
  playFull,
  pos,
  hookStart,
  hookEnd,
  totalDur,
  onSeek,
  onTogglePlay,
}: TurntableDeckProps) {
  const palette = THEME_PALETTES[theme]
  const seekRef = useRef<HTMLDivElement | null>(null)
  const [dragging, setDragging] = useState(false)

  const rangeStart = playFull ? 0 : hookStart
  const rangeEnd = playFull ? totalDur : Math.max(hookStart + 1, hookEnd)
  const span = Math.max(1, rangeEnd - rangeStart)
  const progress = clamp((pos - rangeStart) / span, 0, 1)

  // Parked (-14deg) when paused before hook; sweeps +2deg (outer groove) -> +34deg (inner groove)
  const activeOnVinyl = playing || buffering || pos > rangeStart + 0.5
  const armAngle = activeOnVinyl ? 2 + progress * 32 : -14

  const arcRadius = 116
  const arcStartDeg = 135
  const arcSweepDeg = 220
  const activeSweep = arcSweepDeg * progress
  const knobAngle = playing ? 42 : -42
  const thumbUrl = videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : ''

  const seekFromPointer = (clientX: number) => {
    const el = seekRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const pct = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1)
    const target = Math.round(rangeStart + pct * span)
    onSeek(clamp(target, rangeStart, Math.max(rangeStart, rangeEnd - 1)))
  }

  return (
    <div
      className={`tt-deck ${playing ? 'is-playing' : ''} ${buffering ? 'is-buffering' : ''} ${crossfading ? 'is-crossfading' : ''}`}
    >
      <div className="tt-stage-box">
        <svg
          viewBox="0 0 460 300"
          className="tt-svg"
          role="img"
          aria-label={`Animated vinyl turntable playing ${title} by ${artist}`}
        >
          <defs>
            <linearGradient id="ttPlinthTop" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#27292e" />
              <stop offset="48%" stopColor="#16171a" />
              <stop offset="100%" stopColor="#0a0b0d" />
            </linearGradient>
            <linearGradient id="ttPlinthFront" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#131417" />
              <stop offset="42%" stopColor="#1e2025" />
              <stop offset="100%" stopColor="#090a0c" />
            </linearGradient>
            <radialGradient id="ttPlatterRim" cx="42%" cy="35%" r="65%">
              <stop offset="0%" stopColor={palette.rim0} />
              <stop offset="65%" stopColor={palette.rim1} />
              <stop offset="100%" stopColor="#0c0d0f" />
            </radialGradient>
            <radialGradient id="ttVinylMat" cx="45%" cy="38%" r="62%">
              <stop offset="0%" stopColor={palette.vinyl0} />
              <stop offset="55%" stopColor={palette.vinyl1} />
              <stop offset="100%" stopColor="#08090b" />
            </radialGradient>
            <linearGradient id="ttBrass" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff2b8" />
              <stop offset="45%" stopColor="#d9b24c" />
              <stop offset="100%" stopColor="#7a5b14" />
            </linearGradient>
            <linearGradient id="ttSheen" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="rgba(255,255,255,0.16)" />
              <stop offset="45%" stopColor="rgba(255,255,255,0.0)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.09)" />
            </linearGradient>
            <filter id="ttShadow" x="-15%" y="-15%" width="130%" height="140%">
              <feDropShadow dx="0" dy="14" stdDeviation="11" floodColor="#000000" floodOpacity="0.72" />
            </filter>
            <clipPath id="ttLabelClip">
              <circle cx="185" cy="144" r="34" />
            </clipPath>
          </defs>

          {/* Isolation Feet (tucked flush under plinth) */}
          <g className="tt-feet">
            <ellipse cx="76" cy="226" rx="26" ry="9" fill="#060608" />
            <path d="M50 206 h52 v18 a26 9 0 0 1 -52 0 z" fill="#17181c" stroke="#2c2f36" strokeWidth="1" />
            <ellipse cx="154" cy="268" rx="28" ry="10" fill="#040406" />
            <path d="M126 248 h56 v18 a28 9.5 0 0 1 -56 0 z" fill="#1d1f24" stroke="#343840" strokeWidth="1" />
            <ellipse cx="386" cy="204" rx="26" ry="9" fill="#050507" />
            <path d="M360 184 h52 v18 a26 9 0 0 1 -52 0 z" fill="#18191e" stroke="#2d3038" strokeWidth="1" />
          </g>

          {/* Perspective Matte-Black Plinth */}
          <g filter="url(#ttShadow)">
            <path
              d="M 28 130 L 28 172 Q 28 188 44 198 L 138 254 Q 158 265 182 258 L 418 186 Q 432 180 432 164 L 432 128 Z"
              fill="url(#ttPlinthFront)"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="1.2"
            />
            <path
              d="M 38 120 L 236 58 Q 254 52 274 60 L 420 112 Q 438 120 422 132 L 182 210 Q 158 218 136 206 L 38 148 Q 22 136 38 120 Z"
              fill="url(#ttPlinthTop)"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="1.2"
            />
          </g>

          {/* Drive Motor Pulley + Belt */}
          <g transform="translate(88, 110)">
            <ellipse cx="0" cy="4" rx="22" ry="14" fill="#0d0e10" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
            <ellipse cx="0" cy="0" rx="14" ry="8.5" fill="#1d1f24" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
            <circle cx="0" cy="-2" r="3.5" fill="url(#ttBrass)" />
          </g>
          <path d="M 75 114 L 106 164" stroke="rgba(16,17,20,0.92)" strokeWidth="4.5" strokeLinecap="round" />

          {/* Platter + Tilted Spinning Vinyl Disc */}
          <g transform="translate(185, 144) scale(1, 0.72) translate(-185, -144)">
            <ellipse cx="185" cy="156" rx="116" ry="116" fill="#0d0e11" stroke="rgba(255,255,255,0.09)" strokeWidth="1.5" />
            <circle cx="185" cy="144" r="115" fill="url(#ttPlatterRim)" stroke="rgba(255,255,255,0.15)" strokeWidth="1.5" />

            <g className="tt-vinyl-spin">
              <circle cx="185" cy="144" r="107" fill="url(#ttVinylMat)" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
              {[98, 90, 82, 74, 66, 58, 50, 43].map((r, idx) => (
                <circle
                  key={r}
                  cx="185"
                  cy="144"
                  r={r}
                  fill="none"
                  stroke={idx % 2 === 0 ? 'rgba(255,255,255,0.085)' : 'rgba(255,255,255,0.04)'}
                  strokeWidth="0.95"
                  strokeDasharray={idx % 3 === 0 ? '42 18 90 12' : undefined}
                />
              ))}
              <circle cx="185" cy="144" r="106" fill="url(#ttSheen)" />

              {/* Center Artwork Label */}
              <circle cx="185" cy="144" r="35" fill="#131417" stroke={palette.glow} strokeWidth="1.5" />
              {thumbUrl ? (
                <image
                  href={thumbUrl}
                  x="150"
                  y="109"
                  width="70"
                  height="70"
                  preserveAspectRatio="xMidYMid slice"
                  clipPath="url(#ttLabelClip)"
                  opacity="0.9"
                />
              ) : null}
              <circle cx="185" cy="144" r="34" fill="rgba(10,11,13,0.32)" />
              <circle cx="185" cy="144" r="14" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
            </g>

            {/* Groove Progress Ring (Replaces linear start/end bar) */}
            <path
              d={arcPath(185, 144, arcRadius, arcStartDeg, arcSweepDeg)}
              fill="none"
              stroke="rgba(244,241,232,0.16)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            {activeSweep > 0.5 && (
              <path
                d={arcPath(185, 144, arcRadius, arcStartDeg, activeSweep)}
                fill="none"
                stroke={palette.accent}
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            )}

            {/* Gold/Brass Center Spindle */}
            <circle cx="185" cy="144" r="8.5" fill="url(#ttBrass)" stroke="rgba(0,0,0,0.55)" strokeWidth="1" />
            <ellipse cx="185" cy="140.5" rx="3" ry="6" fill="url(#ttBrass)" />
            <circle cx="184" cy="138.5" r="1.5" fill="#fff8d6" />
          </g>

          {/* Tonearm Rest Post */}
          <g transform="translate(314, 178)">
            <ellipse cx="0" cy="4" rx="8" ry="5" fill="#0b0c0e" />
            <rect x="-3" y="-6" width="6" height="9" rx="2" fill="#23262c" stroke="rgba(255,255,255,0.2)" strokeWidth="0.9" />
          </g>

          {/* Bottom-Left Rotary Play/Pause Knob */}
          <g
            className="tt-knob"
            transform="translate(154, 192)"
            onClick={onTogglePlay}
            role="button"
            tabIndex={0}
            aria-label={playing ? 'Pause turntable' : 'Start turntable'}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onTogglePlay()
              }
            }}
          >
            <ellipse cx="0" cy="11" rx="22" ry="13" fill="#08090b" />
            <path d="M -21 0 L -21 10 A 21 12 0 0 0 21 10 L 21 0 Z" fill="#17191d" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
            <ellipse cx="0" cy="0" rx="21" ry="12" fill="#25282e" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
            <g transform={`rotate(${knobAngle}) scale(1, 0.58)`}>
              <circle cx="0" cy="-12" r="2.8" fill={playing ? palette.accent : '#f4f1e8'} />
            </g>
          </g>

          {/* Minimalist Party DJ Deck Badge */}
          <g transform="translate(388, 122)" opacity="0.82">
            <circle cx="0" cy="0" r="10.5" fill="none" stroke={palette.glow} strokeWidth="1.3" />
            <circle cx="0" cy="0" r="4" fill="none" stroke="rgba(244,241,232,0.75)" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="1.6" fill={palette.accent} />
          </g>

          {/* Top-Right Tonearm Gimbal */}
          <g transform="translate(332, 80)">
            <ellipse cx="0" cy="5" rx="30" ry="18" fill="#0c0d10" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
            <ellipse cx="0" cy="0" rx="24" ry="14" fill="#1b1d22" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
            <g transform="rotate(-38)">
              <rect x="-12" y="-34" width="24" height="19" rx="5" fill="#26282e" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
              <rect x="-8" y="-17" width="16" height="8" rx="2" fill="#131417" />
            </g>
            <rect x="-12" y="-12" width="24" height="18" rx="4" fill="#22252b" stroke="rgba(255,255,255,0.24)" strokeWidth="1" />
          </g>

          {/* Animated Sweeping Tonearm (tracks song progress from outer groove -> inner groove) */}
          <g
            className="tt-tonearm"
            style={{
              transform: `rotate(${armAngle}deg)`,
              transformOrigin: '332px 80px',
            }}
          >
            <path
              d="M 334 86 C 344 114, 336 140, 314 162 L 296 178"
              fill="none"
              stroke="rgba(0,0,0,0.55)"
              strokeWidth="8.5"
              strokeLinecap="round"
            />
            <path
              d="M 332 80 C 342 108, 334 134, 312 156 L 294 172"
              fill="none"
              stroke="#2b2e35"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              d="M 332 80 C 342 108, 334 134, 312 156 L 294 172"
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            {/* Angled Headshell & Cartridge */}
            <g transform="translate(293, 173) rotate(42)">
              <rect x="-6.5" y="-4" width="13" height="23" rx="2.5" fill="#181a1f" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
              <path d="M 6.5 3 L 15 0" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" strokeLinecap="round" />
              {playing && <circle cx="0" cy="20" r="6" fill={palette.glow} className="tt-needle-pulse" />}
              <circle cx="0" cy="20" r="2.6" fill={playing ? palette.accent : '#9c9a92'} />
            </g>
          </g>
        </svg>

        {/* Platter Groove Seek Surface + Top-layer Knob Button */}
        <div
          ref={seekRef}
          className={`tt-seek-surface ${dragging ? 'is-dragging' : ''}`}
          role="slider"
          tabIndex={0}
          aria-label="Seek within track on turntable"
          aria-valuemin={Math.floor(rangeStart)}
          aria-valuemax={Math.floor(rangeEnd)}
          aria-valuenow={Math.floor(pos)}
          onPointerDown={(e) => {
            setDragging(true)
            ;(e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId)
            seekFromPointer(e.clientX)
          }}
          onPointerMove={(e) => {
            if (!dragging) return
            seekFromPointer(e.clientX)
          }}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault()
              onSeek(clamp(pos + 5, rangeStart, rangeEnd - 1))
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault()
              onSeek(clamp(pos - 5, rangeStart, rangeEnd - 1))
            }
          }}
        />
        <button
          type="button"
          className="tt-knob-hit"
          onClick={onTogglePlay}
          aria-label={playing ? 'Pause turntable' : 'Start turntable'}
        />
      </div>

      <div className="tt-meta-bar">
        <span className="nx-hook-range" style={{ color: palette.accent }}>
          {playFull ? `FULL · ${fmtTime(0)}–${fmtTime(totalDur)}` : `HOOK · ${fmtTime(hookStart)}–${fmtTime(hookEnd)}`}
        </span>
        <span className="tt-hint">
          {crossfading ? 'BLENDING NEXT…' : 'DRAG VINYL TO SEEK'}
        </span>
      </div>
    </div>
  )
}
