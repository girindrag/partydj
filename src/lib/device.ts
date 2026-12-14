export function detectTv(): boolean {
  if (typeof navigator === 'undefined') return false
  if (typeof location !== 'undefined') {
    if (location.hostname === 'appassets.androidplatform.net') return true
    try {
      if (new URLSearchParams(location.search).get('tv') === '1') return true
    } catch {
      /* noop */
    }
  }
  const ua = navigator.userAgent
  if (/\b(Android TV|GoogleTV|Google TV|AFT|BRAVIA|Web0S|Tizen|SmartTV|Smart-TV|HbbTV|NetCast|CrKey|TV)\b/i.test(ua)) {
    return true
  }
  return false
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  )
}
