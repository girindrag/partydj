import { useEffect, useMemo, useState } from 'react'
import type { Answers, CrowdId, VibeId } from '../types'
import {
  AVAILABLE_LANGUAGES,
  CROWDS,
  VIBES,
  artistsFor,
  languageCount,
  shortLanguageLabel,
  LANGUAGES,
} from '../lib/catalog'
import { ArrowRight, BarsIcon, CheckIcon, ChevronLeft, CloseIcon, PeopleIcon, SearchIcon } from '../components/Icons'

interface BuilderProps {
  initial: Answers
  onSubmit: (a: Answers) => void
  onClose: () => void
}

const STEP_TITLES = ['What’s the room on?', 'Where in the night?', 'How many people?', 'Any artists?']

const STEP_LEADS = [
  'Pick every language the room wants. Hindi and Punjabi are the house default.',
  'The energy curve follows the night. Pick where you are right now.',
  'Crowd size changes the mix — small rooms get songs you can talk over.',
  'Optional. Pick the artists you love and most of the set will be theirs.',
]

export function Builder({ initial, onSubmit, onClose }: BuilderProps) {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Answers>(initial)
  const [artistQuery, setArtistQuery] = useState('')

  useEffect(() => {
    if (!document.documentElement.classList.contains('tv')) return
    const id = window.requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>('[data-tv-primary]')
      target?.focus()
    })
    return () => window.cancelAnimationFrame(id)
  }, [step])

  const allArtists = useMemo(() => artistsFor(answers.languages, 120), [answers.languages])
  const filteredArtists = useMemo(() => {
    const q = artistQuery.trim().toLowerCase()
    if (!q) return allArtists.slice(0, 48)
    return allArtists.filter((a) => a.toLowerCase().includes(q)).slice(0, 48)
  }, [allArtists, artistQuery])

  const toggleLanguage = (id: string) => {
    setAnswers((a) => {
      const has = a.languages.includes(id)
      if (has && a.languages.length === 1) return a
      const languages = has ? a.languages.filter((x) => x !== id) : [...a.languages, id]
      const validArtists = new Set(artistsFor(languages, 200))
      return {
        ...a,
        languages,
        subs: [],
        artists: a.artists.filter((name) => validArtists.has(name)),
      }
    })
  }

  const toggleArtist = (name: string) => {
    setAnswers((a) => ({
      ...a,
      artists: a.artists.includes(name) ? a.artists.filter((x) => x !== name) : [...a.artists, name],
    }))
  }

  const canContinue = step !== 0 || answers.languages.length > 0

  const next = () => {
    if (step < 3) {
      setStep(step + 1)
      return
    }
    const validArtists = new Set(artistsFor(answers.languages, 200))
    onSubmit({
      ...answers,
      subs: [],
      artists: answers.artists.filter((name) => validArtists.has(name)),
    })
  }

  const back = () => {
    if (step === 0) onClose()
    else setStep(step - 1)
  }

  return (
    <div className="screen">
      <div className="wrap" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <header className="build-head">
          <div className="brand-lockup">
            <span className="brand-dot" />
            PARTY DJ
          </div>
          <div className="steps" aria-label={`Step ${step + 1} of 4`}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="step-dot" data-on={i <= step} />
            ))}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <CloseIcon />
          </button>
        </header>

        <div className="build-body">
          <div className="build-title">
            <div>
              <div className="build-step">STEP {String(step + 1).padStart(2, '0')} / 04</div>
              <h2 className="build-question">{STEP_TITLES[step]}</h2>
              <p className="build-lead">{STEP_LEADS[step]}</p>
            </div>
          </div>

          {step > 0 && (
            <div className="build-summary build-crumbs">
              {answers.languages.map((l) => (
                <span key={l}>{shortLanguageLabel(l)}</span>
              ))}
              <span>{VIBES.find((v) => v.id === answers.time)?.label}</span>
              <span>{CROWDS.find((c) => c.id === answers.crowd)?.label} people</span>
            </div>
          )}

          {step === 0 && (
            <div className="chip-grid lg">
              {AVAILABLE_LANGUAGES.map((lang, i) => (
                <button
                  key={lang.id}
                  className="chip"
                  data-on={answers.languages.includes(lang.id)}
                  data-tv-primary={i === 0 ? '' : undefined}
                  onClick={() => toggleLanguage(lang.id)}
                >
                  {answers.languages.includes(lang.id) && <CheckIcon style={{ width: 14, height: 14 }} />}
                  {lang.label}
                  <span className="chip-count">{languageCount(lang.id)}</span>
                </button>
              ))}
            </div>
          )}

          {step === 1 && (
            <div className="option-grid">
              {VIBES.map((vibe, i) => (
                <button
                  key={vibe.id}
                  className="option-card"
                  data-on={answers.time === vibe.id}
                  data-tv-primary={i === 0 ? '' : undefined}
                  onClick={() => setAnswers((a) => ({ ...a, time: vibe.id as VibeId }))}
                >
                  <span className="opt-check">
                    <CheckIcon style={{ width: 12, height: 12 }} />
                  </span>
                  <span className="opt-icon">
                    <BarsIcon level={i * 1.6} style={{ width: 54, height: 28 }} />
                  </span>
                  <span>
                    <span className="opt-label">{vibe.label}</span>
                    <span className="opt-hint" style={{ display: 'block' }}>
                      {vibe.hint}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {step === 2 && (
            <div className="option-grid crowd">
              {CROWDS.map((crowd, i) => (
                <button
                  key={crowd.id}
                  className="option-card"
                  data-on={answers.crowd === crowd.id}
                  data-tv-primary={i === 0 ? '' : undefined}
                  onClick={() => setAnswers((a) => ({ ...a, crowd: crowd.id as CrowdId }))}
                >
                  <span className="opt-check">
                    <CheckIcon style={{ width: 12, height: 12 }} />
                  </span>
                  <span className="opt-icon">
                    <PeopleIcon n={i + 2} style={{ width: 62, height: 28 }} />
                  </span>
                  <span>
                    <span className="opt-label">{crowd.label} people</span>
                    <span className="opt-hint" style={{ display: 'block' }}>
                      {crowd.hint}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {step === 3 && (
            <div>
              <div className="artist-search">
                <SearchIcon style={{ width: 20, height: 20, color: 'var(--faint)' }} />
                <input
                  value={artistQuery}
                  onChange={(e) => setArtistQuery(e.target.value)}
                  placeholder="Search artists"
                  autoComplete="off"
                  spellCheck={false}
                  aria-label="Search artists"
                />
                {answers.artists.length > 0 && (
                  <span className="pill pill-lime">{answers.artists.length} picked</span>
                )}
              </div>
              <div className="artist-grid">
                {filteredArtists.map((name, i) => (
                  <button
                    key={name}
                    className="chip"
                    data-on={answers.artists.includes(name)}
                    data-tv-primary={i === 0 ? '' : undefined}
                    onClick={() => toggleArtist(name)}
                  >
                    {name}
                  </button>
                ))}
                {!filteredArtists.length && <p className="empty">No artist by that name in the library.</p>}
              </div>
              {answers.artists.length > 0 && (
                <div style={{ marginTop: 14, color: 'var(--faint)', fontSize: 12 }}>
                  Most of the set will lean on{' '}
                  {answers.artists
                    .slice(0, 3)
                    .map((a) => a.split(' ')[0])
                    .join(', ')}
                  .
                </div>
              )}
            </div>
          )}
        </div>

        <div className="build-foot">
          <button className="btn btn-ghost" onClick={back}>
            <ChevronLeft style={{ width: 18, height: 18 }} />
            {step === 0 ? 'Back' : 'Previous'}
          </button>
          <div className="hint">
            {LANGUAGES.filter((l) => answers.languages.includes(l.id))
              .map((l) => l.short)
              .join(' · ') || 'Pick at least one language'}
          </div>
          <button className="btn btn-lime" onClick={next} disabled={!canContinue}>
            {step === 3 ? 'Build the set' : 'Next'} <ArrowRight style={{ width: 18, height: 18 }} />
          </button>
        </div>
      </div>
    </div>
  )
}
