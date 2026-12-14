import { useEffect, useState } from 'react'
import type { SetItem } from '../types'

interface BuildingProps {
  queue: SetItem[]
  onDone: () => void
}

const STEPS = ['Reading the room', 'Culling the skips', 'Cueing the hooks', 'Ordering the night']

export function Building({ queue, onDone }: BuildingProps) {
  const [progress, setProgress] = useState(0)
  const [step, setStep] = useState(0)

  useEffect(() => {
    const started = performance.now()
    const duration = 2400
    const id = window.setInterval(() => {
      const t = Math.min(1, (performance.now() - started) / duration)
      setProgress(t)
      setStep(Math.min(STEPS.length - 1, Math.floor(t * STEPS.length)))
      if (t >= 1) {
        window.clearInterval(id)
        window.setTimeout(onDone, 260)
      }
    }, 60)
    return () => window.clearInterval(id)
  }, [onDone])

  const shown = Math.max(1, Math.min(queue.length, Math.ceil(progress * 5)))
  const songs = queue.slice(0, shown)

  return (
    <div className="screen">
      <div className="wrap build-anim">
        <div>
          <div className="eyebrow">Building your set</div>
          <h2 className="h1" style={{ marginTop: 12, fontSize: 'clamp(40px, 8vw, 84px)' }}>
            {STEPS[step]}
            <span className="lime">…</span>
          </h2>
          <p className="sub" style={{ marginTop: 10 }}>
            {queue.length} songs · hooks first · no dead air
          </p>

          <div className="scanlist">
            {songs.map((item) => (
              <div className="scan-row" key={item.song.id}>
                {item.song.yt[0] ? (
                  <img className="scan-art" src={`https://i.ytimg.com/vi/${item.song.yt[0]}/hqdefault.jpg`} alt="" />
                ) : (
                  <span className="scan-art" />
                )}
                <span className="scan-title">{item.song.title}</span>
                <span>{item.song.artist.split(',')[0]}</span>
                <span className="scan-dot" />
              </div>
            ))}
          </div>

          <div className="build-progress">
            <i style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        </div>
      </div>
    </div>
  )
}
