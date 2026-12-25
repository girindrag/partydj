import type { SetItem } from '../types'
import {
  fetchSponsorSegments,
  markAdFreeAudioFailed,
  resolveAdFreeAudio,
} from './adFreeAudio'

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement | string,
        opts: Record<string, unknown>,
      ) => YTPlayer
    }
    onYouTubeIframeAPIReady?: () => void
  }
}

interface YTPlayer {
  loadVideoById(opts: { videoId: string; startSeconds?: number }): void
  cueVideoById(opts: { videoId: string; startSeconds?: number }): void
  playVideo(): void
  pauseVideo(): void
  stopVideo(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  getCurrentTime(): number
  getDuration(): number
  getPlayerState(): number
  getVideoData?(): { video_id?: string; title?: string }
  setVolume(volume: number): void
  destroy(): void
}

export interface EngineSnapshot {
  index: number
  position: number
  cutStart: number
  cutEnd: number
  duration: number
  playing: boolean
  buffering: boolean
  crossfading: boolean
  needsTap: boolean
  error: string | null
  started: boolean
}

interface Deck {
  mode: 'audio' | 'yt'
  host: HTMLDivElement
  mount: HTMLDivElement | null
  player: YTPlayer | null
  audio: HTMLAudioElement | null
  ready: boolean
  cueId: string | null
  ytCueId: string | null
  source: number
  volume: number
  playing: boolean
  item: SetItem | null
  effectiveStart: number
  effectiveEnd: number
  effectiveDur: number
  sponsorSegments: Array<[number, number]>
  fadeToken: number
  startedAt: number
  adRetried: boolean
  adSeekProbed: boolean
  userSeeked: boolean
}

type SnapshotListener = (s: EngineSnapshot) => void

const CROSSFADE_SECONDS = 6
const SNAP_MS = 240

let apiPromise: Promise<NonNullable<Window['YT']>> | null = null

export function loadYouTubeApi(timeout = 15000): Promise<NonNullable<Window['YT']>> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (apiPromise) return apiPromise
  apiPromise = new Promise((resolve, reject) => {
    let settled = false
    const fail = (msg: string) => {
      if (settled) return
      settled = true
      apiPromise = null
      reject(new Error(msg))
    }
    const timer = window.setTimeout(
      () => fail('YouTube did not load. Check your connection or an ad-blocker.'),
      timeout,
    )
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      if (previous) previous()
      if (window.YT?.Player) {
        settled = true
        window.clearTimeout(timer)
        resolve(window.YT)
      }
    }
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    script.onerror = () => fail('Could not reach YouTube. You are probably offline.')
    document.head.appendChild(script)
  })
  return apiPromise
}

function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

export class PlayerEngine {
  private queue: SetItem[] = []
  private index = 0
  private active = 0
  private decks: [Deck, Deck]
  private volume = 82
  private playFull = false
  private crossfadeSeconds = CROSSFADE_SECONDS
  private hookDurationSec: number | null = null
  private started = false
  private paused = false
  private finished = false
  private crossfading = false
  private needsTap = false
  private error: string | null = null
  private position = 0
  private tickTimer: number | null = null
  private listeners = new Set<SnapshotListener>()
  private onFinish: () => void
  private singleDeck: boolean
  private failures = 0
  private snapAt = 0
  private tapTimer: number | null = null
  private tapUnlocked = false
  private tapPromptShown = false
  private queueVideoIds = new Set<string>()
  private destroyed = false

  constructor(host: HTMLElement, opts: { onFinish?: () => void; volume?: number } = {}) {
    this.onFinish = opts.onFinish ?? (() => {})
    this.volume = opts.volume ?? 82
    this.singleDeck = isIOS()
    this.decks = [this.makeDeck(host), this.makeDeck(host)]
  }

