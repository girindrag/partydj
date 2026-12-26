import type { Answers, MegaSetSize } from '../types'
import { setDuration, shortLanguageLabel, setTitle } from '../lib/catalog'
import { fmtLength, fmtTime } from '../lib/format'
import { ArrowRight, ChevronLeft, LockIcon, RefreshIcon, SaveIcon, ShareIcon, SparkIcon } from '../components/Icons'
import { BrandLogo } from '../components/BrandLogo'

interface ReadyProps {
  queue: import('../types').SetItem[]
  answers: Answers
  setSize?: MegaSetSize
  isMember?: boolean
  showMemberPerks?: boolean
  onResizeSet?: (size: MegaSetSize) => void
  onRequireLogin?: () => void
  onStart: () => void
  onBack: () => void
  onSave: () => void
  onShare: () => void
  onRefresh?: () => void
}

export function Ready({
  queue,
  answers,
  setSize = 30,
  isMember = false,
  showMemberPerks = false,
  onResizeSet,
  onRequireLogin,
  onStart,
  onBack,
  onSave,
  onShare,
  onRefresh,
}: ReadyProps) {
  const total = setDuration(queue)

  return (
    <div className="screen ready">
      <div className="wrap ready-wrap" style={{ minWidth: 0, maxWidth: '100%' }}>
        <header className="build-head" style={{ gap: 8 }}>
          <button
            className="btn btn-ghost"
            onClick={onBack}
            style={{ padding: '8px 12px', fontSize: 15, flexShrink: 0 }}
          >
            <ChevronLeft style={{ width: 16, height: 16 }} /> Change
          </button>
          <BrandLogo size="sm" />
          <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
            {onRefresh && (
              <button
                className="icon-btn"
                style={{ width: 34, height: 34 }}
                onClick={onRefresh}
                aria-label="New songs"
                title="Refresh with new songs"
              >
                <RefreshIcon />
              </button>
            )}
            <button
              className="icon-btn"
              style={{ width: 34, height: 34 }}
              onClick={onShare}
              aria-label="Share set"
            >
              <ShareIcon />
            </button>
            <button
              className="icon-btn"
              style={{ width: 34, height: 34 }}
              onClick={onSave}
              aria-label="Save set"
            >
              <SaveIcon />
            </button>
          </div>
        </header>

        <div className="ready-body">
          <div className="pill pill-lime" style={{ alignSelf: 'flex-start' }}>
            <SparkIcon style={{ width: 12, height: 12 }} /> Set ready
          </div>
          <h1 className="h1" style={{ marginTop: 12, fontSize: 'clamp(40px, 8vw, 76px)' }}>
            The room,
            <br />
            read<span className="lime">.</span>
          </h1>
          <p className="sub" style={{ marginTop: 8, maxWidth: '44ch' }}>
            {queue.length} songs picked for {answers.languages.map(shortLanguageLabel).join(' + ')}. Every one starts
            at the hook. Party DJ blends them so the room never dips.
          </p>

          <div className="build-summary" style={{ marginTop: 18 }}>
            <span className="pill">{setTitle(answers)}</span>
            <span className="pill">{fmtLength(total)} of hooks</span>
            <span className="pill">{queue.length} songs</span>
          </div>

          {showMemberPerks && onResizeSet && (
            <div className="mega-size-bar" aria-label="Set length">
              <span className="eyebrow" style={{ marginRight: 6 }}>Set length</span>
              {([30, 60, 100] as MegaSetSize[]).map((sz) => {
                const locked = sz > 30 && !isMember
                const active = setSize === sz
                return (
                  <button
                    key={sz}
                    className={`chip ${active ? 'is-active' : ''}`}
                    data-on={active}
                    onClick={() => {
                      if (locked) onRequireLogin?.()
                      else onResizeSet(sz)
                    }}
                  >
                    {sz} songs {locked && <LockIcon style={{ width: 12, height: 12, marginLeft: 4 }} />}
                  </button>
                )
              })}
            </div>
          )}

          <div className="ready-card">
            <div className="ready-list">
              {queue.slice(0, 4).map((item, i) => (
                <div className="ready-row" key={item.song.id + i}>
                  <img
                    src={item.song.yt[0] ? `https://i.ytimg.com/vi/${item.song.yt[0]}/hqdefault.jpg` : ''}
                    alt=""
                    loading="lazy"
                  />
                  <div className="rr-main">
                    <div className="rr-title">{item.song.title}</div>
                    <div className="rr-artist">{item.song.artist}</div>
                  </div>
                  <span className="rr-time">{i === queue.length - 1 ? 'END' : fmtTime(item.end - item.start)}</span>
                </div>
              ))}
              {queue.length > 4 && (
                <div className="ready-row" style={{ color: 'var(--faint)', fontSize: 12, paddingLeft: 56 }}>
                  + {queue.length - 4} more, queued and crossfaded
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="build-foot ready-foot">
          <div className="hint">Audio streams from YouTube. Skip, seek, or play any song full.</div>
          <button className="btn btn-lime btn-lg" onClick={onStart} data-tv-primary>
            Start the party <ArrowRight style={{ width: 20, height: 20 }} />
          </button>
        </div>
      </div>
    </div>
  )
}
