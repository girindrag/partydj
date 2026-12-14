import type { Answers, SetItem } from '../types'
import { fmtLength } from '../lib/format'
import { setDuration } from '../lib/catalog'
import { ArrowRight, SaveIcon } from '../components/Icons'

interface EndedProps {
  queue: SetItem[]
  answers: Answers
  onAgain: () => void
  onNew: () => void
  onSave: () => void
  onHome: () => void
}

export function Ended({ queue, answers, onAgain, onNew, onSave, onHome }: EndedProps) {
  const total = setDuration(queue)
  const langs = new Set(queue.map((q) => q.song.language)).size

  return (
    <div className="screen ended">
      <div className="wrap" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div className="eyebrow">Set complete</div>
        <h1 className="ended-mark">
          THAT&apos;S
          <br />
          THE SET.
        </h1>
        <p className="sub" style={{ marginTop: 16, maxWidth: '36ch' }}>
          The room is still standing. {answers.artists.length ? `The ${answers.artists[0]} cuts landed.` : 'No dead air.'}
        </p>

        <div className="ended-stats">
          <div className="ended-stat">
            <strong>{queue.length}</strong>
            <span>Songs</span>
          </div>
          <div className="ended-stat">
            <strong>{fmtLength(total)}</strong>
            <span>Played</span>
          </div>
          <div className="ended-stat">
            <strong>{langs}</strong>
            <span>Languages</span>
          </div>
        </div>

        <div className="ended-actions">
          <button className="btn btn-lime btn-lg btn-block" onClick={onAgain} data-tv-primary>
            Run it again <ArrowRight style={{ width: 18, height: 18 }} />
          </button>
          <button className="btn btn-block" onClick={onNew}>
            Build a new set
          </button>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-ghost btn-block" onClick={onSave}>
              <SaveIcon style={{ width: 16, height: 16 }} /> Save
            </button>
            <button className="btn btn-ghost btn-block" onClick={onHome}>
              Home
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