  private makeDeck(host: HTMLElement): Deck {
    const el = document.createElement('div')
    el.className = 'yt-deck'
    host.appendChild(el)
    return {
      mode: 'yt',
      host: el,
      mount: null,
      player: null,
      audio: null,
      ready: false,
      cueId: null,
      ytCueId: null,
      source: 0,
      volume: 0,
      playing: false,
      item: null,
      effectiveStart: 0,
      effectiveEnd: 0,
      effectiveDur: 0,
      sponsorSegments: [],
      fadeToken: 0,
      startedAt: 0,
      adRetried: false,
      adSeekProbed: false,
      userSeeked: false,
    }
  }

  subscribe(fn: SnapshotListener): () => void {
    this.listeners.add(fn)
    fn(this.snapshot())
    return () => {
      this.listeners.delete(fn)
    }
  }

  private deckStart(deck: Deck, item: SetItem): number {
    return deck.mode === 'audio' ? deck.effectiveStart : item.start
  }

  private cutEnd(deck: Deck, item: SetItem): number {
    const dur = (deck.mode === 'audio' ? deck.effectiveDur : item.song.duration) || item.end
    if (this.playFull) return dur
    const start = this.deckStart(deck, item)
    if (this.hookDurationSec && this.hookDurationSec > 0) {
      return Math.min(dur, start + this.hookDurationSec)
    }
    return deck.mode === 'audio' ? deck.effectiveEnd : item.end
  }

  private snapshot(): EngineSnapshot {
    const deck = this.decks[this.active]
    const item = this.queue[this.index]
    const cutStart = item ? this.deckStart(deck, item) : 0
    const cutEnd = item ? this.cutEnd(deck, item) : 0
    const dur = item ? (deck.mode === 'audio' ? deck.effectiveDur : item.song.duration) || cutEnd : 0
    return {
      index: this.index,
      position: this.position,
      cutStart,
      cutEnd,
      duration: dur,
      playing: !!item && !this.paused && !this.finished && deck.playing,
      buffering: !!item && this.started && !this.finished && !this.paused && !deck.playing,
      crossfading: this.crossfading,
      needsTap: this.needsTap,
      error: this.error,
      started: this.started,
    }
  }

  private emit(force = false) {
    const now = performance.now()
    if (!force && now - this.snapAt < SNAP_MS) return
    this.snapAt = now
    const snap = this.snapshot()
    for (const fn of this.listeners) fn(snap)
  }

  /* ---------------------------------------------------------------- */

  private ensureAudio(deck: Deck): HTMLAudioElement {
    if (deck.audio) return deck.audio
    const audio = new Audio()
    audio.preload = 'auto'
    audio.setAttribute('playsinline', '')
    audio.addEventListener('playing', () => {
      if (this.destroyed || deck.mode !== 'audio') return
      deck.playing = true
      this.tapUnlocked = true
      this.needsTap = false
      this.failures = 0
      this.emit(true)
    })
    audio.addEventListener('pause', () => {
      if (this.destroyed || deck.mode !== 'audio') return
      deck.playing = false
      this.emit(true)
    })
    audio.addEventListener('ended', () => {
      if (this.destroyed || deck.mode !== 'audio') return
      deck.playing = false
      if (deck === this.decks[this.active] && !this.crossfading) {
        if (this.index + 1 < this.queue.length) void this.advance(true)
        else this.finish()
      }
    })
    audio.addEventListener('error', () => {
      if (this.destroyed || deck.mode !== 'audio' || !deck.item) return
      const item = deck.item
      markAdFreeAudioFailed(item.song.id)
      const shouldPlay = deck === this.decks[this.active] && !this.paused
      void this.prepareYouTube(deck, item, shouldPlay).catch(() => this.onPlayerError(deck))
    })
    deck.audio = audio
    return audio
  }

  private deckPause(deck: Deck) {
    try {
      if (deck.audio) deck.audio.pause()
    } catch {
      /* noop */
    }
    try {
      deck.player?.pauseVideo()
    } catch {
      /* noop */
    }
    deck.playing = false
  }

  private deckPlay(deck: Deck) {
    if (deck.mode === 'audio' && deck.audio) {
      deck.audio.play().catch((err: unknown) => {
        const name = (err as { name?: string })?.name ?? ''
        if (name === 'NotAllowedError' && !this.tapUnlocked && !this.tapPromptShown) {
          this.tapPromptShown = true
          this.needsTap = true
          this.emit(true)
        }
      })
      return
    }
    try {
      deck.player?.playVideo()
    } catch {
      /* noop */
    }
  }

