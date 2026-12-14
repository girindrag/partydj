import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import type { User } from 'firebase/auth'
import type { Answers, SavedSet, Screen, SetItem } from './types'
import { defaultAnswers, buildSet, setFromIds, setTitle } from './lib/catalog'
import {
  addSavedSet,
  clearResume,
  getFreePlaysUsed,
  getHistory,
  getResume,
  getSavedSets,
  hasSeenLoginPrompt,
  incrementFreePlays,
  loadAnswers,
  markLoginPromptSeen,
  pushHistory,
  removeSavedSet,
  saveAnswers,
  saveResume,
  uid,
  type ResumeState,
} from './lib/storage'
import { isAdminUser, logoutUser, recordSetPlayed, subscribeAuth } from './lib/firebase'
import { decodeAnswers, shareUrl } from './lib/share'
import { detectTv } from './lib/device'
import { useSpatialNavigation } from './hooks/useSpatialNavigation'
import { fullscreenSupported, toggleFullscreen } from './hooks/useFullscreen'
import { Splash } from './screens/Splash'
import { Builder } from './screens/Builder'
import { Building } from './screens/Building'
import { Ready } from './screens/Ready'
import { Player } from './screens/Player'
import { Ended } from './screens/Ended'
import { Lists } from './screens/Lists'
import { AdminDashboard } from './screens/AdminDashboard'
import { VibeSheet, SetsSheet, InstallSheet } from './components/PartySheets'
import { LoginSheet } from './components/LoginSheet'

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type SheetName = 'vibe' | 'sets' | 'install' | 'login' | null

