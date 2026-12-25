import { useCallback, useEffect, useRef, useState } from 'react'
import type { SetItem } from '../types'
import { PlayerEngine, type EngineSnapshot } from '../lib/engine'
import { artworkFor } from '../lib/format'
import { loadVolume } from '../lib/storage'

const EMPTY: EngineSnapshot = {
  index: 0,
  position: 0,
  cutStart: 0,
  cutEnd: 0,
  duration: 0,
  playing: false,
  buffering: false,
  crossfading: false,
  needsTap: false,
  error: null,
  started: false,
}

interface Options {
  autoStart?: boolean
  startAt?: number
  crossfadeSec?: number
  hookLengthSec?: number
  onFinish: () => void
}

export function usePlayer(queue: SetItem[], opts: Options) {
  const hostRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<PlayerEngine | null>(null)
  const [snap, setSnap] = useState<EngineSnapshot>(EMPTY)
  const [volume, setVolumeState] = useState(() => loadVolume())
  const [playFull, setPlayFullState] = useState(false)
  const onFinishRef = useRef(opts.onFinish)
  onFinishRef.current = opts.onFinish
  const startedRef = useRef(false)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const engine = new PlayerEngine(host, {
      volume: loadVolume(),
      onFinish: () => onFinishRef.current(),
    })
    if (opts.crossfadeSec) engine.setCrossfadeSeconds(opts.crossfadeSec)
    if (opts.hookLengthSec) engine.setHookDuration(opts.hookLengthSec)
    engineRef.current = engine
    const unsub = engine.subscribe(setSnap)
    if (opts.autoStart && !startedRef.current && queue.length) {
      startedRef.current = true
      void engine.start(queue, opts.startAt ?? 0)
    }
    return () => {
      unsub()
      engine.destroy()
      engineRef.current = null
    }
    // Engine lifetime is tied to the mounted player screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggle = useCallback(() => engineRef.current?.toggle(), [])
  const next = useCallback(() => engineRef.current?.next(), [])
  const prev = useCallback(() => engineRef.current?.prev(), [])
  const jumpTo = useCallback((i: number) => void engineRef.current?.jumpTo(i), [])
  const seek = useCallback((s: number) => engineRef.current?.seek(s), [])
  const resume = useCallback(() => engineRef.current?.resume(), [])
  const retry = useCallback(() => engineRef.current?.retry(), [])

  const setVolume = useCallback((v: number) => {
    setVolumeState(v)
    engineRef.current?.setVolume(v)
  }, [])

  const togglePlayFull = useCallback(() => {
    const nextVal = !engineRef.current?.isPlayFull()
    engineRef.current?.setPlayFull(nextVal)
    setPlayFullState(nextVal)
  }, [])

  const replaceQueue = useCallback((items: SetItem[], index = 0) => {
    void engineRef.current?.replaceQueue(items, index)
  }, [])

  const updateQueuePreservingCurrent = useCallback((items: SetItem[], index: number) => {
    engineRef.current?.updateQueuePreservingCurrent(items, index)
  }, [])

  useEffect(() => {
    if (opts.crossfadeSec) engineRef.current?.setCrossfadeSeconds(opts.crossfadeSec)
  }, [opts.crossfadeSec])

  useEffect(() => {
    engineRef.current?.setHookDuration(opts.hookLengthSec ?? null)
  }, [opts.hookLengthSec])

  /* Media Session — lock screen / hardware keys */
  const current = queue[snap.index]
  useEffect(() => {
    if (!current || !('mediaSession' in navigator)) return
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: current.song.title,
        artist: current.song.artist,
        album: 'Party DJ',
        artwork: current.song.yt[0]
          ? [
              { src: artworkFor(current.song.yt[0], false), sizes: '480x360', type: 'image/jpeg' },
              { src: artworkFor(current.song.yt[0], true), sizes: '1280x720', type: 'image/jpeg' },
            ]
          : [],
      })
    } catch {
      /* unsupported */
    }
  }, [current])

  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    const ms = navigator.mediaSession
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => resume()],
      ['pause', () => engineRef.current?.pause()],
      ['nexttrack', () => engineRef.current?.next()],
      ['previoustrack', () => engineRef.current?.prev()],
      ['seekbackward', (d) => engineRef.current?.seekBy(-(d.seekOffset ?? 10))],
      ['seekforward', (d) => engineRef.current?.seekBy(d.seekOffset ?? 10)],
      ['seekto', (d) => d.seekTime != null && engineRef.current?.seek(d.seekTime)],
    ]
    for (const [action, handler] of handlers) {
      try {
        ms.setActionHandler(action, handler)
      } catch {
        /* unsupported action */
      }
    }
    return () => {
      for (const [action] of handlers) {
        try {
          ms.setActionHandler(action, null)
        } catch {
          /* noop */
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resume])

  useEffect(() => {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return
    if (snap.cutEnd <= snap.cutStart) return
    try {
      navigator.mediaSession.setPositionState({
        duration: Math.max(0.1, snap.cutEnd),
        position: Math.min(Math.max(0, snap.position), snap.cutEnd),
        playbackRate: 1,
      })
    } catch {
      /* noop */
    }
  }, [snap.position, snap.cutEnd, snap.cutStart])

  /* Keep the screen awake while the set plays */
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let active = true
    const request = async () => {
      if (!snap.playing || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return
      try {
        lock = await navigator.wakeLock.request('screen')
        lock.addEventListener('release', () => {
          lock = null
        })
      } catch {
        /* denied */
      }
    }
    if (snap.playing) void request()
    const onVisible = () => {
      if (active && document.visibilityState === 'visible' && snap.playing) void request()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active = false
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release().catch(() => {})
    }
  }, [snap.playing])

  return {
    hostRef,
    snap,
    volume,
    playFull,
    current,
    toggle,
    next,
    prev,
    jumpTo,
    seek,
    resume,
    retry,
    setVolume,
    togglePlayFull,
    replaceQueue,
    updateQueuePreservingCurrent,
  }
}