  private deckSeek(deck: Deck, seconds: number) {
    try {
      if (deck.mode === 'audio' && deck.audio) {
        deck.audio.currentTime = seconds
      } else {
        deck.player?.seekTo(seconds, true)
      }
    } catch {
      /* noop */
    }
  }

  private deckCurrentTime(deck: Deck): number {
    try {
      if (deck.mode === 'audio' && deck.audio) return deck.audio.currentTime || 0
      return deck.player?.getCurrentTime() || 0
    } catch {
      return 0
    }
  }

  private async ensurePlayer(deck: Deck, item: SetItem): Promise<void> {
    if (deck.player) return
    const YT = await loadYouTubeApi()
    if (this.destroyed) return
    if (deck.player) return
    const videoId = item.song.yt[0]
    if (!videoId) throw new Error('No video for this song')
    const mount = document.createElement('div')
    deck.host.appendChild(mount)
    deck.mount = mount
    await new Promise<void>((resolve, reject) => {
      let done = false
      const ok = () => {
        if (done) return
        done = true
        resolve()
      }
      const fail = () => {
        if (done) return
        done = true
        reject(new Error('unavailable'))
      }
      try {
        deck.player = new YT.Player(mount, {
          host: 'https://www.youtube-nocookie.com',
          width: '320',
          height: '180',
          videoId,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            playsinline: 1,
            modestbranding: 1,
            rel: 0,
            iv_load_policy: 3,
            origin: window.location.origin,
            start: Math.floor(item.start),
          },
          events: {
            onReady: ok,
            onStateChange: (e: { data: number }) => this.onStateChange(deck, e.data),
            onError: () => {
              if (deck.mode === 'yt') this.onPlayerError(deck)
            },
          },
        })
      } catch {
        fail()
      }
      window.setTimeout(() => fail(), 12000)
    })
  }

  private async prepareAudio(
    deck: Deck,
    item: SetItem,
    url: string,
    source: 'studio' | 'invidious',
    resolvedDur: number | undefined,
    play: boolean,
  ): Promise<void> {
    try {
      deck.player?.pauseVideo()
    } catch {
      /* noop */
    }
    const audio = this.ensureAudio(deck)
    deck.mode = 'audio'
    deck.item = item
    deck.sponsorSegments = []
    deck.adRetried = false
    deck.adSeekProbed = false
    deck.userSeeked = false
    deck.ready = false

    const baseDur = resolvedDur || item.song.duration || 200
    const hookSpan = Math.max(30, item.end - item.start)
    const startSec =
      source === 'studio' && resolvedDur && item.start > 0
        ? Math.min(
            Math.max(0, Math.round((item.start / Math.max(1, item.song.duration || baseDur)) * baseDur * 0.65)),
            Math.max(0, baseDur - 45),
          )
        : Math.min(item.start, Math.max(0, baseDur - 45))

    deck.effectiveDur = baseDur
    deck.effectiveStart = startSec
    deck.effectiveEnd = Math.min(baseDur, startSec + hookSpan)
    deck.cueId = item.song.id

    if (audio.src !== url) {
      await new Promise<void>((resolve, reject) => {
        let settled = false
        const cleanup = () => {
          audio.removeEventListener('loadedmetadata', onMeta)
          audio.removeEventListener('canplay', onMeta)
          audio.removeEventListener('error', onErr)
        }
        const onMeta = () => {
          if (settled) return
          settled = true
          cleanup()
          window.clearTimeout(timer)
          if (Number.isFinite(audio.duration) && audio.duration > 30) {
            deck.effectiveDur = Math.round(audio.duration)
            deck.effectiveEnd = Math.min(deck.effectiveDur, deck.effectiveStart + hookSpan)
          }
          resolve()
        }
        const onErr = () => {
          if (settled) return
          settled = true
          cleanup()
          window.clearTimeout(timer)
          reject(new Error('audio-load-failed'))
        }
        const timer = window.setTimeout(() => onErr(), 5000)
        audio.addEventListener('loadedmetadata', onMeta)
        audio.addEventListener('canplay', onMeta)
        audio.addEventListener('error', onErr)
        audio.src = url
        audio.load()
      })
    }

    audio.volume = deck.volume / 100
    try {
      audio.currentTime = startSec
    } catch {
      /* noop */
    }
    deck.ready = true
    if (play) {
      deck.startedAt = Date.now()
      this.position = startSec
      this.deckPlay(deck)
      this.armTapTimer(deck)
    }
  }

  private async prepareYouTube(deck: Deck, item: SetItem, play: boolean): Promise<void> {
    if (deck.audio) {
      try {
        deck.audio.pause()
        deck.audio.removeAttribute('src')
        deck.audio.load()
      } catch {
        /* noop */
      }
    }
    deck.mode = 'yt'
    deck.ready = false
    await this.ensurePlayer(deck, item)
    const player = deck.player
    if (!player) throw new Error('unavailable')

    deck.item = item
    deck.effectiveStart = item.start
    deck.effectiveEnd = item.end
    deck.effectiveDur = item.song.duration || item.end
    deck.sponsorSegments = []
    deck.adSeekProbed = false
    deck.userSeeked = false
    const changed = deck.ytCueId !== item.song.id
    if (changed) deck.adRetried = false
    const videoId = item.song.yt[deck.source] ?? item.song.yt[0]
    deck.cueId = item.song.id
    deck.ytCueId = item.song.id
    deck.ready = true

    if (videoId) {
      void fetchSponsorSegments(videoId).then((segs) => {
        if (!this.destroyed && deck.cueId === item.song.id) deck.sponsorSegments = segs
      })
    }

    if (changed) {
      if (play) player.loadVideoById({ videoId, startSeconds: Math.max(0, item.start) })
      else player.cueVideoById({ videoId, startSeconds: Math.max(0, item.start) })
    } else if (play) {
      player.seekTo(item.start, true)
      player.playVideo()
    }
    if (play) {
      deck.startedAt = Date.now()
      this.position = item.start
      this.armTapTimer(deck)
    }
  }

  private async prepare(deck: Deck, item: SetItem, play: boolean): Promise<void> {
    // Primary zero-ad path: stream verified MP4 audio directly via third-party APIs
    if (deck.source === 0) {
      const resolved = await resolveAdFreeAudio(item.song).catch(() => null)
      if (this.destroyed) return
      if (resolved) {
        try {
          await this.prepareAudio(deck, item, resolved.url, resolved.source, resolved.duration, play)
          return
        } catch {
          markAdFreeAudioFailed(item.song.id)
        }
      }
    }
    await this.prepareYouTube(deck, item, play)
  }

  private armTapTimer(deck: Deck) {
    if (this.tapTimer) window.clearTimeout(this.tapTimer)
    if (this.tapUnlocked || this.tapPromptShown) return
    this.tapTimer = window.setTimeout(() => {
      if (this.destroyed) return
      if (deck !== this.decks[this.active]) return
      if (this.finished || this.paused) return
      if (this.tapUnlocked || this.tapPromptShown) return
      if (!deck.playing) {
        this.tapPromptShown = true
        this.needsTap = true
        this.emit(true)
      }
    }, 9000)
  }

  private isPlayingAd(deck: Deck): boolean {
    if (deck.mode !== 'yt') return false
    const player = deck.player
    const item = deck.item
    if (!player || !item) return false
    const expectedVid = item.song.yt[deck.source] ?? item.song.yt[0]
    try {
      const vid = player.getVideoData?.()?.video_id
      if (vid && vid !== expectedVid && !this.queueVideoIds.has(vid)) {
        return true
      }
      const ytDur = player.getDuration?.() || 0
      const pos = player.getCurrentTime?.() || 0
      const expectedDur = item.song.duration || 120
      if (
        !this.crossfading &&
        ytDur > 0 &&
        ytDur <= Math.min(75, expectedDur * 0.58) &&
        Date.now() - deck.startedAt > 600 &&
        pos < ytDur + 1
      ) {
        return true
      }
      // If startSeconds >= 12s was requested, seekTo test separates slow-seek from unskippable ad
      if (
        !this.crossfading &&
        !deck.userSeeked &&
        item.start >= 12 &&
        Date.now() - deck.startedAt > 1400 &&
        pos < item.start - 7
      ) {
        if (!deck.adSeekProbed) {
          deck.adSeekProbed = true
          player.seekTo(item.start, true)
          return false
        }
        if (Date.now() - deck.startedAt > 2400) {
          return true
        }
      }
    } catch {
      /* ignore transition read errors */
    }
    return false
  }

  private handleAdDetected(deck: Deck) {
    const item = deck.item
    if (!item) return
    this.setDeckVolume(deck, 0)
    deck.playing = false
    if (!deck.adRetried) {
      deck.adRetried = true
      deck.adSeekProbed = false
      deck.startedAt = Date.now()
      const nextSource = deck.source + 1 < item.song.yt.length ? deck.source + 1 : deck.source
      deck.source = nextSource
      const vid = item.song.yt[nextSource] ?? item.song.yt[0]
      try {
        deck.player?.loadVideoById({ videoId: vid, startSeconds: Math.max(0, item.start) })
        return
      } catch {
        /* fall through to skip */
      }
    }
    this.error = `Skipped ad on “${item.song.title}”.`
    if (deck === this.decks[this.active]) {
      if (this.index + 1 < this.queue.length) void this.advance(true)
      else this.finish()
    } else if (this.index + 1 < this.queue.length) {
      this.queue.splice(this.index + 1, 1)
      this.preloadNext()
    }
    this.emit(true)
  }

  private onStateChange(deck: Deck, state: number) {
    if (this.destroyed || deck.mode !== 'yt') return
    if (state === 1) {
      if (this.isPlayingAd(deck)) {
        this.handleAdDetected(deck)
        return
      }
      deck.playing = true
      this.tapUnlocked = true
      this.needsTap = false
      this.failures = 0
      this.emit(true)
    } else if (state === 0) {
      deck.playing = false
      if (Date.now() - deck.startedAt < 1500) {
        this.onPlayerError(deck)
        return
      }
      if (deck === this.decks[this.active] && !this.crossfading) {
        if (this.index + 1 < this.queue.length) void this.advance(true)
        else this.finish()
      }
    } else if (state === 2) {
      deck.playing = false
      this.emit(true)
    } else if (state === 3) {
      this.emit(true)
    }
  }

  private onPlayerError(deck: Deck) {
    if (this.destroyed) return
    const item = deck.item
    if (!item) return
    const nextSource = deck.source + 1
    if (nextSource < item.song.yt.length) {
      deck.source = nextSource
      deck.cueId = null
      deck.ytCueId = null
      const isActive = deck === this.decks[this.active]
      this.prepare(deck, item, isActive).catch(() => this.onPlayerError(deck))
      return
    }
    if (deck !== this.decks[this.active]) {
      if (this.index + 1 < this.queue.length) {
        this.queue.splice(this.index + 1, 1)
        this.error = `“${item.song.title}” won’t play here. Skipping it.`
        this.emit(true)
        this.preloadNext()
      }
      return
    }
    this.failures++
    this.error = `“${item.song.title}” won’t play here. Skipping.`
    this.emit(true)
    if (this.failures > 4) {
      this.finished = true
      this.onFinish()
      return
    }
    window.setTimeout(() => {
      if (this.index + 1 < this.queue.length) void this.advance(true)
      else this.finish()
    }, 900)
  }

  private setDeckVolume(deck: Deck, v: number) {
    const clamped = Math.max(0, Math.min(100, v))
    deck.volume = clamped
    try {
      if (deck.audio) deck.audio.volume = clamped / 100
      deck.player?.setVolume(Math.round(clamped))
    } catch {
      /* player gone */
    }
  }

  private rampUp(deck: Deck, ms: number, onDone?: () => void) {
    const token = ++deck.fadeToken
    const start = performance.now()
    const fromStart = deck.volume
    const step = () => {
      if (this.destroyed || deck.fadeToken !== token) return
      const t = Math.min(1, (performance.now() - start) / Math.max(1, ms))
      const eased = t * t * (3 - 2 * t)
      this.setDeckVolume(deck, fromStart + (this.volume - fromStart) * eased)
      if (t < 1) window.setTimeout(step, 55)
      else onDone?.()
    }
    step()
  }

  private fadeOut(deck: Deck, ms: number, onDone?: () => void) {
    const token = ++deck.fadeToken
    const start = performance.now()
    const fromStart = deck.volume
    const step = () => {
      if (this.destroyed || deck.fadeToken !== token) return
      const t = Math.min(1, (performance.now() - start) / Math.max(1, ms))
      const eased = t * t * (3 - 2 * t)
      this.setDeckVolume(deck, fromStart * (1 - eased))
      if (t < 1) window.setTimeout(step, 55)
      else {
        this.setDeckVolume(deck, 0)
        this.deckPause(deck)
        onDone?.()
      }
    }
    step()
  }

  private crossfadeVolumes(from: Deck, to: Deck, ms: number, onDone?: () => void) {
    const token = ++from.fadeToken
    const start = performance.now()
    const fromStart = from.volume
    const toStart = to.volume
    const step = () => {
      if (this.destroyed || from.fadeToken !== token) return
      const t = Math.min(1, (performance.now() - start) / Math.max(1, ms))
      const eased = t * t * (3 - 2 * t)
      this.setDeckVolume(from, fromStart * (1 - eased))
      this.setDeckVolume(to, toStart + (this.volume - toStart) * eased)
      if (t < 1) window.setTimeout(step, 55)
      else {
        this.setDeckVolume(from, 0)
        this.deckPause(from)
        onDone?.()
      }
    }
    step()
  }

  /* ---------------------------------------------------------------- */

  async start(queue: SetItem[], index = 0): Promise<void> {
    this.queue = queue
    this.queueVideoIds = new Set(queue.flatMap((q) => q.song.yt))
    this.index = Math.max(0, Math.min(index, queue.length - 1))
    this.active = 0
    this.started = true
    this.finished = false
    this.paused = false
    this.error = null
    this.failures = 0
    const item = this.queue[this.index]
    if (!item) return
    const deck = this.decks[0]
    this.setDeckVolume(deck, 0)
    try {
      await this.prepare(deck, item, true)
    } catch {
      this.error = 'Playback needs an internet connection.'
      this.needsTap = false
      this.emit(true)
      return
    }
    if (this.destroyed) return
    this.setDeckVolume(deck, 0)
    this.rampUp(deck, 650)
    this.startTicker()
    this.preloadNext()
    this.emit(true)
  }

  async replaceQueue(queue: SetItem[], index = 0) {
    this.queue = queue
    this.queueVideoIds = new Set(queue.flatMap((q) => q.song.yt))
    this.finished = false
    this.paused = false
    this.started = true
    this.crossfading = false
    await this.jumpTo(index)
  }

  updateQueuePreservingCurrent(queue: SetItem[], currentIndex: number) {
    this.queue = queue
    this.queueVideoIds = new Set(queue.flatMap((q) => q.song.yt))
    this.index = Math.max(0, Math.min(currentIndex, Math.max(0, queue.length - 1)))
    this.preloadNext()
    this.emit(true)
  }

  private preloadNext() {
    if (this.singleDeck || this.crossfading) return
    const nextIndex = this.index + 1
    if (nextIndex >= this.queue.length) return
    const inactive = this.decks[1 - this.active]
    if (inactive.item?.song.id === this.queue[nextIndex].song.id && inactive.ready) return
    this.prepare(inactive, this.queue[nextIndex], false).catch(() => {})
  }

  private startTicker() {
    if (this.tickTimer) window.clearInterval(this.tickTimer)
    this.tickTimer = window.setInterval(() => this.tick(), 250)
  }

  private tick() {
    if (this.destroyed || !this.started) return
    const deck = this.decks[this.active]
    const item = this.queue[this.index]
    if (!item || !deck.ready) return
    if (this.isPlayingAd(deck)) {
      this.handleAdDetected(deck)
      return
    }
    const pos = this.deckCurrentTime(deck)
    this.position = pos

    // Auto-skip SponsorBlock non-music segments on YouTube fallback
    if (deck.mode === 'yt' && !deck.userSeeked && deck.sponsorSegments.length) {
      for (const [s, e] of deck.sponsorSegments) {
        if (pos >= s && pos < e - 0.5 && e < this.cutEnd(deck, item)) {
          this.deckSeek(deck, e)
          this.position = e
          break
        }
      }
    }

    if (this.crossfading || this.finished) {
      this.emit()
      return
    }
    const end = this.cutEnd(deck, item)
    const remaining = end - pos

    if (remaining <= 0.4) {
      if (this.index + 1 < this.queue.length) void this.advance(true)
      else this.finish()
      return
    }

    if (this.singleDeck) {
      if (remaining <= 1.2 && this.index + 1 < this.queue.length) this.singleAdvance()
    } else if (this.index + 1 < this.queue.length && remaining <= this.crossfadeSeconds) {
      if (!this.decks[1 - this.active].ready) this.preloadNext()
      if (remaining <= this.crossfadeSeconds - 0.3 && this.decks[1 - this.active].ready) {
        void this.crossfade()
      }
    }
    this.emit()
  }

  private async crossfade() {
    if (this.crossfading || this.singleDeck) return
    if (this.index + 1 >= this.queue.length) return
    this.crossfading = true
    const from = this.decks[this.active]
    const to = this.decks[1 - this.active]
    const nextIndex = this.index + 1
    this.index = nextIndex
    this.active = 1 - this.active
    this.position = 0
    this.emit(true)
    try {
      this.setDeckVolume(to, 0)
      await this.prepare(to, this.queue[nextIndex], true)
      if (this.destroyed) return
      this.crossfadeVolumes(from, to, this.crossfadeSeconds * 1000, () => {
        this.crossfading = false
        this.preloadNext()
        this.emit(true)
      })
    } catch {
      this.crossfading = false
      this.active = 1 - this.active
      this.index = nextIndex - 1
      this.error = 'Could not start the next track.'
      this.emit(true)
    }
  }

  private singleAdvance() {
    if (this.crossfading || this.index + 1 >= this.queue.length) return
    this.crossfading = true
    const deck = this.decks[this.active]
    const nextIndex = this.index + 1
    this.index = nextIndex
    this.emit(true)
    const token = ++deck.fadeToken
    const startVolume = deck.volume
    const t0 = performance.now()
    const fadeOut = () => {
      if (this.destroyed || deck.fadeToken !== token) return
      const t = Math.min(1, (performance.now() - t0) / 900)
      this.setDeckVolume(deck, startVolume * (1 - t))
      if (t < 1) {
        window.setTimeout(fadeOut, 55)
        return
      }
      this.deckPause(deck)
      this.position = 0
      this.prepare(deck, this.queue[nextIndex], true)
        .then(() => {
          this.crossfading = false
          this.rampUp(deck, 900, () => this.emit(true))
          this.emit(true)
        })
        .catch(() => {
          this.crossfading = false
          this.emit(true)
        })
    }
    fadeOut()
  }

  private async advance(auto = false) {
    if (this.crossfading) return
    const nextIndex = this.index + 1
    if (nextIndex >= this.queue.length) {
      this.finish()
      return
    }
    if (auto) {
      this.index = nextIndex
      this.active = 0
      const deck = this.decks[0]
      this.setDeckVolume(deck, 0)
      try {
        await this.prepare(deck, this.queue[nextIndex], true)
        this.rampUp(deck, 450)
        this.preloadNext()
        this.emit(true)
      } catch {
        this.onPlayerError(deck)
      }
    } else {
      await this.jumpTo(nextIndex)
    }
  }

  private finish() {
    if (this.finished) return
    this.finished = true
    const deck = this.decks[this.active]
    this.fadeOut(deck, 1200, () => {
      this.emit(true)
      this.onFinish()
    })
    this.emit(true)
  }

  /* ---------------------------------------------------------------- */

  pause() {
    this.paused = true
    this.deckPause(this.decks[this.active])
    this.emit(true)
  }

  resume() {
    this.tapUnlocked = true
    this.needsTap = false
    this.paused = false
    this.error = null
    this.deckPlay(this.decks[this.active])
    this.emit(true)
  }

  toggle() {
    if (this.finished) return
    this.tapUnlocked = true
    this.needsTap = false
    if (this.paused) this.resume()
    else this.pause()
  }

  async jumpTo(index: number) {
    if (index < 0 || index >= this.queue.length) return
    this.crossfading = false
    this.finished = false
    this.paused = false
    this.needsTap = false
    this.error = null
    for (const deck of this.decks) {
      deck.fadeToken++
      this.setDeckVolume(deck, 0)
      this.deckPause(deck)
    }
    this.index = index
    this.active = 0
    this.position = 0
    this.emit(true)
    const deck = this.decks[0]
    try {
      await this.prepare(deck, this.queue[index], true)
      this.rampUp(deck, 500)
      this.preloadNext()
      this.emit(true)
    } catch {
      this.onPlayerError(deck)
    }
  }

  next() {
    this.tapUnlocked = true
    if (this.index + 1 < this.queue.length) void this.jumpTo(this.index + 1)
    else this.finish()
  }

  retry() {
    this.tapUnlocked = true
    this.error = null
    this.needsTap = false
    this.finished = false
    this.paused = false
    this.failures = 0
    this.emit(true)
    void this.jumpTo(this.index)
  }

  prev() {
    this.tapUnlocked = true
    const deck = this.decks[this.active]
    const item = this.queue[this.index]
    const start = item ? this.deckStart(deck, item) : 0
    if (item && this.position > start + 8) {
      this.seek(start)
      return
    }
    void this.jumpTo(Math.max(0, this.index - 1))
  }

  seekBy(delta: number) {
    this.seek(this.position + delta)
  }

  seek(seconds: number) {
    const deck = this.decks[this.active]
    const item = this.queue[this.index]
    if (!item) return
    const low = this.playFull ? 0 : this.deckStart(deck, item)
    const high = this.cutEnd(deck, item)
    const target = Math.max(low, Math.min(high - 0.5, seconds))
    deck.userSeeked = true
    this.position = target
    this.deckSeek(deck, target)
    this.emit(true)
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(100, v))
    if (this.decks[this.active].playing) {
      this.setDeckVolume(this.decks[this.active], this.volume)
    }
    try {
      localStorage.setItem('partydj.v1.volume', JSON.stringify(this.volume))
    } catch {
      /* noop */
    }
    this.emit(true)
  }

  getVolume() {
    return this.volume
  }

  setPlayFull(v: boolean) {
    this.playFull = v
    this.emit(true)
  }

  setCrossfadeSeconds(sec: number) {
    this.crossfadeSeconds = Math.max(2, Math.min(14, sec))
    this.emit(true)
  }

  setHookDuration(sec: number | null) {
    this.hookDurationSec = sec && sec > 0 ? sec : null
    this.emit(true)
  }

  isPlayFull() {
    return this.playFull
  }

  destroy() {
    this.destroyed = true
    if (this.tickTimer) window.clearInterval(this.tickTimer)
    if (this.tapTimer) window.clearTimeout(this.tapTimer)
    for (const deck of this.decks) {
      deck.fadeToken++
      if (deck.audio) {
        try {
          deck.audio.pause()
          deck.audio.removeAttribute('src')
          deck.audio.load()
        } catch {
          /* noop */
        }
      }
      try {
        deck.player?.destroy()
      } catch {
        /* noop */
      }
      deck.host.remove()
    }
    this.listeners.clear()
  }
}
