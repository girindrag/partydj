import { useState } from 'react'
import { isFirebaseConfigured, signInWithGoogle } from '../lib/firebase'
import { Sheet } from './Sheet'

interface LoginSheetProps {
  afterFirstSet: boolean
  onContinueGuest: () => void
  onSignedIn: () => void
  onClose: () => void
}

const PRO_PERKS = [
  { icon: '☁️', title: 'Cloud Sync & Favorites Vault', desc: 'Save liked songs & sync sets across phone, tablet & desktop' },
  { icon: '🎛️', title: 'Pro DJ Crossfade & Hook Cut', desc: 'Customize 2s–12s blends and 35s / 55s / 90s hook lengths' },
  { icon: '🎚️', title: 'Live Booth Queue + Search & Ban', desc: 'Search 2,171+ songs, reorder Play Next & mute tracks forever' },
  { icon: '💿', title: 'Custom Vinyl Turntable Editions', desc: 'Unlock 24K Gold, Crimson Vinyl & Cyber Ice decks' },
  { icon: '🔥', title: '100-Song Mega-Sets & Replay', desc: 'Build 60–100 song all-night parties & replay past sets' },
]

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" style={{ width: 22, height: 22, flexShrink: 0 }} aria-hidden>
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.25 0-6-2.19-6.98-5.14H1.02v3.14C3.04 21.15 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.02 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.02C.37 7.55 0 9.02 0 10.7s.37 3.15 1.02 4.45l4-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.79 0 3.4.62 4.67 1.83l3.5-3.5C18.07 1.19 15.3 0 12 0 7.21 0 3.04 2.85 1.02 6.85l4 3.14C6 6.94 8.75 4.75 12 4.75Z"
      />
    </svg>
  )
}

export function LoginSheet({ afterFirstSet, onContinueGuest, onSignedIn, onClose }: LoginSheetProps) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const handleGoogle = async () => {
    if (busy) return
    setErr(null)
    setBusy(true)
    // Guard against browser popup hang leaving the button permanently disabled
    const safetyReset = window.setTimeout(() => setBusy(false), 10000)
    try {
      const user = await signInWithGoogle()
      if (user) onSignedIn()
    } catch (e: unknown) {
      const code = (e as { code?: string })?.code ?? ''
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErr(null)
      } else {
        const msg = (e as { message?: string })?.message ?? 'Could not sign in right now.'
        setErr(msg)
      }
    } finally {
      window.clearTimeout(safetyReset)
      setBusy(false)
    }
  }

  return (
    <Sheet title="" onClose={onClose}>
      <div className="auth-gate">
        <h2 className="auth-headline">
          KEEP THE
          <br />
          PARTY GOING.
        </h2>
        <p className="auth-sub">
          {afterFirstSet
            ? 'Your first set was on us. Sign in with Google to unlock 5 Pro DJ features — or continue as guest for standard play.'
            : 'Sign in once with Google to unlock all 5 exclusive Pro DJ features free:'}
        </p>

        {err && <div className="auth-err">{err}</div>}

        {!isFirebaseConfigured && (
          <div className="auth-err">
            Google Sign-In is waiting for Firebase config keys (see <code>ADMIN_GUIDE.md</code>). You can continue as
            guest below.
          </div>
        )}

        <div className="auth-actions" style={{ marginBottom: 16 }}>
          <button type="button" className="auth-google-btn" onClick={handleGoogle} disabled={busy}>
            <span className="auth-g-badge" aria-hidden>
              <GoogleMark />
            </span>
            <span>{busy ? 'OPENING GOOGLE…' : 'CONTINUE WITH GOOGLE'}</span>
          </button>

          <button className="btn btn-ghost btn-block" onClick={onContinueGuest}>
            Continue as guest
          </button>
        </div>

        <div className="auth-perks" aria-label="Google sign-in exclusive features">
          {PRO_PERKS.map((p) => (
            <div className="auth-perk-row" key={p.title}>
              <span className="auth-perk-ico" aria-hidden>{p.icon}</span>
              <div className="auth-perk-copy">
                <div className="auth-perk-title">{p.title}</div>
                <div className="auth-perk-desc">{p.desc}</div>
              </div>
            </div>
          ))}
        </div>

        <p className="auth-footnote">
          One tap. Party DJ only gets your name, email and photo. Sign-in is optional — you can continue as guest anytime.
        </p>
      </div>
    </Sheet>
  )
}
