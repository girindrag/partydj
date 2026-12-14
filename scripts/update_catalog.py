#!/usr/bin/env python3
"""Auto-updates src/data/songs.json with popular, embeddable latest YouTube songs
across all catalog languages.

Requirements:
  - yt-dlp (CLI binary on PATH or specified via --yt-dlp)
  - Python 3.9+

Usage:
  python3 scripts/update_catalog.py --per-lang 3
  python3 scripts/update_catalog.py --per-lang 5 --languages maithili,hindi --dry-run
"""
from __future__ import annotations

import argparse
import concurrent.futures
import datetime as dt
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.request
from typing import Any

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SONGS_PATH = os.path.join(ROOT, "src", "data", "songs.json")

YEAR = dt.datetime.now().year
PREV_YEAR = YEAR - 1

# Every catalog language, its YouTube search queries for popular/latest hits,
# default sub-genre tag, base energy, and style.
LANGUAGE_SPECS: dict[str, dict[str, Any]] = {
    "hindi": {
        "queries": [
            f"latest hindi bollywood party hit song {YEAR} official video",
            f"trending hindi dance hit song {PREV_YEAR} {YEAR}",
        ],
        "sub": "hindi:dance",
        "energy": 8.0,
        "style": "film",
        "min_views": 500_000,
    },
    "punjabi": {
        "queries": [
            f"latest punjabi hit party song {YEAR} official video",
            f"trending punjabi song {PREV_YEAR} {YEAR} diljit karan aujla ap dhillon",
        ],
        "sub": "punjabi:party",
        "energy": 8.2,
        "style": "pop",
        "min_views": 500_000,
    },
    "english": {
        "queries": [
            f"top trending english pop dance hit {YEAR} official music video",
            f"popular english party club song {PREV_YEAR} {YEAR}",
        ],
        "sub": "english:pop",
        "energy": 7.8,
        "style": "pop",
        "min_views": 500_000,
    },
    "tamil": {
        "queries": [
            f"latest tamil hit kuthu dance song {YEAR} official video",
            f"trending tamil song {PREV_YEAR} {YEAR} anirudh",
        ],
        "sub": "tamil:kuthu",
        "energy": 8.1,
        "style": "film",
        "min_views": 300_000,
    },
    "telugu": {
        "queries": [
            f"latest telugu hit mass dance song {YEAR} official video",
            f"trending telugu song {PREV_YEAR} {YEAR} lyrical video",
        ],
        "sub": "telugu:mass",
        "energy": 8.0,
        "style": "film",
        "min_views": 300_000,
    },
    "marathi": {
        "queries": [
            f"latest marathi dj party hit song {YEAR} official video",
            f"trending marathi dance song {PREV_YEAR} {YEAR}",
        ],
        "sub": "marathi:party",
        "energy": 8.0,
        "style": "pop",
        "min_views": 100_000,
    },
    "haryanvi": {
        "queries": [
            f"latest haryanvi dj hit song {YEAR} official video",
            f"trending haryanvi party song {PREV_YEAR} {YEAR}",
        ],
        "sub": "haryanvi:party",
        "energy": 8.2,
        "style": "pop",
        "min_views": 200_000,
    },
    "bhojpuri": {
        "queries": [
            f"latest bhojpuri dj party hit song {YEAR} official video",
            f"trending bhojpuri song {PREV_YEAR} {YEAR} pawan singh khesari",
        ],
        "sub": "bhojpuri:party",
        "energy": 8.1,
        "style": "pop",
        "min_views": 300_000,
    },
    "gujarati": {
        "queries": [
            f"latest gujarati garba dandiya hit song {YEAR} official video",
            f"trending gujarati party song {PREV_YEAR} {YEAR}",
        ],
        "sub": "gujarati:garba",
        "energy": 8.0,
        "style": "folk",
        "min_views": 100_000,
    },
    "rajasthani": {
        "queries": [
            f"latest rajasthani marwadi dj hit song {YEAR} official video",
            f"trending rajasthani folk dance song {PREV_YEAR} {YEAR}",
        ],
        "sub": "rajasthani:party",
        "energy": 7.9,
        "style": "folk",
        "min_views": 100_000,
    },
    "maithili": {
        "queries": [
            f"latest maithili dj party hit song {YEAR} official video",
            f"trending maithili hit song {PREV_YEAR} {YEAR} vikash jha sannu kumar maithili thakur",
        ],
        "sub": "maithili:party",
        "energy": 7.9,
        "style": "pop",
        "min_views": 25_000,
    },
    "malayalam": {
        "queries": [
            f"latest malayalam hit party dance song {YEAR} official video",
            f"trending malayalam song {PREV_YEAR} {YEAR}",
        ],
        "sub": "malayalam:party",
        "energy": 7.8,
        "style": "film",
        "min_views": 150_000,
    },
}

