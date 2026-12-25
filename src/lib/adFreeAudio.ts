import type { Song } from '../types'

export interface ResolvedAudio {
  url: string
  source: 'studio' | 'invidious'
  duration?: number
}

const AUDIO_CACHE = new Map<string, ResolvedAudio | null>()
const SPONSOR_CACHE = new Map<string, Array<[number, number]>>()

const DEFAULT_INVIDIOUS_HOSTS = [
  'https://yt.chocolatemoo53.com',
]
let discoveredHosts: string[] | null = null
let discoveryPromise: Promise<string[]> | null = null

const FORBIDDEN_RE = /\b(karaoke|cover|tribute|instrumental|ringtone|8d|lofi|lo-fi|slowed|reverb|piano version|acoustic version|unplugged|remix by)\b/i
const NOISE_WORD = new Set([
  'the', 'a', 'an', 'of', 'to', 'in', 'on', 'for', 'and', 'with', 'from', 'by',
  'song', 'video', 'official', 'full', 'audio', 'lyrical', 'lyrics', 'hd', '4k', '8k',
  'new', 'latest', 'hit', 'dj', 'ft', 'feat', 'music', 'track', 'film',
])

function decodeHtml(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
}

function normWords(text: string): string[] {
  const cleaned = decodeHtml(text)
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
  return cleaned
    .split(/\s+/)
    .filter((w) => w.length > 1 && !NOISE_WORD.has(w))
}

function cleanQuery(song: Song): string {
  let title = song.title
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/\b(official|video|song|full|hd|4k|8k|lyrical)\b/gi, ' ')
    .replace(/^[#@]+/, '')
    .replace(/\s+/g, ' ')
    .trim()
  // Handle "Artist - Title" strings cleanly
  if (title.includes(' - ')) {
    const parts = title.split(' - ').map((s) => s.trim()).filter(Boolean)
    if (parts.length >= 2) title = parts[parts.length - 1]
  }
  const primaryArtist = song.artist.split(/[,&]/)[0]?.replace(/\b(official|records|music|entertainment)\b/gi, '').trim() ?? ''
  return `${title} ${primaryArtist}`.trim()
}

async function fetchJsonWithTimeout<T>(url: string, ms: number): Promise<T | null> {
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), ms)
  try {
    const res = await fetch(url, { signal: ctrl.signal })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  } finally {
    window.clearTimeout(timer)
  }
}

interface SaavnResult {
  name?: string
  duration?: number
  artists?: { primary?: Array<{ name?: string }> }
  downloadUrl?: Array<{ quality?: string; url?: string }>
}

async function resolveFromStudioApi(song: Song): Promise<ResolvedAudio | null> {
  const query = cleanQuery(song)
  if (!query) return null
  const url = `https://saavn.sumit.co/api/search/songs?limit=6&query=${encodeURIComponent(query)}`
  const json = await fetchJsonWithTimeout<{ success?: boolean; data?: { results?: SaavnResult[] } }>(url, 3200)
  const results = json?.data?.results
  if (!results?.length) return null

  const wantWords = new Set(normWords(song.title))
  if (!wantWords.size) return null
  const songAllowForbidden = FORBIDDEN_RE.test(song.title)
  const artistWords = new Set(normWords(song.artist))

  for (const r of results) {
    const rawName = decodeHtml(r.name ?? '')
    if (!rawName) continue
    if (!songAllowForbidden && FORBIDDEN_RE.test(rawName)) continue
    const gotWords = new Set(normWords(rawName))
    if (!gotWords.size) continue

    let common = 0
    for (const w of wantWords) if (gotWords.has(w)) common++
    const needed = wantWords.size === 1 ? 1 : Math.min(2, wantWords.size)
    if (common < needed) continue
    if (wantWords.size === 1 && artistWords.size > 0) {
      const rArtists = new Set(normWords((r.artists?.primary ?? []).map((a) => a.name ?? '').join(' ')))
      let artistHit = false
      for (const a of artistWords) if (rArtists.has(a)) { artistHit = true; break }
      if (!artistHit) continue
    }

    const dur = Number(r.duration ?? 0)
    if (dur > 0 && dur < 75) continue

    const bestUrl = r.downloadUrl?.[r.downloadUrl.length - 1]?.url
    if (bestUrl && bestUrl.startsWith('https://')) {
      return { url: bestUrl, source: 'studio', duration: dur || undefined }
    }
  }
  return null
}

