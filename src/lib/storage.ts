import type { Answers, MemberData, SavedSet } from '../types'

const PREFIX = 'partydj.v1.'
const K = {
  answers: PREFIX + 'answers',
  sets: PREFIX + 'sets',
  history: PREFIX + 'history',
  resume: PREFIX + 'resume',
  volume: PREFIX + 'volume',
  installed: PREFIX + 'installed',
  freePlays: PREFIX + 'free_plays',
  loginPromptSeen: PREFIX + 'login_prompt_seen',
  memberData: PREFIX + 'member_data',
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* private mode / quota */
  }
}

export function loadAnswers(fallback: Answers): Answers {
  const v = read<Answers | null>(K.answers, null)
  if (!v || !Array.isArray(v.languages) || !v.languages.length) return fallback
  return {
    languages: v.languages,
    subs: Array.isArray(v.subs) ? v.subs : [],
    time: v.time ?? fallback.time,
    crowd: v.crowd ?? fallback.crowd,
    artists: Array.isArray(v.artists) ? v.artists : [],
  }
}

export function saveAnswers(a: Answers) {
  write(K.answers, a)
}

export function getSavedSets(): SavedSet[] {
  return read<SavedSet[]>(K.sets, []).sort((a, b) => b.createdAt - a.createdAt)
}

export function addSavedSet(s: SavedSet): SavedSet[] {
  const sets = getSavedSets().filter((x) => x.id !== s.id)
  sets.unshift(s)
  write(K.sets, sets.slice(0, 30))
  return getSavedSets()
}

export function removeSavedSet(id: string): SavedSet[] {
  const sets = getSavedSets().filter((x) => x.id !== id)
  write(K.sets, sets)
  return sets
}

export function getHistory(): string[] {
  return read<string[]>(K.history, [])
}

export function pushHistory(ids: string[]) {
  const merged = [...ids, ...getHistory().filter((id) => !ids.includes(id))]
  write(K.history, merged.slice(0, 400))
}

export interface ResumeState {
  answers: Answers
  ids: string[]
  index: number
  title: string
  at: number
}

export function getResume(): ResumeState | null {
  const v = read<ResumeState | null>(K.resume, null)
  if (!v || !Array.isArray(v.ids) || v.ids.length < 2) return null
  return v
}

export function saveResume(r: ResumeState) {
  write(K.resume, r)
}

export function clearResume() {
  try {
    localStorage.removeItem(K.resume)
  } catch {
    /* noop */
  }
}

export function loadVolume(): number {
  const v = read<number>(K.volume, 82)
  return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 82
}

export function saveVolume(v: number) {
  write(K.volume, v)
}

export function hasInstalledFlag(): boolean {
  return read<boolean>(K.installed, false)
}

export function setInstalledFlag() {
  write(K.installed, true)
}

export function getFreePlaysUsed(): number {
  const n = read<number>(K.freePlays, 0)
  return Number.isFinite(n) && n > 0 ? n : 0
}

export function incrementFreePlays(): number {
  const next = getFreePlaysUsed() + 1
  write(K.freePlays, next)
  return next
}

export function hasSeenLoginPrompt(): boolean {
  return read<boolean>(K.loginPromptSeen, false)
}

export function markLoginPromptSeen() {
  write(K.loginPromptSeen, true)
}

export function defaultMemberData(): MemberData {
  return {
    favorites: [],
    banned: [],
    savedSets: [],
    partyHistory: [],
    theme: 'obsidian',
    crossfadeSec: 6,
    hookLengthSec: 55,
  }
}

export function loadMemberData(): MemberData {
  const def = defaultMemberData()
  const v = read<Partial<MemberData> | null>(K.memberData, null)
  if (!v) return def
  return {
    favorites: Array.isArray(v.favorites) ? v.favorites : [],
    banned: Array.isArray(v.banned) ? v.banned : [],
    savedSets: Array.isArray(v.savedSets) ? v.savedSets : [],
    partyHistory: Array.isArray(v.partyHistory) ? v.partyHistory : [],
    theme: v.theme === 'gold' || v.theme === 'crimson' || v.theme === 'ice' ? v.theme : 'obsidian',
    crossfadeSec: v.crossfadeSec === 2 || v.crossfadeSec === 10 || v.crossfadeSec === 12 ? v.crossfadeSec : 6,
    hookLengthSec: v.hookLengthSec === 35 || v.hookLengthSec === 90 ? v.hookLengthSec : 55,
  }
}

export function saveMemberDataLocal(data: MemberData) {
  write(K.memberData, data)
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)
}
