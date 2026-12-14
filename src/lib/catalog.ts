import type { Answers, CrowdId, Option, SetItem, Song, VibeId } from '../types'
import songsJson from '../data/songs.json'

export const SONGS = songsJson as Song[]
export const SONG_BY_ID = new Map(SONGS.map((s) => [s.id, s]))

export interface Subtype {
  id: string
  label: string
}
export interface Language {
  id: string
  label: string
  short: string
  subtypes: Subtype[]
}

export const LANGUAGES: Language[] = [
  { id: 'hindi', label: 'Hindi', short: 'Hindi', subtypes: [
    { id: 'dance', label: 'Dance' }, { id: 'retro', label: 'Retro' }, { id: 'romantic', label: 'Romantic' },
    { id: 'sufi', label: 'Sufi' }, { id: 'hiphop', label: 'Desi Hip-Hop' },
  ] },
  { id: 'punjabi', label: 'Punjabi', short: 'Punjabi', subtypes: [
    { id: 'party', label: 'Party' }, { id: 'wedding', label: 'Wedding' }, { id: 'sad', label: 'Sad' }, { id: 'gym', label: 'Gym' },
  ] },
  { id: 'english', label: 'English', short: 'English', subtypes: [
    { id: 'hiphop', label: 'Hip-Hop' }, { id: 'pop', label: 'Pop' }, { id: 'love', label: 'Love' }, { id: 'edm', label: 'EDM' },
  ] },
  { id: 'tamil', label: 'Tamil', short: 'Tamil', subtypes: [
    { id: 'kuthu', label: 'Kuthu' }, { id: 'melody', label: 'Melody' }, { id: 'mass', label: 'Mass' },
  ] },
  { id: 'telugu', label: 'Telugu', short: 'Telugu', subtypes: [
    { id: 'kuthu', label: 'Kuthu' }, { id: 'melody', label: 'Melody' }, { id: 'mass', label: 'Mass' },
  ] },
  { id: 'marathi', label: 'Marathi', short: 'Marathi', subtypes: [{ id: 'party', label: 'Party' }] },
  { id: 'haryanvi', label: 'Haryanvi', short: 'Haryanvi', subtypes: [{ id: 'party', label: 'Party' }] },
  { id: 'bhojpuri', label: 'Bhojpuri', short: 'Bhojpuri', subtypes: [{ id: 'party', label: 'Party' }] },
  { id: 'gujarati', label: 'Garba / Gujarati', short: 'Garba', subtypes: [{ id: 'garba', label: 'Garba & Dandiya' }] },
  { id: 'rajasthani', label: 'Rajasthani', short: 'Rajasthani', subtypes: [{ id: 'party', label: 'Party' }] },
  { id: 'maithili', label: 'Maithili', short: 'Maithili', subtypes: [
    { id: 'party', label: 'Party' }, { id: 'folk', label: 'Folk & Vivah' },
  ] },
  { id: 'malayalam', label: 'Malayalam', short: 'Malayalam', subtypes: [{ id: 'party', label: 'Party' }] },
]

export const VIBES: Option<VibeId>[] = [
  { id: 'bangers', label: 'Only bangers', hint: 'High energy only, no slow songs' },
  { id: 'warmup', label: 'Warming up', hint: 'People arriving, building slowly' },
  { id: 'peak', label: 'Peak', hint: 'Full room, dancefloor energy' },
  { id: 'winddown', label: 'Winding down', hint: 'Late, easing off' },
]

export const CROWDS: Option<CrowdId>[] = [
  { id: 'small', label: '4–6', hint: 'Music you can talk over' },
  { id: 'medium', label: '10–20', hint: 'A proper party' },
  { id: 'large', label: '20+', hint: 'A dancefloor' },
]

const countByLang = new Map<string, number>()
for (const s of SONGS) countByLang.set(s.language, (countByLang.get(s.language) ?? 0) + 1)

export const AVAILABLE_LANGUAGES = LANGUAGES.filter((l) => (countByLang.get(l.id) ?? 0) > 8)

export function languageCount(id: string) {
  return countByLang.get(id) ?? 0
}

export function languageLabel(id: string) {
  return LANGUAGES.find((l) => l.id === id)?.label ?? id
}

export function shortLanguageLabel(id: string) {
  return LANGUAGES.find((l) => l.id === id)?.short ?? id
}

