import { useState } from 'react'
import type { Song } from '../types'
import { artworkFor, fmtTime } from '../lib/format'

interface ArtworkProps {
  song: Song
  playing: boolean
  className?: string
  showHook?: boolean
}

export function Artwork({ song, playing, className = '', showHook = false }: ArtworkProps) {
  const [broken, setBroken] = useState(false)
  const src = song.yt[0] ? artworkFor(song.yt[0], true) : null

  return (
    <div
      className={`art-frame ${className}`}
      data-playing={playing}
      style={{ ['--hue' as string]: song.hue }}
    >
      {!broken && src && (
        <img
          className="art-img"
          src={src}
          alt=""
          loading="eager"
          decoding="async"
          draggable={false}
          onError={(e) => {
            const img = e.currentTarget
            if (img.dataset.fallback === '1') {
              setBroken(true)
              return
            }
            img.dataset.fallback = '1'
            img.src = artworkFor(song.yt[0], false)
          }}
        />
      )}
      {(broken || !src) && (
        <div className="art-fallback" aria-hidden>
          <span>{song.title}</span>
        </div>
      )}
      <div className="art-scrim" />
      <div className="art-top">
        <span className="art-badge">{song.era === 'pre2010' ? 'Classic' : song.style || 'Party'}</span>
        <span className="art-badge live">
          <span className="brand-dot" style={{ width: 6, height: 6 }} />
          {playing ? 'Live' : 'Paused'}
        </span>
      </div>
      <div className="art-bottom">
        <span className="art-hook">
          {showHook ? `HOOK · ${fmtTime(song.entry)}` : 'PARTY DJ · set'}
        </span>
        <div className="bars" data-paused={!playing} aria-hidden>
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>
    </div>
  )
}
