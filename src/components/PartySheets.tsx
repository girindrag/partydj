import { useState } from 'react'
import type { Answers, CrowdId, SavedSet, VibeId } from '../types'
import { AVAILABLE_LANGUAGES, CROWDS, VIBES, shortLanguageLabel } from '../lib/catalog'
import { fmtAgo } from '../lib/format'
import { Sheet } from './Sheet'
import { CheckIcon, DownloadIcon, PlayIcon, SaveIcon, TrashIcon } from './Icons'
import { InstallBar } from './InstallBar'

/* ------------------------------------------------------------------ */

export function VibeSheet({
  answers,
  onApply,
  onClose,
}: {
  answers: Answers
  onApply: (a: Answers) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState<Answers>(answers)
  const changed = JSON.stringify(draft) !== JSON.stringify(answers)

  const toggleLang = (id: string) => {
    setDraft((d) => {
      const has = d.languages.includes(id)
      if (has && d.languages.length === 1) return d
      const languages = has ? d.languages.filter((x) => x !== id) : [...d.languages, id]
      return { ...d, languages, subs: d.subs.filter((s) => languages.includes(s.split(':')[0])) }
    })
  }

  return (
    <Sheet
      title="Change the vibe"
      subtitle="Party DJ re-picks the whole set for the new room. The rebuild starts from the top."
      onClose={onClose}
      footer={
        <button
          className="btn btn-lime btn-lg btn-block"
          disabled={!changed}
          onClick={() => onApply(draft)}
        >
          Rebuild the set
        </button>
      }
    >
      <div className="sheet-section">
        <span className="eyebrow">Where in the night</span>
        <div className="vibe-list">
          {VIBES.map((v, i) => (
            <button
              key={v.id}
              className="vibe-row"
              data-on={draft.time === v.id}
              data-tv-primary={i === 0 ? '' : undefined}
              onClick={() => setDraft((d) => ({ ...d, time: v.id as VibeId }))}
            >
              <span className="vibe-text">
                <b>{v.label}</b>
                <span>{v.hint}</span>
              </span>
              <span className="opt-check">
                <CheckIcon style={{ width: 12, height: 12 }} />
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="sheet-section">
        <span className="eyebrow">How many people</span>
        <div className="chip-grid">
          {CROWDS.map((c) => (
            <button
              key={c.id}
              className="chip"
              data-on={draft.crowd === c.id}
              onClick={() => setDraft((d) => ({ ...d, crowd: c.id as CrowdId }))}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="sheet-section">
        <span className="eyebrow">Languages</span>
        <div className="chip-grid">
          {AVAILABLE_LANGUAGES.map((l) => (
            <button
              key={l.id}
              className="chip"
              data-on={draft.languages.includes(l.id)}
              onClick={() => toggleLang(l.id)}
            >
              {shortLanguageLabel(l.id)}
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  )
}

/* ------------------------------------------------------------------ */

export function SetsSheet({
  sets,
  answers,
  canSave,
  onSave,
  onLoad,
  onDelete,
  onClose,
}: {
  sets: SavedSet[]
  answers: Answers | null
  canSave: boolean
  onSave: () => void
  onLoad: (s: SavedSet) => void
  onDelete: (id: string) => void
  onClose: () => void
}) {
  return (
    <Sheet
      title="Your sets"
      subtitle={sets.length ? 'Saved for the next room. Tap one to run it again.' : 'Nothing saved yet. Build a set and keep it.'}
      onClose={onClose}
      footer={
        canSave && answers ? (
          <button className="btn btn-lime btn-block" data-tv-primary onClick={onSave}>
            <SaveIcon style={{ width: 16, height: 16 }} /> Save this set
          </button>
        ) : undefined
      }
    >
      {sets.length === 0 && (
        <p className="empty" style={{ padding: '28px 0' }}>
          Saved sets live here, even offline. Build your first one from the home screen.
        </p>
      )}
      <div className="sheet-list">
        {sets.map((s) => (
          <div key={s.id} className="saved-row">
            <button className="icon-btn" onClick={() => onLoad(s)} aria-label={`Play ${s.name}`}>
              <PlayIcon style={{ width: 18, height: 18, color: 'var(--lime)' }} />
            </button>
            <button className="sr-main" onClick={() => onLoad(s)} style={{ textAlign: 'left' }}>
              <div className="saved-name">{s.name}</div>
              <div className="saved-meta">
                {s.songs.length} songs · {fmtAgo(s.createdAt)} · {s.answers.languages.map(shortLanguageLabel).join(' + ')}
              </div>
            </button>
            <button className="icon-btn" onClick={() => onDelete(s.id)} aria-label="Delete set">
              <TrashIcon style={{ width: 17, height: 17 }} />
            </button>
          </div>
        ))}
      </div>
    </Sheet>
  )
}

/* ------------------------------------------------------------------ */

export function InstallSheet({ onInstall, onClose }: { onInstall: () => void; onClose: () => void }) {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  const ios = /iPad|iPhone|iPod/.test(ua)
  const standalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone)

  return (
    <Sheet
      title="Keep Party DJ on the home screen"
      subtitle="Install it once. It opens full-screen, remembers your sets, and works offline for the library."
      onClose={onClose}
    >
      <div className="sheet-section">
        <InstallBar mode={ios ? 'ios' : 'native'} onInstall={onInstall} />
      </div>
      <div className="sheet-section">
        <span className="eyebrow">On iPhone / iPad</span>
        <p className="sub" style={{ margin: 0, fontSize: 14 }}>
          Open this page in Safari, tap the Share button, then <b>Add to Home Screen</b>. Launch it from the new icon.
        </p>
      </div>
      <div className="sheet-section">
        <span className="eyebrow">On Android / desktop</span>
        <p className="sub" style={{ margin: 0, fontSize: 14 }}>
          Open the browser menu and choose <b>Install app</b> (Chrome) or <b>Add to Home Screen</b>. Party DJ opens in its
          own window.
        </p>
      </div>
      <p className="footer-note" style={{ paddingTop: 8 }}>
        <DownloadIcon style={{ width: 14, height: 14, display: 'inline', verticalAlign: '-2px' }} /> Playback still
        needs the internet, since songs stream from YouTube. The app, your sets, and the library stay offline.
      </p>
      {standalone && (
        <p className="footer-note" style={{ color: 'var(--lime)' }}>
          You are already running Party DJ as an installed app.
        </p>
      )}
    </Sheet>
  )
}