JUNK_TITLE_RE = re.compile(
    r"\b(jukebox|mashup|nonstop|non-stop|full\s*album|playlist|1\s*hour|30\s*min|"
    r"shorts?|teaser|trailer|reaction|interview|podcast|news|making\s*of|behind\s*the\s*scenes|"
    r"status\s*video|whatsapp\s*status|ringtone|8d\s*audio|slowed\s*\+?\s*reverb|lofi)\b",
    re.IGNORECASE,
)

ALL_REGIONAL_TOKENS = {
    "hindi", "punjabi", "tamil", "telugu", "marathi", "haryanvi", "bhojpuri",
    "gujarati", "rajasthani", "marwadi", "maithili", "malayalam", "kannada",
    "odia", "oriya", "bengali", "bangla", "assamese", "khortha", "magahi",
    "nagpuri", "chhattisgarhi", "sambalpuri",
}

POSITIVE_LANG_RE: dict[str, re.Pattern[str]] = {
    "tamil": re.compile(r"[\u0B80-\u0BFF]|\b(tamil|kuthu|kollywood|anirudh|yuvan|saiabhyankkar|gv\s*prakash|saregama\s*tamil|think\s*music)\b", re.IGNORECASE),
    "telugu": re.compile(r"[\u0C00-\u0C7F]|\b(telugu|tollywood|thaman|devi\s*sri\s*prasad|saregama\s*telugu|tips\s*telugu|aditya\s*music|t-series\s*telugu)\b", re.IGNORECASE),
    "marathi": re.compile(r"\b(marathi|lavani|zingaat|koli|ajay[- ]atul|zee\s*music\s*marathi|saregama\s*marathi|everest\s*marathi)\b", re.IGNORECASE),
    "haryanvi": re.compile(r"\b(haryanvi|sapna\s*choudhary|renuka\s*panwar|khasa\s*aala|masoom\s*sharma|raju\s*punjabi|gulzar\s*chhaniwala|pranjal\s*dahiya|ruchika\s*jangid|raj\s*mawar|vats|sonotek|white\s*hill\s*dhaakad)\b", re.IGNORECASE),
    "bhojpuri": re.compile(r"\b(bhojpuri|pawan\s*singh|khesari|nirahua|shilpi\s*raj|neelkamal|arvind\s*akela|ritesh\s*pandey|saregama\s*hum\s*bhojpuri|wave\s*music|hamar\s*bhojpuri|aadishakti|drs)\b", re.IGNORECASE),
    "gujarati": re.compile(r"[\u0A80-\u0AFF]|\b(gujarati|garba|dandiya|gujju|kirtidan|kinjal\s*dave|geeta\s*rabari|jignesh|aditya\s*gadhvi|falguni\s*pathak|osman\s*mir|umesh\s*barot|rakesh\s*barot|saregama\s*gujarati|sur\s*sagar)\b", re.IGNORECASE),
    "rajasthani": re.compile(r"\b(rajasthani|marwadi|ghoomar|kalbeliya|kapil\s*jangid|geeta\s*goswami|prakash\s*mali|mame\s*khan|swaroop\s*khan|veena\s*music|rdc\s*rajasthani)\b", re.IGNORECASE),
    "maithili": re.compile(r"\b(maithili|mithila|vikash\s*jha|sannu\s*kumar|maithili\s*thakur|kunj\s*bihari|madhav\s*rai|pooja\s*mishra|sneha\s*jha)\b", re.IGNORECASE),
    "malayalam": re.compile(r"[\u0D00-\u0D7F]|\b(malayalam|mollywood|sushin|vishnu\s*vijay|vineeth\s*sreenivasan|narivetta|saregama\s*malayalam|muzic247|manorama\s*music)\b", re.IGNORECASE),
    "punjabi": re.compile(r"[\u0A00-\u0A7F]|\b(punjabi|diljit|karan\s*aujla|ap\s*dhillon|sidhu\s*moose|shubh|ammy\s*virk|gippy|guru\s*randhawa|speed\s*records|white\s*hill|apna\s*punjab|rehaan)\b", re.IGNORECASE),
}

LANG_ALIASES: dict[str, set[str]] = {
    "rajasthani": {"rajasthani", "marwadi"},
}


