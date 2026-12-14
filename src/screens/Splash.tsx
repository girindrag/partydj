import { useEffect, useState } from 'react'
import type { User } from 'firebase/auth'
import { AVAILABLE_LANGUAGES, SONGS } from '../lib/catalog'
import { fmtAgo } from '../lib/format'
import { ArrowRight, DownloadIcon, PlayIcon } from '../components/Icons'
import { InstallBar } from '../components/InstallBar'
import { FullscreenButton } from '../components/FullscreenButton'
import type { ResumeState } from '../lib/storage'

const LINES = [
  'No boring intros.',
  'Every song starts at the hook.',
  'No dead air.',
  'Plug in. Pick the vibe. Party.',
  'Your party’s DJ just walked in.',
]

interface SplashProps {
  onStart: () => void
  onLists: () => void
  onSets: () => void
  onResume: () => void
  onInstall: () => void
  onAuth?: () => void
  onAdmin?: () => void
  user?: User | null
  isAdmin?: boolean
  showWebAuth?: boolean
  installMode: 'native' | 'ios' | null
  resume: ResumeState | null
  online: boolean
  setCount: number
}

export function Splash({
  onStart,
  onLists,
  onSets,
  onResume,
  onInstall,
  onAuth,
  onAdmin,
  user,
  isAdmin,
  showWebAuth,
  installMode,
  resume,
  online,
  setCount,
}: SplashProps) {
  const [line, setLine] = useState(0)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const t = window.setTimeout(() => setVisible(true), 250)
    const id = window.setInterval(() => setLine((l) => (l + 1) % LINES.length), 3400)
    return () => {
      window.clearTimeout(t)
      window.clearInterval(id)
    }
  }, [])

  return (
    <div className="screen splash">
      <div className="wrap" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <div className="splash-top">
          <span className="eyebrow" style={{ letterSpacing: '0.24em' }}>
            PARTY DJ
          </span>
          <div className="splash-top-right">
            {showWebAuth && isAdmin && onAdmin && (
              <button className="pill pill-lime" onClick={onAdmin}>
                Admin
              </button>
            )}
            {showWebAuth && onAuth && (
              <button
                type="button"
                className={user ? 'pill splash-auth-btn is-signed-in' : 'pill splash-auth-btn'}
                onClick={onAuth}
              >
                {user ? (
                  <>
                    {user.photoURL && (
                      <img
                        src={user.photoURL}
                        alt=""
                        style={{ width: 16, height: 16, borderRadius: 999, objectFit: 'cover' }}
                      />
                    )}
                    <span>{(user.displayName || user.email || 'Signed in').split(' ')[0]}</span>
                  </>
                ) : (
                  <>
                    <span className="splash-auth-g" aria-hidden />
                    <span>Sign in</span>
                  </>
                )}
              </button>
            )}
            <span className="pill" style={{ gap: 7 }}>
              <span className="brand-dot" style={{ width: 5, height: 5 }} />
              {online ? 'Ready' : 'Offline mode'}
            </span>
            <FullscreenButton />
          </div>
        </div>

        <div className="splash-center">
          <h1 className="splash-mark" aria-label="Party DJ">
            <span className="mark-party">PARTY</span>
            <span className="mark-dj">
              DJ<span className="mark-dot">.</span>
            </span>
          </h1>
          <p className="splash-tag">The room, read.</p>
          <p className={`splash-line ${visible ? '' : 'invisible'}`} aria-live="polite">
            {LINES[line]}
          </p>
          <p className="splash-copy">
            Tell Party DJ the room. It builds the set — party songs that start at the hook and blend straight
            into the next. Hindi, Punjabi, Bollywood, English.
          </p>

          <div className="splash-actions">
            {resume && (
              <button className="btn btn-lime btn-lg btn-block" onClick={onResume}>
                <PlayIcon style={{ width: 20, height: 20 }} />
                Resume · {resume.index + 1}/{resume.ids.length}
              </button>
            )}
            <button className={`btn btn-lg btn-block ${resume ? 'btn-ghost' : 'btn-lime'}`} onClick={onStart} data-tv-primary>
              Build the set <ArrowRight style={{ width: 20, height: 20 }} />
            </button>
            {installMode && <InstallBar mode={installMode} onInstall={onInstall} />}
          </div>

          <p className="tv-hint">D-pad ready — arrows move, OK selects · F for fullscreen</p>

          <div className="splash-meta">
            <span className="chip" data-on="false">
              {SONGS.length.toLocaleString()} songs
            </span>
            <span className="chip" data-on="false">
              {AVAILABLE_LANGUAGES.length} languages
            </span>
            <span className="chip" data-on="false">
              Hooks first
            </span>
          </div>
        </div>

        <div className="splash-bottom">
          <div className="splash-links">
            <button onClick={onLists}>Song lists</button>
            <button onClick={onSets}>Saved sets{setCount ? ` (${setCount})` : ''}</button>
            {!installMode && (
              <button onClick={onInstall}>
                <DownloadIcon style={{ width: 12, height: 12, display: 'inline', verticalAlign: '-2px' }} /> Install
              </button>
            )}
          </div>
          <div className="splash-count">
            <strong>{SONGS.length.toLocaleString()}</strong>
            songs, no dead air
            {resume && <div style={{ color: 'var(--faint)', marginTop: 4 }}>last set {fmtAgo(resume.at)}</div>}
          </div>
        </div>

        <div className="marquee" aria-hidden>
          <div className="marquee-track">
            {[0, 1].map((k) => (
              <span key={k}>
                Hindi <b>·</b> Punjabi <b>·</b> Maithili <b>·</b> Bollywood <b>·</b> Tamil <b>·</b> Telugu <b>·</b> Garba{' '}
                <b>·</b> English <b>·</b> Hooks first <b>·</b> No dead air <b>·</b>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