async function getInvidiousHosts(): Promise<string[]> {
  if (discoveredHosts) return discoveredHosts
  if (!discoveryPromise) {
    discoveryPromise = fetchJsonWithTimeout<Array<[string, { type?: string; api?: boolean; uri?: string }]>>(
      'https://api.invidious.io/instances.json?sort_by=type,users',
      2600,
    ).then((rows) => {
      const out = new Set<string>(DEFAULT_INVIDIOUS_HOSTS)
      if (Array.isArray(rows)) {
        for (const row of rows.slice(0, 8)) {
          if (Array.isArray(row) && row[1]?.type === 'https' && row[1]?.api) {
            const uri = (row[1].uri || `https://${row[0]}`).replace(/\/+$/, '')
            if (!uri.includes('.ygg') && !uri.includes('inv-ygg')) out.add(uri)
          }
        }
      }
      discoveredHosts = Array.from(out).slice(0, 4)
      return discoveredHosts
    })
  }
  return discoveryPromise
}

async function resolveFromInvidious(videoId: string): Promise<ResolvedAudio | null> {
  if (!videoId) return null
  const hosts = await getInvidiousHosts()
  for (const host of hosts.slice(0, 2)) {
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => ctrl.abort(), 3200)
    try {
      const streamUrl = `${host}/latest_version?id=${encodeURIComponent(videoId)}&itag=140&local=true`
      const res = await fetch(streamUrl, {
        method: 'GET',
        headers: { Range: 'bytes=0-64' },
        signal: ctrl.signal,
      })
      window.clearTimeout(timer)
      if (res.status === 200 || res.status === 206) {
        const ct = (res.headers.get('content-type') || '').toLowerCase()
        if (ct.includes('audio') || ct.includes('mp4') || ct.includes('octet-stream')) {
          return { url: streamUrl, source: 'invidious' }
        }
      }
    } catch {
      window.clearTimeout(timer)
    }
  }
  return null
}

/**
 * Resolves an ad-free direct audio stream via third-party APIs (Studio audio / Invidious)
 * so songs stream cleanly without YouTube ad-player interruptions.
 */
export async function resolveAdFreeAudio(song: Song): Promise<ResolvedAudio | null> {
  if (AUDIO_CACHE.has(song.id)) {
    return AUDIO_CACHE.get(song.id) ?? null
  }
  const studio = await resolveFromStudioApi(song)
  if (studio) {
    AUDIO_CACHE.set(song.id, studio)
    return studio
  }
  const vid = song.yt[0]
  const inv = vid ? await resolveFromInvidious(vid) : null
  AUDIO_CACHE.set(song.id, inv)
  return inv
}

export function markAdFreeAudioFailed(songId: string) {
  AUDIO_CACHE.set(songId, null)
}

interface SponsorSegment {
  segment?: [number, number]
}

/** Fetches SponsorBlock timestamps (`intro`, `outro`, `sponsor`, `music_offtopic`) for YouTube fallback. */
export async function fetchSponsorSegments(videoId: string): Promise<Array<[number, number]>> {
  if (!videoId) return []
  if (SPONSOR_CACHE.has(videoId)) return SPONSOR_CACHE.get(videoId) ?? []
  const cats = encodeURIComponent(JSON.stringify(['sponsor', 'selfpromo', 'interaction', 'intro', 'outro', 'music_offtopic']))
  const url = `https://sponsor.ajay.app/api/skipSegments?videoID=${encodeURIComponent(videoId)}&categories=${cats}`
  const rows = await fetchJsonWithTimeout<SponsorSegment[]>(url, 2200)
  const segs: Array<[number, number]> = Array.isArray(rows)
    ? rows
        .map((r) => r.segment)
        .filter((s): s is [number, number] => Array.isArray(s) && s.length === 2 && s[1] > s[0])
    : []
  SPONSOR_CACHE.set(videoId, segs)
  return segs
}