export function listLabel(sub: string) {
  const [lang, kind] = sub.split(':')
  const l = LANGUAGES.find((x) => x.id === lang)
  const t = l?.subtypes.find((x) => x.id === kind)
  return `${l?.short ?? lang} ${t?.label ?? kind}`
}

export interface SongList {
  sub: string
  label: string
  language: string
  count: number
}

export const SONG_LISTS: SongList[] = (() => {
  const counts = new Map<string, number>()
  for (const s of SONGS) for (const sub of s.subs) counts.set(sub, (counts.get(sub) ?? 0) + 1)
  return [...counts.entries()]
    .filter(([, n]) => n > 8)
    .map(([sub, count]) => ({ sub, label: listLabel(sub), language: sub.split(':')[0], count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
})()

export function splitArtists(artist: string): string[] {
  return artist
    .split(/,| & | x | X | vs\.? /)
    .map((a) => a.trim())
    .filter(Boolean)
}

const artistCountByLang = new Map<string, Map<string, number>>()
for (const s of SONGS) {
  const bucket = artistCountByLang.get(s.language) ?? new Map<string, number>()
  for (const name of splitArtists(s.artist)) bucket.set(name, (bucket.get(name) ?? 0) + 1)
  artistCountByLang.set(s.language, bucket)
}

/** Artists ranked for exactly the languages in the room. */
export function artistsFor(languages: string[], limit = 80): string[] {
  const totals = new Map<string, number>()
  for (const lang of languages) {
    for (const [name, count] of artistCountByLang.get(lang) ?? []) {
      totals.set(name, (totals.get(name) ?? 0) + count)
    }
  }
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([name]) => name)
}

/* ------------------------------------------------------------------ */
/*  Set building                                                       */
/* ------------------------------------------------------------------ */

const VIBE_ENERGY: Record<VibeId, number> = { bangers: 8.6, warmup: 4.4, peak: 7.2, winddown: 3.2 }
const CROWD_ADJ: Record<CrowdId, number> = { small: -0.6, medium: 0, large: 0.6 }

function energyCurve(vibe: VibeId, crowd: CrowdId, t: number): number {
  const base = VIBE_ENERGY[vibe] + CROWD_ADJ[crowd]
  if (vibe === 'bangers') return base + Math.sin(t * Math.PI * 2) * 0.25
  if (vibe === 'warmup') return base + 1.7 * Math.min(1, t * 1.25) + Math.sin(t * Math.PI) * 0.2
  if (vibe === 'winddown') return base + 2.4 * (1 - t) ** 1.3
  // peak: quick build, long high plateau, small ease at the end
  const build = Math.min(1, t / 0.22) * 1.1
  const ease = t > 0.86 ? ((t - 0.86) / 0.14) * 1.4 : 0
  return base + build - ease
}

function primaryArtist(song: Song) {
  return splitArtists(song.artist)[0] ?? ''
}

function matchesArtist(song: Song, artists: string[]) {
  if (!artists.length) return false
  const names = splitArtists(song.artist).map((n) => n.toLowerCase())
  return artists.some((a) => names.includes(a.toLowerCase()))
}

function weightedPick<T>(items: T[], weights: number[]): T {
  const total = weights.reduce((a, b) => a + Math.max(0.01, b), 0)
  let r = Math.random() * total
  for (let i = 0; i < items.length; i++) {
    r -= Math.max(0.01, weights[i])
    if (r <= 0) return items[i]
  }
  return items[items.length - 1]
}

export interface BuildOptions {
  size?: number
  excludeIds?: Set<string>
  bannedIds?: Set<string>
  /** used by the preview / save path */
  seedSet?: string[]
}

export function poolFor(answers: Answers, opts: BuildOptions = {}): Song[] {
  const langs = new Set(answers.languages.length ? answers.languages : AVAILABLE_LANGUAGES.map((l) => l.id))
  const subs = answers.subs.filter((s) => langs.has(s.split(':')[0]))
  const banned = opts.bannedIds
  const notBanned = (s: Song) => !banned || !banned.has(s.id)
  let pool = SONGS.filter(
    (s) => notBanned(s) && langs.has(s.language) && (subs.length ? s.subs.some((x) => subs.includes(x)) : true),
  )
  if (subs.length && pool.length < Math.min(opts.size ?? 30, 8)) {
    pool = SONGS.filter((s) => notBanned(s) && langs.has(s.language))
  }
  if (!pool.length) {
    pool = SONGS.filter((s) => langs.has(s.language))
  }
  if (!pool.length) pool = SONGS.slice()
  return pool
}

export function buildSet(answers: Answers, opts: BuildOptions = {}): SetItem[] {
  const size = opts.size ?? 30
  const pool = poolFor(answers, { size, bannedIds: opts.bannedIds })
  const exclude = opts.excludeIds ?? new Set<string>()
  const used = new Set<string>()
  const picked: Song[] = []
  const recentArtists: string[] = []
  const recentLangs: string[] = []
  const langCount = new Map<string, number>()
  const selectedArtists = answers.artists

  const fresh = pool.filter((s) => !exclude.has(s.id))
  const source = fresh.length >= size ? fresh : pool

  for (let i = 0; i < size; i++) {
    const t = size === 1 ? 0.5 : i / (size - 1)
    const desired = energyCurve(answers.time, answers.crowd, t)
    const candidates = source.filter((s) => !used.has(s.id))
    if (!candidates.length) break

    const scored = candidates.map((song) => {
      let score = -Math.abs(song.energy - desired) * 2.3
      score += (Math.random() - 0.5) * 2.6
      if (matchesArtist(song, selectedArtists)) score += 6
      const pa = primaryArtist(song)
      if (recentArtists.slice(-2).includes(pa)) score -= 9
      const lc = langCount.get(song.language) ?? 0
      if (lc > size / Math.max(1, answers.languages.length) + 3) score -= 3.5
      if (recentLangs.slice(-2).every((l) => l === song.language)) score -= 4
      if (song.energy >= 8.5 && answers.time !== 'bangers') score -= 1.2
      // gently favour newer cuts, but never punish classics
      if (song.era === 'pre2010' && answers.time !== 'winddown' && Math.random() < 0.35) score -= 1
      return score
    })

    const topIdx = scored
      .map((score, idx) => ({ score, idx }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
    const choice = weightedPick(
      topIdx.map((x) => x.idx),
      topIdx.map((x) => Math.exp((x.score - topIdx[0].score) / 1.4)),
    )
    const song = candidates[choice]
    picked.push(song)
    used.add(song.id)
    recentArtists.push(primaryArtist(song))
    recentLangs.push(song.language)
    langCount.set(song.language, (langCount.get(song.language) ?? 0) + 1)
  }

  return picked.map(toSetItem)
}

export function toSetItem(song: Song): SetItem {
  let start = song.entry
  let end = song.exit ?? song.duration
  // Defensive: never queue a fragment too short to feel like a song.
  if (!Number.isFinite(end) || end - start < 20 || start >= end) {
    start = 0
    end = song.duration
  }
  return { song, start, end }
}

export function setDuration(items: SetItem[]): number {
  return items.reduce((sum, item) => sum + Math.max(0, item.end - item.start), 0)
}

export function setFromIds(ids: string[]): SetItem[] {
  return ids.map((id) => SONG_BY_ID.get(id)).filter((s): s is Song => !!s).map(toSetItem)
}

export function searchCatalog(queryText: string, bannedIds?: Set<string>, max = 25): Song[] {
  const q = queryText.trim().toLowerCase()
  if (!q) return []
  const matches: Song[] = []
  for (const s of SONGS) {
    if (bannedIds?.has(s.id)) continue
    if (s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q)) {
      matches.push(s)
      if (matches.length >= max) break
    }
  }
  return matches
}

export function setTitle(answers: Answers): string {
  const vibe = VIBES.find((v) => v.id === answers.time)?.label ?? 'Party'
  const crowd = CROWDS.find((c) => c.id === answers.crowd)?.label ?? ''
  const langs = answers.languages.slice(0, 2).map(shortLanguageLabel).join(' + ')
  const artist = answers.artists.length
    ? answers.artists.length === 1
      ? answers.artists[0]
      : `${answers.artists.length} artists`
    : ''
  return [vibe, crowd ? `${crowd} people` : '', langs, artist].filter(Boolean).join(' · ')
}

export function defaultAnswers(): Answers {
  const langs = AVAILABLE_LANGUAGES.slice(0, 2).map((l) => l.id)
  return { languages: langs, subs: [], time: 'peak', crowd: 'medium', artists: [] }
}
