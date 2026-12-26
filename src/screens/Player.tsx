import { useEffect, useMemo, useState } from 'react'
import type {
  Answers,
  CrossfadeSeconds,
  HookDurationChoice,
  SetItem,
  Song,
  TurntableTheme,
} from '../types'
import { languageLabel, searchCatalog, setTitle, toSetItem } from '../lib/catalog'
import { fmtTime } from '../lib/format'
import { usePlayer } from '../hooks/usePlayer'
import { Sheet } from '../components/Sheet'
import { BrandLogo } from '../components/BrandLogo'
import { TurntableDeck } from '../components/TurntableDeck'
import {
  ArrowUpIcon,
  BanIcon,
  CloseIcon,
  HeartIcon,
  LockIcon,
  MuteIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  QueueIcon,
  RefreshIcon,
  SaveIcon,
  SlidersIcon,
  VolumeIcon,
} from '../components/Icons'

interface PlayerProps {
  queue: SetItem[]
  answers: Answers
  autoStart: boolean
  startAt?: number
  isMember?: boolean
  showMemberPerks?: boolean
  favorites?: string[]
  banned?: string[]
  theme?: TurntableTheme
  crossfadeSec?: CrossfadeSeconds
  hookLengthSec?: HookDurationChoice
  onToggleFavorite?: (song: Song) => void
  onBanSong?: (song: Song) => void
  onUpdateQueue?: (nextQueue: SetItem[], currentIndex: number) => void
  onChangeBoothPrefs?: (patch: {
    theme?: TurntableTheme
    crossfadeSec?: CrossfadeSeconds
    hookLengthSec?: HookDurationChoice
  }) => void
  onRequireLogin?: () => void
  onFinish: () => void
  onExit: () => void
  onSave: () => void
  onVibe: () => void
  onSets: () => void
  onRefreshSet?: () => void
  onProgress?: (index: number) => void
}

const THEME_OPTIONS: { id: TurntableTheme; label: string; swatch: string }[] = [
  { id: 'obsidian', label: 'Spotify Emerald', swatch: '#1ed760' },
  { id: 'gold', label: '24K Gold', swatch: '#f5c451' },
  { id: 'crimson', label: 'Crimson Vinyl', swatch: '#ff4d6d' },
  { id: 'ice', label: 'Cyber Ice', swatch: '#38e8ff' },
]

