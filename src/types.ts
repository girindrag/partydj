export type VibeId = 'bangers' | 'warmup' | 'peak' | 'winddown'
export type CrowdId = 'small' | 'medium' | 'large'

export interface Song {
  id: string
  title: string
  artist: string
  yt: string[]
  entry: number
  exit: number | null
  duration: number
  language: string
  subs: string[]
  energy: number
  era: string
  style: string
  hue: number
}

export interface Answers {
  languages: string[]
  subs: string[]
  time: VibeId
  crowd: CrowdId
  artists: string[]
}

export interface SetItem {
  song: Song
  start: number
  end: number
}

export interface SavedSet {
  id: string
  name: string
  createdAt: number
  answers: Answers
  songs: string[]
}

export type Screen = 'splash' | 'build' | 'building' | 'ready' | 'player' | 'ended' | 'lists' | 'admin'

export interface Option<T extends string> {
  id: T
  label: string
  hint: string
}