def matches_language(lang: str, raw_title: str, channel: str) -> bool:
    hay = f"{raw_title} {channel}".lower()
    allowed = LANG_ALIASES.get(lang, {lang})
    # Reject if another explicit Indian regional language name appears in title or channel
    for tok in ALL_REGIONAL_TOKENS:
        if tok in allowed:
            continue
        if re.search(rf"\b{re.escape(tok)}\b", hay):
            return False
    if lang == "english":
        if re.search(r"[\u0900-\u0D7F]", hay) or re.search(r"\bbollywood\b", hay):
            return False
        return True
    pos_re = POSITIVE_LANG_RE.get(lang)
    if pos_re:
        return bool(pos_re.search(f"{raw_title} {channel}"))
    return True

BRACKET_TAG_RE = re.compile(
    r"[\(\[][^)\]]*(official|video|audio|lyrical|full\s*song|hd|4k|dj\s*song|new\s*song|202\d)[^)\]]*[\)\]]",
    re.IGNORECASE,
)


def find_yt_dlp(explicit: str | None) -> str:
    if explicit:
        return explicit
    for candidate in ("yt-dlp", "/opt/homebrew/bin/yt-dlp", "/usr/local/bin/yt-dlp"):
        found = shutil.which(candidate)
        if found:
            return found
    raise FileNotFoundError("yt-dlp not found. Install it with `brew install yt-dlp` or `pip install yt-dlp`.")


def clean_title_and_artist(raw_title: str, channel: str) -> tuple[str, str]:
    text = raw_title.strip()
    text = re.sub(r"^#(video|new|song|trending|viral)\s*[:|\-]?\s*", "", text, flags=re.IGNORECASE)
    text = BRACKET_TAG_RE.sub("", text)
    # Split on pipes or double slashes and pick the best clean Latin/Unicode title part
    parts = [p.strip(" -|/") for p in re.split(r"\s*\|\s*|\s*//\s*", text) if p.strip(" -|/")]
    noise_part = re.compile(
        r"^(video|new\s+\w+\s+song|official\s+video|dj\s+song|hit\s+song|full\s+video|maithili\s+song|hindi\s+song|punjabi\s+song|202\d)$",
        re.IGNORECASE,
    )
    clean_parts = [p for p in parts if not noise_part.match(p)] or parts
    # Prefer a readable non-hashtag segment
    chosen = clean_parts[0] if clean_parts else raw_title.strip()
    for p in clean_parts:
        if "#" not in p and len(p) >= 3:
            chosen = p
            break
    chosen = re.sub(r"\s*#\S+", "", chosen).strip(" -|:")
    chosen = re.sub(r"\s+\b202\d\b$", "", chosen).strip(" -|:")
    if len(chosen) > 68:
        chosen = chosen[:65].rsplit(" ", 1)[0].strip()

    artist = re.sub(r"\s*-\s*Topic$", "", (channel or "").strip())
    artist = re.sub(r"\s*(Official|Entertainment|Music|Records|Films)\s*$", "", artist, flags=re.IGNORECASE).strip()
    if not artist:
        artist = channel.strip() or "Various Artists"
    return chosen or raw_title.strip()[:60], artist


def is_embeddable(video_id: str) -> bool:
    url = f"https://www.youtube.com/embed/{video_id}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0",
            "Referer": "https://girindrag.github.io/partydj/",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=7) as resp:
            if resp.status != 200:
                return False
            html = resp.read().decode("utf-8", "ignore")
            if "Playback on other websites has been disabled" in html or "UNPLAYABLE" in html:
                return False
            return '"status":"OK"' in html or "ytcfg.set" in html
    except Exception:
        return False


def fetch_candidates(yt_dlp: str, query_str: str, limit: int = 18) -> list[dict[str, Any]]:
    cmd = [
        yt_dlp,
        "--flat-playlist",
        "--no-warnings",
        "--dump-json",
        f"ytsearch{limit}:{query_str}",
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=45)
    if proc.returncode != 0:
        return []
    out: list[dict[str, Any]] = []
    for line in proc.stdout.splitlines():
        try:
            d = json.loads(line)
        except Exception:
            continue
        vid = d.get("id")
        dur = d.get("duration") or 0
        title = (d.get("title") or "").strip()
        views = int(d.get("view_count") or 0)
        if not vid or not title:
            continue
        if not (110 <= dur <= 450):
            continue
        if JUNK_TITLE_RE.search(title):
            continue
        out.append(
            {
                "vid": vid,
                "raw_title": title,
                "channel": d.get("channel") or d.get("uploader") or "",
                "duration": int(dur),
                "views": views,
            }
        )
    return out


