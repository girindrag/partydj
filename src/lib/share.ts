import type { Answers } from '../types'

export function encodeAnswers(a: Answers): string {
  const bytes = new TextEncoder().encode(JSON.stringify(a))
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeAnswers(s: string): Answers | null {
  try {
    const normalized = s.replace(/-/g, '+').replace(/_/g, '/')
    const bin = atob(normalized)
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Answers
    if (!parsed || !Array.isArray(parsed.languages) || !parsed.languages.length) return null
    return {
      languages: parsed.languages,
      subs: Array.isArray(parsed.subs) ? parsed.subs : [],
      time: parsed.time ?? 'peak',
      crowd: parsed.crowd ?? 'medium',
      artists: Array.isArray(parsed.artists) ? parsed.artists : [],
    }
  } catch {
    return null
  }
}

export function shareUrl(a: Answers): string {
  return `${location.origin}${location.pathname}?s=${encodeAnswers(a)}`
}
