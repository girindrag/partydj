import { useMemo, useState } from 'react'
import { SONG_LISTS } from '../lib/catalog'
import { ChevronLeft, PlayIcon, SearchIcon } from '../components/Icons'

interface ListsProps {
  onPlay: (sub: string) => void
  onBack: () => void
}

export function Lists({ onPlay, onBack }: ListsProps) {
  const [q, setQ] = useState('')
  const lists = useMemo(() => {
    const term = q.trim().toLowerCase()
    return term ? SONG_LISTS.filter((l) => l.label.toLowerCase().includes(term)) : SONG_LISTS
  }, [q])
  const total = SONG_LISTS.reduce((n, l) => n + l.count, 0)

  return (
    <div className="screen">
      <div className="wrap" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <header className="lists-head">
          <button className="btn btn-ghost" onClick={onBack} style={{ padding: '10px 16px', fontSize: 16 }}>
            <ChevronLeft style={{ width: 16, height: 16 }} /> Back
          </button>
          <div className="brand-lockup">
            <span className="brand-dot" />
            PARTY DJ
          </div>
        </header>

        <div className="build-body" style={{ justifyContent: 'flex-start', paddingTop: 34 }}>
          <div className="eyebrow">The library</div>
          <h1 className="h1" style={{ marginTop: 8 }}>
            Song lists<span className="lime">.</span>
          </h1>
          <p className="sub" style={{ marginTop: 8, maxWidth: '50ch' }}>
            Every list is a party waiting to happen. Tap one and Party DJ builds a set from it, hook first.
          </p>

          <div className="artist-search" style={{ marginTop: 24, maxWidth: 460 }}>
            <SearchIcon style={{ width: 18, height: 18, color: 'var(--faint)' }} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filter by language or mood"
              aria-label="Filter lists"
            />
            <span className="pill">{lists.length}</span>
          </div>

          <div className="list-grid">
            {lists.map((list, i) => (
              <button
                key={list.sub}
                className="list-card"
                data-tv-primary={i === 0 ? '' : undefined}
                onClick={() => onPlay(list.sub)}
              >
                <div className="lc-name">{list.label}</div>
                <div className="lc-count">{list.count} songs · hook first</div>
                <span className="lc-play">
                  <PlayIcon />
                </span>
              </button>
            ))}
          </div>

          <p className="footer-note">
            {total.toLocaleString()} songs across {SONG_LISTS.length} lists. Audio plays from YouTube; Party DJ just knows
            where the good part starts.
            <br />
            Inspired by <a href="https://www.naux.party" target="_blank" rel="noreferrer">NAUX</a>, rebuilt as an
            installable PWA.
          </p>
        </div>
      </div>
    </div>
  )
}
