import { useEffect, useState } from 'react'
import type { Answers, SetItem } from '../types'
import { languageLabel, setTitle } from '../lib/catalog'
import { fmtTime } from '../lib/format'
import { usePlayer } from '../hooks/usePlayer'
import { Sheet } from '../components/Sheet'
import { TurntableDeck } from '../components/TurntableDeck'
import {
  CloseIcon,
  MuteIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  QueueIcon,
  SaveIcon,
  VolumeIcon,
} from '../components/Icons'

interface PlayerProps {
  queue: SetItem[]
  answers: Answers
  autoStart: boolean
  startAt?: number
  onFinish: () => void
  onExit: () => void
  onSave: () => void
  onVibe: () => void
  onSets: () => void
  onProgress?: (index: number) => void
}

export function Player({
  queue,
  answers,
  autoStart,
  startAt = 0,
  onFinish,
  onExit,
  onSave,
  onVibe,
  onSets,
  onProgress,
}: PlayerProps) {
  const player = usePlayer(queue, { autoStart, startAt, onFinish })
  const { snap, current, volume, playFull } = player
  const [queueOpen, setQueueOpen] = useState(false)
  const [exitOpen, setExitOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const item = current ?? queue[0]
  const nextItem = queue[snap.index + 1] ?? null
  const start = item?.start ?? 0
  const hookEnd = item?.end ?? 0
  const totalDur = Math.max(1, item?.song.duration || hookEnd || 200)
  const pos = snap.position

  const activeDeckLabel = snap.index % 2 === 0 ? 'DECK A' : 'DECK B'
  const cueDeckLabel = snap.index % 2 === 0 ? 'DECK B' : 'DECK A'

  useEffect(() => {
    onProgress?.(snap.index)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap.index])

  useEffect(() => {
    if (!snap.error) return
    setError(snap.error)
    const t = window.setTimeout(() => setError(null), 5200)
    return () => window.clearTimeout(t)
  }, [snap.error])

  useEffect(() => {
    if (queueOpen || exitOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault()
        player.toggle()
      } else if (e.key === 'ArrowRight' && e.shiftKey) {
        player.next()
      } else if (e.key === 'ArrowLeft' && e.shiftKey) {
        player.prev()
      } else if (e.key === 'Escape' && !document.querySelector('.sheet')) {
        e.preventDefault()
        setExitOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [player.toggle, player.next, player.prev, queueOpen, exitOpen])

  if (!item) return null

  const statusMsg = error
    ? error
    : snap.crossfading
      ? `CROSSFADING INTO ${nextItem ? nextItem.song.title.toUpperCase() : 'NEXT TRACK'}…`
      : playFull
        ? `PLAYING FULL TRACK · HOOK AT ${fmtTime(start)}–${fmtTime(hookEnd)}`
        : `STARTING AT THE HOOK (${fmtTime(start)}–${fmtTime(hookEnd)}) · 6S CROSSFADE INTO NEXT`

  return (
    <div className="screen player nx-player">
      <div className="nx-glow" aria-hidden />

      <div className="nx-shell">
        {/* Top Bar */}
        <header className="nx-top">
          <div className="nx-brand">
            <span className="nx-brand-name">PARTY DJ</span>
            <span className="nx-set-pill">
              SET {String(snap.index + 1).padStart(2, '0')} / {String(queue.length).padStart(2, '0')}
            </span>
          </div>

          <button className="nx-vibe-pill" onClick={onVibe}>
            <span className="nx-vibe-text">{setTitle(answers)}</span>
            <span className="nx-vibe-cta">CHANGE</span>
          </button>

          <div className="nx-top-right">
            <div className="nx-time-pill" aria-label="Track time">
              <span className="mono">
                {fmtTime(pos)} / {fmtTime(totalDur)}
              </span>
            </div>

            <button className="nx-circle-btn" onClick={onSave} aria-label="Save set">
              <SaveIcon />
            </button>

            <button className="nx-circle-btn" onClick={() => setExitOpen(true)} aria-label="End set">
              <CloseIcon />
            </button>
          </div>
        </header>

        {/* Main Turntable Stage */}
        <section className="nx-stage nx-stage-tt">
          <div className="nx-deck-live">
            <div className="nx-deck-head">
              <span className="nx-deck-name">{activeDeckLabel}</span>
              <span className="nx-deck-status" data-live={snap.playing}>
                <i className="nx-live-dot" />
                {snap.playing ? 'LIVE' : snap.buffering ? 'LOADING' : 'PAUSED'}
              </span>
              <span className="nx-lang-tag">{languageLabel(item.song.language)}</span>
            </div>

            <h1 className="nx-title">{item.song.title}</h1>
            <p className="nx-artist">{item.song.artist}</p>

            {nextItem && (
              <button
                className={`nx-deck-cue ${snap.crossfading ? 'is-crossfading' : ''}`}
                onClick={() => setQueueOpen(true)}
                aria-label={`Up next: ${nextItem.song.title}`}
              >
                <div className="nx-deck-head">
                  <span className="nx-deck-name">{cueDeckLabel}</span>
                  <span className="nx-cue-status">
                    ○ {snap.crossfading ? 'CROSSFADING' : 'CUEING'}
                  </span>
                </div>
                <div className="nx-cue-title">{nextItem.song.title}</div>
                <div className="nx-cue-artist">{nextItem.song.artist}</div>
              </button>
            )}
          </div>

          <div className="nx-turntable-col">
            <TurntableDeck
              title={item.song.title}
              artist={item.song.artist}
              videoId={item.song.yt[0]}
              playing={snap.playing}
              buffering={snap.buffering}
              crossfading={snap.crossfading}
              playFull={playFull}
              pos={pos}
              hookStart={start}
              hookEnd={hookEnd}
              totalDur={totalDur}
              onSeek={(sec) => player.seek(sec)}
              onTogglePlay={snap.needsTap ? player.resume : player.toggle}
            />
          </div>
        </section>

        {/* Middle Ticker & Quick Controls Strip */}
        <div className="nx-strip">
          <div className="nx-strip-left">
            <span className="nx-agent-tag">DJ</span>
            <span className="nx-ticker-text">{statusMsg}</span>
          </div>

          <div className="nx-strip-actions">
            <button className="nx-pill-btn" onClick={player.prev} aria-label="Previous track">
              <PrevIcon />
              <span>PREV</span>
            </button>

            <div className="nx-vol-pill">
              {volume === 0 ? <MuteIcon /> : <VolumeIcon />}
              <input
                type="range"
                min={0}
                max={100}
                value={volume}
                onChange={(e) => player.setVolume(Number(e.target.value))}
                aria-label="Volume"
              />
            </div>

            <button className="nx-pill-btn" onClick={() => setQueueOpen(true)}>
              <QueueIcon />
              <span>QUEUE</span>
            </button>

            <button className="nx-pill-btn is-lime" onClick={onSets}>
              <span>SETS</span>
            </button>
          </div>
        </div>

        {/* Bottom Action Buttons: SKIP · PLAY/PAUSE · PLAY FULL */}
        <div className="nx-actions">
          <button className="nx-cta-skip" onClick={player.next}>
            SKIP
          </button>
          <button
            className="nx-cta-play"
            data-tv-primary
            data-playing={snap.playing}
            onClick={snap.needsTap ? player.resume : player.toggle}
            aria-label={snap.playing ? 'Pause' : 'Play'}
          >
            {snap.buffering && !snap.playing ? (
              <svg viewBox="0 0 24 24" className="spin-icon" aria-hidden>
                <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
                <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            ) : snap.playing ? (
              <PauseIcon />
            ) : (
              <PlayIcon />
            )}
          </button>
          <button
            className="nx-cta-full"
            data-on={playFull}
            onClick={player.togglePlayFull}
            aria-pressed={playFull}
          >
            {playFull ? 'FULL SONG · ON' : 'PLAY FULL'}
          </button>
        </div>
      </div>

      <div ref={player.hostRef} className="yt-host" aria-hidden />

      {snap.needsTap && (
        <div className="needs-tap">
          <div style={{ textAlign: 'center' }}>
            <p className="eyebrow" style={{ marginBottom: 10 }}>
              The browser muted the set
            </p>
            <h3 className="h2" style={{ marginBottom: 18 }}>
              Press OK to keep playing
            </h3>
            <button className="btn btn-lime btn-lg" onClick={player.resume}>
              <PlayIcon style={{ width: 18, height: 18 }} /> Continue
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="error-toast">
          <span>{error}</span>
          <button onClick={player.retry} style={{ color: 'var(--lime)', marginLeft: 10, fontWeight: 600 }}>
            Try again
          </button>
        </div>
      )}

      {queueOpen && (
        <Sheet
          title="The set"
          subtitle={`${queue.length} songs · ${setTitle(answers)}`}
          onClose={() => setQueueOpen(false)}
        >
          <div className="sheet-list">
            {queue.map((q, i) => (
              <button
                key={q.song.id + i}
                className="queue-row"
                data-current={i === snap.index}
                data-tv-primary={i === snap.index ? '' : undefined}
                onClick={() => {
                  player.jumpTo(i)
                  setQueueOpen(false)
                }}
              >
                <img src={q.song.yt[0] ? `https://i.ytimg.com/vi/${q.song.yt[0]}/hqdefault.jpg` : ''} alt="" loading="lazy" />
                <div className="qr-main">
                  <div className="qr-title">{q.song.title}</div>
                  <div className="qr-artist">{q.song.artist}</div>
                </div>
                <span className={`qr-num ${i === snap.index ? 'current' : ''}`}>
                  {i === snap.index ? '▶' : String(i + 1).padStart(2, '0')}
                </span>
              </button>
            ))}
          </div>
        </Sheet>
      )}

      {exitOpen && (
        <Sheet
          title="End the set?"
          subtitle="The room will notice. You can save this set before you go."
          onClose={() => setExitOpen(false)}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
            <button className="btn btn-lime btn-lg btn-block" data-tv-primary onClick={() => setExitOpen(false)}>
              Keep playing
            </button>
            <button
              className="btn btn-block"
              onClick={() => {
                setExitOpen(false)
                onSave()
              }}
            >
              Save the set
            </button>
            <button
              className="btn btn-ghost btn-block"
              style={{ color: 'var(--danger)', borderColor: 'rgba(255,107,94,.35)' }}
              onClick={() => {
                setExitOpen(false)
                onExit()
              }}
            >
              End the set
            </button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
