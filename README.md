# Party DJ — the room, read.

A party-set PWA in the spirit of [NAUX](https://www.naux.party): tell it the room
(languages, vibe, crowd, artists) and it builds a 30-song set of Hindi / Punjabi /
Bollywood / regional party songs, **starting every track at its hook** and
**crossfading into the next**.

Built as an installable PWA: full-screen home-screen app, offline app shell, saved
sets, lock-screen controls, and screen wake-lock while the set plays.

---

## Run it right now

The production build is already in `dist/`. Serve it locally (PWA needs
`localhost`/HTTPS, not `file://`):

```bash
cd party-dj
./serve.sh            # http://localhost:4173
# or: python3 -m http.server 4173 --directory dist
```

Open **http://localhost:4173** and tap **Build the set**.

To try it on your phone (same Wi-Fi): open `http://<your-mac-ip>:4173`.
Install/offline needs HTTPS or localhost — for a phone install, deploy it (below).

## Develop

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm build      # typecheck + production PWA build into dist/
pnpm preview    # serve the production build
```

Requires Node 20+. If `vite build` complains about a native Rollup binary, use an
official Node build rather than a hardened/embedded runtime.

## Deploy

`dist/` is a static site. Drop it on Netlify, Vercel, Cloudflare Pages, GitHub
Pages, or any static host over HTTPS. No server, no API keys, no database.
`serve.sh` is only for local testing.

---

## Devices & input

One build adapts from a 320px phone to a 4K TV. There is no separate app to install.

| Device | Layout | Install |
| --- | --- | --- |
| Phone | portrait + landscape player, safe-area aware | iOS: Share → **Add to Home Screen**; Android/Chrome: **Install app** |
| Tablet | portrait + landscape, larger controls | same as phone |
| Desktop | two-column player, keyboard shortcuts | Chrome/Edge **Install** |
| Android TV / Google TV | 10-foot layout at 720p, 1080p and 4K | no Chrome PWA install — use a TV browser or a WebView wrapper |

**Input**

- Touch and mouse as normal.
- Keyboard: `Space` play/pause, `Shift + ←/→` previous/next, `F` fullscreen.
- TV remote: arrows move focus between controls, `OK`/Enter selects, Back/Escape closes a sheet.
- Add `?tv=1` to the URL to force the TV treatment (larger type, D-pad entry point) on any device.

For a TV, open the app in a sideloaded browser (TV Bro, Puffin TV) at
`http://<your-mac-ip>:4173` on the same Wi-Fi, or deploy it over HTTPS. Android TV
has no Chrome/WebAPK install, so a home-screen icon needs an Android TV WebView
wrapper — or just cast/mirror from a laptop.

## What it does

**Onboarding** — pick languages (2,121 songs across 12 languages / 26 lists),
where the night is (only bangers / warming up / peak / winding down), crowd size
(4–6 / 10–20 / 20+), and optionally lock in artists. The builder scores songs
against an energy curve for that vibe, mixes languages, spaces artists, avoids
recent repeats, and cuts a 30-song set.

**Player**
- Every song starts at its curated hook (`entry_sec` → `exit_sec`).
- Two hidden YouTube decks; a 6-second volume crossfade between them.
- Pause / skip / previous, drag the scrubber, **Play full**, volume.
- “Change the vibe” rebuilds the set for the same room.
- Queue sheet, up-next cards, set progress, end-of-set screen.
- Lock-screen controls (Media Session API) and screen wake-lock.
- Offline-aware: the app shell, library, and saved sets work offline; audio
  resumes when the connection returns.

**PWA**
- `manifest.webmanifest` — standalone, portrait, lime-on-ink theme, app shortcuts.
- Workbox service worker precaches the app shell, fonts, icons, and library;
  artwork is cached stale-while-revalidate.
- Custom install prompt (native `beforeinstallprompt` + iOS instructions).
- Update prompt when a new build is available.

## Music and data — read this

- Song metadata, hook timestamps, and alternate YouTube IDs were seeded from
  **NAUX’s public catalog** (naux.party) for this personal build. The app is not
  affiliated with NAUX and does not call its API at runtime — the library is
  bundled in `src/data/songs.json`.
- **Audio is streamed from YouTube** through the official IFrame API. Party DJ only
  tells the player where to start, when to stop, and how loud to be. YouTube’s
  Terms of Service govern that playback.
- If you plan to publish this, replace the bundled catalog with your own licensed
  music metadata and review YouTube’s embedding terms. The seed data is easy to
  swap: `src/data/songs.json` follows the `Song` type in `src/types.ts`.
- Some uploads are region-blocked or embedding-disabled. The engine tries each
  song’s alternate video IDs, then skips with a toast instead of stalling.

## Playback availability (important)

Real-browser (Brave) testing showed that a large share of official Indian music uploads
return **YouTube error 150** — “playback on other websites has been disabled by the
video owner.” The player tries every alternate video ID for a song and only skips if
all of them are blocked. You will occasionally see a song skip with a short toast.

This is a rights-holder setting, not an app bug: serving the identical page over
HTTPS/localhost did not change it. Guaranteed playback needs a licensed source or a
preview API. The engine is isolated in `src/lib/engine.ts` so that swap stays contained.

## Why YouTube instead of bundled audio

Real party sets need full, official songs. Bundling audio is a licensing problem
and 30-second previews are not a party. YouTube gives official versions and the
existing NAUX-style hook/exit metadata maps cleanly onto it. The trade-off is that
playback needs internet (the PWA shell and everything else does not).

## Rebrand in one place

- Wordmark/tagline: `src/screens/Splash.tsx`
- Colours and type: `:root` in `src/styles.css` (`--lime`, `--ink`)
- App name/theme/shortcuts: `vite.config.ts` → `manifest`
- Icons: regenerate `public/icons/*.png` (lime square + “B.” mark)
- Page title/meta: `index.html`

## Structure

```
src/
  App.tsx               screen state machine, set lifecycle, sheets, install
  screens/              Splash, Builder, Building, Ready, Player, Ended, Lists
  components/           Artwork, Sheet, icons, vibe/sets/install sheets
  hooks/usePlayer.ts    React binding for the engine + Media Session + wake lock
  lib/engine.ts         two-deck YouTube engine, crossfade, cut logic, errors
  lib/catalog.ts        library, languages, lists, energy-curve set builder
  lib/storage.ts        saved sets, answers, resume, volume (localStorage)
  data/songs.json       2,121 songs with hooks + YouTube IDs
public/fonts/           self-hosted Anton + Inter (offline)
scripts/build_library.py  catalog curation / de-dupe (needs raw harvest dumps)
```

## Known limits

- Audio needs the internet (YouTube).
- Installed iOS apps fall back to a single-deck fade instead of a true crossfade
  because iOS restricts simultaneous video playback.
- Screen wake-lock and Media Session are best-effort, browser-dependent.
- Playback in a headless/automated browser is not representative; test audio in a
  real desktop browser.

---

Inspired by NAUX. Rebuilt from scratch as a PWA — not affiliated with it.