export default function App() {
  const [screen, setScreen] = useState<Screen>('splash')
  const [answers, setAnswers] = useState<Answers>(() => loadAnswers(defaultAnswers()))
  const [queue, setQueue] = useState<SetItem[]>([])
  const [session, setSession] = useState(0)
  const [startAt, setStartAt] = useState(0)
  const [sets, setSets] = useState<SavedSet[]>(() => getSavedSets())
  const [resume, setResume] = useState<ResumeState | null>(() => getResume())
  const [sheet, setSheet] = useState<SheetName>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [installMode, setInstallMode] = useState<'native' | 'ios' | null>(() => {
    if (typeof window === 'undefined') return null
    if (window.matchMedia?.('(display-mode: standalone)').matches) return null
    const ios =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    return ios ? 'ios' : null
  })
  const toastTimer = useRef<number | undefined>(undefined)
  const booted = useRef(false)
  const [tvMode] = useState(() => detectTv())
  const [user, setUser] = useState<User | null>(null)
  const [guestPassed, setGuestPassed] = useState(() => hasSeenLoginPrompt())
  const [pendingLaunch, setPendingLaunch] = useState<{ items: SetItem[]; a: Answers; index: number } | null>(null)
  const [loginAfterFree, setLoginAfterFree] = useState(false)

  useSpatialNavigation()

  useEffect(() => {
    document.documentElement.classList.toggle('tv', tvMode)
  }, [tvMode])

  useEffect(() => {
    if (tvMode) return
    return subscribeAuth(setUser)
  }, [tvMode])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.key.toLowerCase() === 'f' && fullscreenSupported()) {
        e.preventDefault()
        toggleFullscreen()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true })

  const notify = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3400)
  }, [])

  /* ---------------- URL deeplinks + shared sets ---------------- */
  useEffect(() => {
    if (booted.current) return
    booted.current = true
    const params = new URLSearchParams(location.search)
    const shared = params.get('s')
    if (shared) {
      const a = decodeAnswers(shared)
      if (a) {
        const items = buildSet(a, { excludeIds: new Set(getHistory()) })
        setAnswers(a)
        setQueue(items)
        setScreen('ready')
        window.history.replaceState(null, '', location.pathname)
        return
      }
    }
    if (!tvMode && params.get('admin') === '1') setScreen('admin')
    else if (params.get('go') === 'build') setScreen('build')
    else if (params.get('go') === 'lists') setScreen('lists')
  }, [tvMode])

  /* ---------------- Install + connectivity ---------------- */
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(e as BeforeInstallPromptEvent)
      setInstallMode((m) => m ?? 'native')
    }
    const onInstalled = () => {
      setInstallMode(null)
      setInstallPrompt(null)
      notify('Party DJ installed. Open it from the home screen.')
    }
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [notify])

  useEffect(() => {
    window.scrollTo(0, 0)
    if (!tvMode) return
    const id = window.requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>('[data-tv-primary]')
      target?.focus()
    })
    return () => window.cancelAnimationFrame(id)
  }, [screen, tvMode])

  useEffect(() => {
    if (!online && screen === 'player') notify('You are offline. Playback will resume when you reconnect.')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online])

  /* ---------------- Set lifecycle ---------------- */
  const startBuild = useCallback(() => {
    setSheet(null)
    setScreen('build')
  }, [])

  const buildWith = useCallback(
    (a: Answers, opts: { subs?: string[]; size?: number } = {}) => {
      const next: Answers = { ...a, subs: opts.subs ?? a.subs }
      const items = buildSet(next, {
        excludeIds: new Set(getHistory()),
        size: opts.size ?? 30,
      })
      if (!items.length) {
        notify('No songs match that room yet. Try another language.')
        return
      }
      setAnswers(next)
      saveAnswers(next)
      setQueue(items)
      setStartAt(0)
      setScreen('building')
    },
    [notify],
  )

  const commitLaunch = useCallback(
    (items: SetItem[], a: Answers, index = 0) => {
      if (!items.length) {
        notify('That set has no playable songs.')
        return
      }
      if (!tvMode) {
        incrementFreePlays()
        void recordSetPlayed(user, setTitle(a))
      }
      const ids = items.map((q) => q.song.id)
      pushHistory(ids)
      const r: ResumeState = {
        answers: a,
        ids,
        index,
        title: setTitle(a),
        at: Date.now(),
      }
      saveResume(r)
      setResume(r)
      setAnswers(a)
      saveAnswers(a)
      setQueue(items)
      setStartAt(index)
      setSession((s) => s + 1)
      setScreen('player')
      setSheet(null)
    },
    [notify, tvMode, user],
  )

  const launch = useCallback(
    (items: SetItem[], a: Answers, index = 0) => {
      if (!items.length) {
        notify('That set has no playable songs.')
        return
      }
      // Web only: 1st play is free; subsequent plays prompt optional login once (not compulsory)
      if (!tvMode && !user && !guestPassed && getFreePlaysUsed() >= 1) {
        markLoginPromptSeen()
        setPendingLaunch({ items, a, index })
        setLoginAfterFree(true)
        setSheet('login')
        return
      }
      commitLaunch(items, a, index)
    },
    [notify, tvMode, user, guestPassed, commitLaunch],
  )

  const startParty = useCallback(() => launch(queue, answers, 0), [launch, queue, answers])

  const handleProgress = useCallback(
    (index: number) => {
      if (!queue.length) return
      const r: ResumeState = {
        answers,
        ids: queue.map((q) => q.song.id),
        index,
        title: setTitle(answers),
        at: Date.now(),
      }
      saveResume(r)
      setResume(r)
    },
    [answers, queue],
  )

  const handleFinish = useCallback(() => {
    clearResume()
    setResume(null)
    setScreen('ended')
  }, [])

  const handleExit = useCallback(() => {
    clearResume()
    setResume(null)
    setScreen('splash')
  }, [])

  const resumeSet = useCallback(() => {
    if (!resume) return
    const items = setFromIds(resume.ids)
    if (!items.length) {
      clearResume()
      setResume(null)
      notify('That set is no longer in the library.')
      return
    }
    setAnswers(resume.answers)
    setQueue(items)
    setStartAt(Math.min(resume.index, items.length - 1))
    setSession((s) => s + 1)
    setScreen('player')
  }, [resume, notify])

  const saveSet = useCallback(() => {
    if (!queue.length) return
    const set: SavedSet = {
      id: uid(),
      name: setTitle(answers),
      createdAt: Date.now(),
      answers,
      songs: queue.map((q) => q.song.id),
    }
    setSets(addSavedSet(set))
    notify('Set saved. It will be here next time.')
  }, [answers, queue, notify])

  const loadSet = useCallback(
    (set: SavedSet) => {
      const items = setFromIds(set.songs)
      if (!items.length) {
        notify('Nothing in that set is playable right now.')
        return
      }
      setAnswers(set.answers)
      setQueue(items)
      setStartAt(0)
      setSheet(null)
      setScreen('ready')
    },
    [notify],
  )

  const deleteSet = useCallback((id: string) => {
    setSets(removeSavedSet(id))
  }, [])

  const applyVibe = useCallback(
    (draft: Answers) => {
      const items = buildSet(draft, {
        excludeIds: new Set(queue.map((q) => q.song.id)),
        size: Math.max(16, queue.length),
      })
      if (!items.length) {
        notify('Nothing fits that vibe yet.')
        return
      }
      setAnswers(draft)
      saveAnswers(draft)
      setQueue(items)
      setStartAt(0)
      setSession((s) => s + 1)
      setSheet(null)
      setScreen('player')
      notify('New set. Same room.')
    },
    [queue, notify],
  )

  const again = useCallback(() => {
    const items = buildSet(answers, {
      excludeIds: new Set(queue.map((q) => q.song.id)),
      size: queue.length || 30,
    })
    launch(items, answers, 0)
  }, [answers, queue, launch])

  const playList = useCallback(
    (sub: string) => {
      const lang = sub.split(':')[0]
      buildWith(
        { languages: [lang], subs: [sub], time: 'peak', crowd: 'medium', artists: [] },
        { subs: [sub] },
      )
    },
    [buildWith],
  )

  const share = useCallback(async () => {
    const url = shareUrl(answers)
    const title = setTitle(answers)
    if (navigator.share) {
      try {
        await navigator.share({ title: `Party DJ · ${title}`, text: 'The room, read. Same room, new set.', url })
        return
      } catch {
        /* cancelled — fall through to clipboard */
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      notify('Link copied. Send it to the room.')
    } catch {
      notify(url)
    }
  }, [answers, notify])

  const install = useCallback(async () => {
    if (!installPrompt) {
      setSheet('install')
      return
    }
    await installPrompt.prompt()
    const choice = await installPrompt.userChoice.catch(() => null)
    if (choice?.outcome === 'accepted') {
      setInstallMode(null)
      setInstallPrompt(null)
    }
  }, [installPrompt])

  const showInstall = useCallback(() => {
    if (installPrompt) void install()
    else setSheet('install')
  }, [installPrompt, install])

  const setCount = useMemo(() => sets.length, [sets])

  let content: ReactNode
  switch (screen) {
    case 'build':
      content = (
        <Builder
          initial={answers}
          onSubmit={(a) => buildWith(a)}
          onClose={() => setScreen('splash')}
        />
      )
      break
    case 'building':
      content = <Building queue={queue} onDone={() => setScreen('ready')} />
      break
    case 'ready':
      content = (
        <Ready
          queue={queue}
          answers={answers}
          onStart={startParty}
          onBack={() => setScreen('build')}
          onSave={() => setSheet('sets')}
          onShare={share}
        />
      )
      break
    case 'player':
      content = (
        <Player
          key={session}
          queue={queue}
          answers={answers}
          autoStart
          startAt={startAt}
          onFinish={handleFinish}
          onExit={handleExit}
          onSave={() => setSheet('sets')}
          onVibe={() => setSheet('vibe')}
          onSets={() => setSheet('sets')}
          onProgress={handleProgress}
        />
      )
      break
    case 'ended':
      content = (
        <Ended
          queue={queue}
          answers={answers}
          onAgain={again}
          onNew={startBuild}
          onSave={() => setSheet('sets')}
          onHome={handleExit}
        />
      )
      break
    case 'lists':
      content = <Lists onPlay={playList} onBack={() => setScreen('splash')} />
      break
    case 'admin':
      content = !tvMode ? <AdminDashboard user={user} onBack={() => setScreen('splash')} /> : null
      break
    default:
      content = (
        <Splash
          onStart={startBuild}
          onLists={() => setScreen('lists')}
          onSets={() => setSheet('sets')}
          onResume={resumeSet}
          onInstall={showInstall}
          showWebAuth={!tvMode}
          user={user}
          isAdmin={!tvMode && isAdminUser(user)}
          onAuth={() => {
            if (user) {
              void logoutUser().then(() => notify('Signed out.'))
            } else {
              setLoginAfterFree(false)
              setSheet('login')
            }
          }}
          onAdmin={() => setScreen('admin')}
          installMode={installMode}
          resume={resume}
          online={online}
          setCount={setCount}
        />
      )
  }

  return (
    <div className="app">
      {content}

      {sheet === 'vibe' && (
        <VibeSheet answers={answers} onApply={applyVibe} onClose={() => setSheet(null)} />
      )}

      {sheet === 'sets' && (
        <SetsSheet
          sets={sets}
          answers={screen === 'player' || screen === 'ready' || screen === 'ended' ? answers : null}
          canSave={queue.length > 0}
          onSave={saveSet}
          onLoad={loadSet}
          onDelete={deleteSet}
          onClose={() => setSheet(null)}
        />
      )}

      {sheet === 'install' && <InstallSheet onInstall={install} onClose={() => setSheet(null)} />}

      {!tvMode && sheet === 'login' && (
        <LoginSheet
          afterFirstSet={loginAfterFree}
          onContinueGuest={() => {
            markLoginPromptSeen()
            setGuestPassed(true)
            setSheet(null)
            if (pendingLaunch) {
              const p = pendingLaunch
              setPendingLaunch(null)
              commitLaunch(p.items, p.a, p.index)
            }
          }}
          onSignedIn={() => {
            markLoginPromptSeen()
            setGuestPassed(true)
            setSheet(null)
            notify('Signed in.')
            if (pendingLaunch) {
              const p = pendingLaunch
              setPendingLaunch(null)
              commitLaunch(p.items, p.a, p.index)
            }
          }}
          onClose={() => {
            markLoginPromptSeen()
            setGuestPassed(true)
            setPendingLaunch(null)
            setSheet(null)
          }}
        />
      )}

      {toast && <div className="error-toast">{toast}</div>}

      {needRefresh && (
        <div className="update-toast">
          <span>New version of Party DJ is ready.</span>
          <button onClick={() => void updateServiceWorker(true)}>Refresh</button>
          <button aria-label="Dismiss" onClick={() => setNeedRefresh(false)}>
            ✕
          </button>
        </div>
      )}
    </div>
  )
}