def make_song_entry(cand: dict[str, Any], lang: str, spec: dict[str, Any], existing_ids: set[str]) -> dict[str, Any]:
    title, artist = clean_title_and_artist(cand["raw_title"], cand["channel"])
    base_slug = re.sub(r"[^a-z0-9]+", "-", f"{title} {artist}".lower()).strip("-")
    if not base_slug:
        base_slug = f"{lang}-{cand['vid'].lower()}"
    slug = base_slug
    if slug in existing_ids:
        slug = f"{base_slug}-{cand['vid'][:4].lower()}"
    existing_ids.add(slug)

    dur = cand["duration"]
    entry = min(max(22, int(dur * 0.16)), max(18, dur - 65))
    exit_sec = min(dur - 8, entry + 56)

    return {
        "id": slug,
        "title": title,
        "artist": artist,
        "yt": [cand["vid"]],
        "entry": entry,
        "exit": exit_sec,
        "duration": dur,
        "language": lang,
        "subs": [spec["sub"]],
        "energy": spec["energy"],
        "era": "post2020",
        "style": spec["style"],
        "hue": int(hashlib.md5(slug.encode("utf-8")).hexdigest()[:4], 16) % 360,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Update Party DJ catalog with popular latest YouTube songs.")
    parser.add_argument("--per-lang", type=int, default=3, help="Max new songs to add per language per run.")
    parser.add_argument("--min-views", type=int, default=0, help="Override minimum YouTube views threshold.")
    parser.add_argument("--languages", type=str, default="", help="Comma-separated language IDs (default: all).")
    parser.add_argument("--yt-dlp", type=str, default=None, help="Path to yt-dlp binary.")
    parser.add_argument("--dry-run", action="store_true", help="Inspect additions without writing songs.json.")
    args = parser.parse_args()

    yt_dlp = find_yt_dlp(args.yt_dlp)
    with open(SONGS_PATH, encoding="utf-8") as f:
        songs: list[dict[str, Any]] = json.load(f)

    existing_ids = {s["id"] for s in songs}
    existing_vids = {vid for s in songs for vid in s.get("yt", [])}
    existing_titles = {(s["language"], re.sub(r"\W+", "", s["title"].lower())) for s in songs}

    selected_langs = (
        [x.strip().lower() for x in args.languages.split(",") if x.strip()]
        if args.languages
        else list(LANGUAGE_SPECS.keys())
    )

    total_added = 0
    for lang in selected_langs:
        spec = LANGUAGE_SPECS.get(lang)
        if not spec:
            print(f"[skip] Unknown language: {lang}")
            continue

        min_views = args.min_views if args.min_views > 0 else spec["min_views"]
        raw_pool: dict[str, dict[str, Any]] = {}
        for q in spec["queries"]:
            for c in fetch_candidates(yt_dlp, q, limit=18):
                vid = c["vid"]
                if vid in existing_vids or vid in raw_pool:
                    continue
                if c["views"] < min_views:
                    continue
                if not matches_language(lang, c["raw_title"], c["channel"]):
                    continue
                clean_t, _ = clean_title_and_artist(c["raw_title"], c["channel"])
                norm_key = (lang, re.sub(r"\W+", "", clean_t.lower()))
                if norm_key in existing_titles:
                    continue
                raw_pool[vid] = c

        ranked = sorted(raw_pool.values(), key=lambda x: x["views"], reverse=True)[: max(args.per_lang * 4, 12)]
        verified: list[dict[str, Any]] = []
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
            checks = list(ex.map(lambda c: (c, is_embeddable(c["vid"])), ranked))
            for c, ok in checks:
                if not ok:
                    continue
                clean_t, _ = clean_title_and_artist(c["raw_title"], c["channel"])
                norm_key = (lang, re.sub(r"\W+", "", clean_t.lower()))
                if norm_key in existing_titles:
                    continue
                existing_titles.add(norm_key)
                existing_vids.add(c["vid"])
                verified.append(c)
                if len(verified) >= args.per_lang:
                    break

        added_here = 0
        for c in verified:
            entry = make_song_entry(c, lang, spec, existing_ids)
            songs.append(entry)
            added_here += 1
            total_added += 1
            print(f"[+{lang}] {entry['title']} — {entry['artist']} ({c['vid']}, {c['views']:,} views)")

        if added_here == 0:
            print(f"[={lang}] No new embeddable hits above {min_views:,} views.")

    if total_added > 0 and not args.dry_run:
        with open(SONGS_PATH, "w", encoding="utf-8") as f:
            json.dump(songs, f, ensure_ascii=False, separators=(",", ":"))
        print(f"Updated {SONGS_PATH}: +{total_added} songs (total {len(songs)}).")
    elif args.dry_run:
        print(f"Dry run complete: would add {total_added} songs (total {len(songs) + total_added}).")
    else:
        print("Catalog already up to date (0 new songs added).")

    return 0


if __name__ == "__main__":
    sys.exit(main())