export function Player({
  queue,
  answers,
  autoStart,
  startAt = 0,
  isMember = false,
  showMemberPerks = false,
  favorites = [],
  banned = [],
  theme = 'obsidian',
  crossfadeSec = 6,
  hookLengthSec = 55,
  onToggleFavorite,
  onBanSong,
  onUpdateQueue,
  onChangeBoothPrefs,
  onRequireLogin,
  onFinish,
  onExit,
  onSave,
  onVibe,
  onSets,
  onRefreshSet,
  onProgress,
}: PlayerProps) {
  const player = usePlayer(queue, { autoStart, startAt, crossfadeSec, hookLengthSec, onFinish })
  const { snap, current, volume, playFull } = player
  const [queueOpen, setQueueOpen] = useState(false)
  const [boothOpen, setBoothOpen] = useState(false)
  const [exitOpen, setExitOpen] = useState(false)
  const [queueQuery, setQueueQuery] = useState('')
  const [error, setError] = useState<string | null>(null)

  const item = current ?? queue[0]
  const nextItem = queue[snap.index + 1] ?? null
  const start = snap.cutStart || item?.start || 0
  const totalDur = Math.max(1, snap.duration || item?.song.duration || item?.end || 200)
  const hookEnd = !playFull && snap.cutEnd > 0
    ? snap.cutEnd
    : item
      ? hookLengthSec !== 55
        ? Math.min(totalDur, start + hookLengthSec)
        : Math.min(totalDur, item.end)
      : 0
  const pos = snap.position

  const favSet = useMemo(() => new Set(favorites), [favorites])
  const bannedSet = useMemo(() => new Set(banned), [banned])
  const searchResults = useMemo(
    () => (queueQuery.trim() ? searchCatalog(queueQuery, bannedSet, 15) : []),
    [queueQuery, bannedSet],
  )
  const isCurrentFav = Boolean(item && favSet.has(item.song.id))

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
    if (queueOpen || exitOpen || boothOpen) return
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
  }, [player.toggle, player.next, player.prev, queueOpen, exitOpen, boothOpen])

  if (!item) return null

  const applyLiveQueue = (nextQ: SetItem[], nextIdx: number) => {
    player.updateQueuePreservingCurrent(nextQ, nextIdx)
    onUpdateQueue?.(nextQ, nextIdx)
  }

  const injectPlayNext = (song: Song) => {
    if (!isMember) {
      onRequireLogin?.()
      return
    }
    const existingIdx = queue.findIndex((q, idx) => idx > snap.index && q.song.id === song.id)
    const nextQ = queue.slice()
    if (existingIdx !== -1) {
      const [moved] = nextQ.splice(existingIdx, 1)
      nextQ.splice(snap.index + 1, 0, moved)
    } else {
      nextQ.splice(snap.index + 1, 0, toSetItem(song))
    }
    applyLiveQueue(nextQ, snap.index)
    setQueueQuery('')
  }

  const promoteNext = (idx: number) => {
    if (!isMember) {
      onRequireLogin?.()
      return
    }
    if (idx <= snap.index + 1) return
    const nextQ = queue.slice()
    const [picked] = nextQ.splice(idx, 1)
    nextQ.splice(snap.index + 1, 0, picked)
    applyLiveQueue(nextQ, snap.index)
  }

  const banTrack = (song: Song, idx: number) => {
    if (!isMember) {
      onRequireLogin?.()
      return
    }
    onBanSong?.(song)
    if (idx === snap.index) {
      const nextQ = queue.filter((_, i) => i !== idx)
      if (nextQ.length) {
        const nextIdx = Math.min(idx, nextQ.length - 1)
        player.replaceQueue(nextQ, nextIdx)
        onUpdateQueue?.(nextQ, nextIdx)
      }
      return
    }
    const nextQ = queue.filter((_, i) => i !== idx)
    const adjIndex = idx < snap.index ? Math.max(0, snap.index - 1) : snap.index
    applyLiveQueue(nextQ, adjIndex)
  }

  const statusMsg = error
    ? error
    : snap.crossfading
      ? `CROSSFADING INTO ${nextItem ? nextItem.song.title.toUpperCase() : 'NEXT TRACK'}…`
      : playFull
        ? `PLAYING FULL TRACK · HOOK AT ${fmtTime(start)}–${fmtTime(hookEnd)}`
        : `STARTING AT THE HOOK (${fmtTime(start)}–${fmtTime(hookEnd)}) · ${crossfadeSec}S CROSSFADE`

  return (
    <div className="screen player nx-player">
      <div className="nx-glow" aria-hidden />

      <div className="nx-shell">
        {/* Top Bar */}
        <header className="nx-top">
          <div className="nx-brand">
            <BrandLogo size="sm" />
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

            {showMemberPerks && (
              <button
                className={`nx-circle-btn ${isCurrentFav ? 'is-liked' : ''}`}
                onClick={() => {
                  if (!isMember) onRequireLogin?.()
                  else onToggleFavorite?.(item.song)
                }}
                aria-label={isCurrentFav ? 'Remove from favorites' : 'Like song'}
                title={isMember ? 'Save to liked songs' : 'Sign in with Google to save favorites'}
              >
                <HeartIcon filled={isCurrentFav} />
              </button>
            )}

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
              theme={theme}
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

          <div
            className="nx-strip-actions"
            style={{ flexWrap: 'wrap', flexShrink: 1, minWidth: 0, maxWidth: '100%' }}
          >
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

            {showMemberPerks && (
              <button className="nx-pill-btn" onClick={() => setBoothOpen(true)}>
                <SlidersIcon />
                <span>PRO BOOTH</span>
                {!isMember && <LockIcon style={{ width: 12, height: 12 }} />}
              </button>
            )}

            <button className="nx-pill-btn" onClick={() => setQueueOpen(true)}>
              <QueueIcon />
              <span>QUEUE</span>
            </button>

            {onRefreshSet && (
              <button
                className="nx-pill-btn is-lime"
                onClick={onRefreshSet}
                aria-label="Refresh with new songs"
                title="Refresh with new songs"
              >
                <RefreshIcon />
                <span>REFRESH</span>
              </button>
            )}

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
          {showMemberPerks && (
            <div className="pro-queue-search">
              <input
                type="search"
                value={queueQuery}
                onChange={(e) => setQueueQuery(e.target.value)}
                placeholder={
                  isMember
                    ? 'Search 2,171 songs to Play Next…'
                    : 'Search songs (Sign in with Google to queue live)…'
                }
              />
              {searchResults.length > 0 && (
                <div className="pro-search-hits">
                  {searchResults.map((s) => (
                    <div key={s.id} className="queue-row">
                      <img src={s.yt[0] ? `https://i.ytimg.com/vi/${s.yt[0]}/hqdefault.jpg` : ''} alt="" loading="lazy" />
                      <div className="qr-main">
                        <div className="qr-title">{s.title}</div>
                        <div className="qr-artist">
                          {s.artist} · {languageLabel(s.language)}
                        </div>
                      </div>
                      <button className="pro-mini-action" onClick={() => injectPlayNext(s)}>
                        {isMember ? '+ Next' : '🔒 Next'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="sheet-list">
            {queue.map((q, i) => {
              const liked = favSet.has(q.song.id)
              return (
                <div key={q.song.id + i} className="queue-row-wrap" data-current={i === snap.index}>
                  <button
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
                  {showMemberPerks && (
                    <div className="qr-pro-tools">
                      <button
                        className={`icon-btn ${liked ? 'is-liked' : ''}`}
                        onClick={() => (!isMember ? onRequireLogin?.() : onToggleFavorite?.(q.song))}
                        aria-label="Favorite song"
                        title="Like song"
                      >
                        <HeartIcon filled={liked} style={{ width: 15, height: 15 }} />
                      </button>
                      {i > snap.index + 1 && (
                        <button
                          className="icon-btn"
                          onClick={() => promoteNext(i)}
                          aria-label="Play next"
                          title={isMember ? 'Play next' : 'Sign in to reorder queue'}
                        >
                          <ArrowUpIcon style={{ width: 15, height: 15 }} />
                        </button>
                      )}
                      <button
                        className="icon-btn"
                        onClick={() => banTrack(q.song, i)}
                        aria-label="Never play again"
                        title={isMember ? 'Ban song from future sets' : 'Sign in to ban songs'}
                      >
                        <BanIcon style={{ width: 15, height: 15 }} />
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </Sheet>
      )}

      {showMemberPerks && boothOpen && (
        <Sheet
          title="Pro DJ Booth"
          subtitle={
            isMember
              ? 'Customize live crossfade, hook cut length, and turntable deck style.'
              : 'Preview Pro Booth options — sign in with Google to activate them.'
          }
          onClose={() => setBoothOpen(false)}
          footer={
            !isMember ? (
              <button
                className="btn btn-lime btn-block"
                onClick={() => {
                  setBoothOpen(false)
                  onRequireLogin?.()
                }}
              >
                Sign in with Google to Unlock All 5 Pro Perks
              </button>
            ) : undefined
          }
        >
          <div className="sheet-section">
            <span className="eyebrow">Crossfade Blend</span>
            <div className="chip-grid">
              {([2, 6, 10, 12] as CrossfadeSeconds[]).map((sec) => (
                <button
                  key={sec}
                  className="chip"
                  data-on={crossfadeSec === sec}
                  onClick={() => (!isMember ? onRequireLogin?.() : onChangeBoothPrefs?.({ crossfadeSec: sec }))}
                >
                  {sec}s {!isMember && sec !== 6 && '🔒'}
                </button>
              ))}
            </div>
          </div>

          <div className="sheet-section">
            <span className="eyebrow">Hook Cut Length</span>
            <div className="chip-grid">
              {(
                [
                  { v: 35, label: '35s Drop' },
                  { v: 55, label: '55s Club' },
                  { v: 90, label: '90s Extended' },
                ] as { v: HookDurationChoice; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.v}
                  className="chip"
                  data-on={hookLengthSec === opt.v}
                  onClick={() => (!isMember ? onRequireLogin?.() : onChangeBoothPrefs?.({ hookLengthSec: opt.v }))}
                >
                  {opt.label} {!isMember && opt.v !== 55 && '🔒'}
                </button>
              ))}
            </div>
          </div>

          <div className="sheet-section">
            <span className="eyebrow">Turntable Deck Edition</span>
            <div className="chip-grid">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  className="chip"
                  data-on={theme === t.id}
                  onClick={() => (!isMember ? onRequireLogin?.() : onChangeBoothPrefs?.({ theme: t.id }))}
                >
                  <span className="theme-dot" style={{ background: t.swatch }} />
                  {t.label} {!isMember && t.id !== 'obsidian' && '🔒'}
                </button>
              ))}
            </div>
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
