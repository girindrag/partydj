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
import unicodedata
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
            f"trending hindi dance hit song {PREV_YEAR} {YEAR} t-series zee music",
            "hindi bollywood romantic dance hit song arijit singh shreya ghoshal",
            "bollywood dj party anthem hit song badshah honey singh neha kakkar",
            "superhit hindi club dance song pritam vishal dadlani sunidhi chauhan",
        ],
        "sub": "hindi:dance",
        "energy": 8.0,
        "style": "film",
        "min_views": 500_000,
    },
    "punjabi": {
        "queries": [
            f"latest punjabi hit party song {YEAR} official video",
            f"trending punjabi song {PREV_YEAR} {YEAR} diljit dosanjh karan aujla",
            "punjabi party banger hit song ap dhillon shubh guru randhawa",
            "punjabi bhangra wedding dance hit song gippy grewal ammy virk",
            "top punjabi hip hop pop hit song sidhu moose wala prem dhillon",
        ],
        "sub": "punjabi:party",
        "energy": 8.2,
        "style": "pop",
        "min_views": 500_000,
    },
    "english": {
        "queries": [
            f"top trending english pop dance hit {YEAR} official music video",
            f"popular english party club song {PREV_YEAR} {YEAR} official video",
            "biggest english dance pop club banger dua lipa the weeknd calvin harris",
            "english party hip hop pop hit drake bruno mars rihanna taylor swift",
            "top english edm festival party anthem david guetta tiesto martin garrix",
        ],
        "sub": "english:pop",
        "energy": 7.8,
        "style": "pop",
        "min_views": 500_000,
    },
    "tamil": {
        "queries": [
            f"latest tamil hit kuthu dance song {YEAR} official video",
            f"trending tamil song {PREV_YEAR} {YEAR} anirudh ravichander",
            "tamil mass dance party hit song vijay rajinikanth dhanush",
            "tamil romantic melody hit song ar rahman yuvan shankar raja gv prakash",
            "superhit tamil peppy dance song sai abhyankkar santhosh narayanan",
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
            "telugu mass party item dance hit song thaman devi sri prasad",
            "telugu superhit romantic dance song sid sriram anirudh mani sharma",
            "tollywood latest dj party song allu arjun mahesh babu ntr",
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
            "marathi superhit lavani koli dj dance song ajay atul",
            "marathi romantic hit song adarsh shinde avadhoot gupte bela shende",
            "popular marathi party halgi dj song sanju rathod",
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
            "haryanvi superhit dance song sapna choudhary renuka panwar pranjal dahiya",
            "haryanvi hit song masoom sharma khasa aala chahar gulzar chhaniwala",
            "popular haryanvi dj song raju punjabi ruchika jangid raj mawar",
        ],
        "sub": "haryanvi:party",
        "energy": 8.2,
        "style": "pop",
        "min_views": 200_000,
    },
    "bhojpuri": {
        "queries": [
            f"latest bhojpuri dj party hit song {YEAR} official video",
            f"trending bhojpuri song {PREV_YEAR} {YEAR} pawan singh khesari lal",
            "bhojpuri superhit dj dance song shilpi raj neelkamal singh",
            "bhojpuri hit party song arvind akela kallu ritesh pandey nirahua",
            "popular bhojpuri romantic dance song samar singh khesari lal yadav",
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
            "gujarati superhit garba dance song kinjal dave geeta rabari kirtidan gadhvi",
            "gujarati hit folk pop song aditya gadhvi jignesh kaviraj rakesh barot",
            "popular gujarati dandiya dj song falguni pathak osman mir umesh barot",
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
            "rajasthani superhit ghoomar marwadi dj song kapil jangid geeta goswami",
            "rajasthani popular folk fusion hit song mame khan swaroop khan",
            "marwadi dj party dance song prakash mali twinkal vaishnav veena music",
        ],
        "sub": "rajasthani:party",
        "energy": 7.9,
        "style": "folk",
        "min_views": 100_000,
    },
    "maithili": {
        "queries": [
            f"latest maithili dj party hit song {YEAR} official video",
            f"trending maithili hit song {PREV_YEAR} {YEAR} vikash jha sannu kumar",
            "maithili superhit folk romantic song maithili thakur kunj bihari mishra",
            "maithili popular dance dj song madhav rai pooja mishra sneha jha",
            "new maithili wedding vivah hit song mithila music official video",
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
            "malayalam superhit party mass song sushin shyam vishnu vijay dabzee",
            "malayalam hit romantic melody song vineeth sreenivasan ks harisankar",
            "mollywood popular dance song jakes bejoy shaan rahman gopi sundar",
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
    r"status\s*video|whatsapp\s*status|ringtone|8d\s*audio|slowed\s*\+?\s*reverb|lofi|"
    r"karaoke|instrumental|piano\s*cover|guitar\s*cover|dance\s*cover|choreography|"
    r"dialogue\s*promo|live\s*performance|bhajan|devigeet|devotional|bhakti|aarti|chalisa|mantra|kirtan)\b|"
    r"(?:भजन|भक्ति|आरती|चालीसा|कीर्तन|देवीगीत)",
    re.IGNORECASE,
)

ALL_REGIONAL_TOKENS = {
    "hindi", "punjabi", "tamil", "telugu", "marathi", "haryanvi", "bhojpuri",
    "gujarati", "rajasthani", "marwadi", "maithili", "malayalam", "kannada",
    "odia", "oriya", "bengali", "bangla", "assamese", "khortha", "magahi",
    "nagpuri", "chhattisgarhi", "sambalpuri", "nepali", "garhwali", "kumaoni",
    "himachali", "dogri", "kashmiri", "sindhi", "konkani", "tulu", "pakistani",
}

POSITIVE_LANG_RE: dict[str, re.Pattern[str]] = {
    "hindi": re.compile(
        r"[\u0900-\u097F]|\b(hindi|bollywood|t-series|zee\s*music|sony\s*music\s*india|saregama|"
        r"tips\s*official|yrf|arijit\s*singh|shreya\s*ghoshal|badshah|honey\s*singh|neha\s*kakkar|"
        r"jubin\s*nautiyal|pritam|vishal\s*dadlani|sunidhi\s*chauhan|sonu\s*nigam|atif\s*aslam|"
        r"tanishk\s*bagchi|amit\s*trivedi|armaan\s*malik|darshan\s*raval|tulsi\s*kumar|b\s*praak|"
        r"shilpa\s*rao|stebin\s*ben|sachin[- ]jigar|mithoon|mika\s*singh|sukhwinder|udit\s*narayan)\b",
        re.IGNORECASE,
    ),
    "tamil": re.compile(
        r"[\u0B80-\u0BFF]|\b(tamil|kuthu|kollywood|anirudh|yuvan|sai\s*abhyankkar|saiabhyankkar|"
        r"gv\s*prakash|ar\s*rahman|santhosh\s*narayanan|harris\s*jayaraj|vijay|rajinikanth|dhanush|"
        r"saregama\s*tamil|think\s*music|sony\s*music\s*south|aditya\s*music\s*tamil|t-series\s*tamil)\b",
        re.IGNORECASE,
    ),
    "telugu": re.compile(
        r"[\u0C00-\u0C7F]|\b(telugu|tollywood|thaman|devi\s*sri\s*prasad|sid\s*sriram|mani\s*sharma|"
        r"keeravani|allu\s*arjun|mahesh\s*babu|prabhas|ntr|ram\s*charan|saregama\s*telugu|"
        r"tips\s*telugu|aditya\s*music|t-series\s*telugu|geetha\s*arts|mango\s*music|lahari\s*music)\b",
        re.IGNORECASE,
    ),
    "marathi": re.compile(
        r"\b(marathi|lavani|zingaat|koli|halgi|ajay[- ]atul|adarsh\s*shinde|avadhoot\s*gupte|"
        r"bela\s*shende|sanju\s*rathod|prashant\s*nakti|sonali\s*sonawane|zee\s*music\s*marathi|"
        r"saregama\s*marathi|everest\s*marathi|rajshri\s*marathi|video\s*palace|fountain\s*music)\b",
        re.IGNORECASE,
    ),
    "haryanvi": re.compile(
        r"\b(haryanvi|sapna\s*choudhary|renuka\s*panwar|khasa\s*aala|masoom\s*sharma|raju\s*punjabi|"
        r"gulzar\s*chhaniwala|pranjal\s*dahiya|ruchika\s*jangid|raj\s*mawar|sumit\s*goswami|"
        r"amit\s*saini|dhanda\s*nyoliwala|ajay\s*hooda|aman\s*jaji|vats|sonotek|white\s*hill\s*dhaakad|"
        r"ndj\s*music|mor\s*music|t-series\s*haryanvi)\b",
        re.IGNORECASE,
    ),
    "bhojpuri": re.compile(
        r"\b(bhojpuri|pawan\s*singh|khesari|nirahua|shilpi\s*raj|neelkamal|arvind\s*akela|"
        r"ritesh\s*pandey|samar\s*singh|pramod\s*premi|ankush\s*raja|gunjan\s*singh|tuntun\s*yadav|"
        r"saregama\s*hum\s*bhojpuri|wave\s*music|hamar\s*bhojpuri|aadishakti|drs|speed\s*records\s*bhojpuri|"
        r"global\s*music\s*junction|team\s*films)\b",
        re.IGNORECASE,
    ),
    "gujarati": re.compile(
        r"[\u0A80-\u0AFF]|\b(gujarati|garba|dandiya|gujju|kirtidan|kinjal\s*dave|geeta\s*rabari|"
        r"jignesh|aditya\s*gadhvi|falguni\s*pathak|osman\s*mir|umesh\s*barot|rakesh\s*barot|"
        r"kairavi\s*buch|aishwarya\s*majmudar|bhoomi\s*trivedi|dev\s*pagli|vijay\s*suvala|"
        r"saregama\s*gujarati|sur\s*sagar|t-series\s*gujarati|zee\s*music\s*gujarati)\b",
        re.IGNORECASE,
    ),
    "rajasthani": re.compile(
        r"\b(rajasthani|marwadi|ghoomar|kalbeliya|kapil\s*jangid|geeta\s*goswami|prakash\s*mali|"
        r"mame\s*khan|swaroop\s*khan|twinkal\s*vaishnav|seema\s*mishra|chotu\s*singh|"
        r"veena\s*music|rdc\s*rajasthani|marudhar)\b",
        re.IGNORECASE,
    ),
    "maithili": re.compile(
        r"\b(maithili|mithila|vikash\s*jha|sannu\s*kumar|maithili\s*thakur|kunj\s*bihari|"
        r"madhav\s*rai|pooja\s*mishra|sneha\s*jha|ravi\s*jha|nitish\s*jha|sanjeev\s*jha)\b",
        re.IGNORECASE,
    ),
    "malayalam": re.compile(
        r"[\u0D00-\u0D7F]|\b(malayalam|mollywood|sushin|vishnu\s*vijay|vineeth\s*sreenivasan|"
        r"narivetta|dabzee|ks\s*harisankar|jakes\s*bejoy|shaan\s*rahman|gopi\s*sundar|"
        r"saregama\s*malayalam|muzic247|manorama\s*music|t-series\s*malayalam|satyam\s*audios|"
        r"millennium\s*audios|goodwill\s*entertainments)\b",
        re.IGNORECASE,
    ),
    "punjabi": re.compile(
        r"[\u0A00-\u0A7F]|\b(punjabi|diljit|karan\s*aujla|ap\s*dhillon|sidhu\s*moose|shubh|"
        r"ammy\s*virk|gippy|guru\s*randhawa|prem\s*dhillon|cheema\s*y|arjan\s*dhillon|talwiinder|"
        r"jas\s*manak|jassie\s*gill|babbu\s*maan|satinder\s*sartaaj|parmish\s*verma|nimrat\s*khaira|"
        r"sunanda\s*sharma|speed\s*records|white\s*hill|apna\s*punjab|rehaan|geet\s*mp3|jatt\s*life)\b",
        re.IGNORECASE,
    ),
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
        if (
            re.search(r"[\u0400-\u06FF\u0900-\u0D7F\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]", hay)
            or re.search(
                r"\b(bollywood|tollywood|kollywood|mollywood|k-?pop|reggaeton|latino|"
                r"shreya\s*ghoshal|arijit\s*singh|anirudh|ar\s*rahman|diljit|badshah|honey\s*singh|"
                r"neha\s*kakkar|sonu\s*nigam|t-series|saregama|zee\s*music|sony\s*music\s*india|"
                r"aditya\s*music|lloud|blackpink)\b",
                hay,
            )
        ):
            return False
        return True
    if lang == "hindi" and re.search(r"[\u0980-\u0D7F]", hay):
        return False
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


def norm_title_key(text: str) -> str:
    return re.sub(r"\W+", "", unicodedata.normalize("NFKC", text).lower())


def clean_title_and_artist(raw_title: str, channel: str) -> tuple[str, str]:
    artist = re.sub(r"\s*-\s*Topic$", "", (channel or "").strip())
    artist = re.sub(r"\s*(Official|Entertainment|Music|Records|Films)\s*$", "", artist, flags=re.IGNORECASE).strip()
    if not artist:
        artist = channel.strip() or "Various Artists"

    text = unicodedata.normalize("NFKC", raw_title).strip()
    text = re.sub(r"^#(video|new|song|trending|viral)\s*[:|\-]?\s*", "", text, flags=re.IGNORECASE)
    text = BRACKET_TAG_RE.sub("", text)
    # Split on pipes or double slashes and pick the best clean Latin/Unicode title part
    parts = [p.strip(" -|/~") for p in re.split(r"\s*\|\s*|\s*//\s*", text) if p.strip(" -|/~")]
    noise_part = re.compile(
        r"^(?:video|new\s+\w+\s+songs?(?:\s+202\d)?|official\s+(?:music\s+)?video|dj\s+song|hit\s+song|"
        r"full\s+video|blockbuster\s+\w+\s+song|.*?\b(?:maithili|bhojpuri|marwadi|rajasthani|hindi|"
        r"punjabi|haryanvi|gujarati|marathi|tamil|telugu|malayalam)\s+(?:new\s+|dj\s+|hit\s+)?songs?(?:\s+202\d)?|"
        r"(?:\w+\s+){0,2}song(?:\s+202\d)?|202\d)$",
        re.IGNORECASE,
    )
    performer_part = re.compile(
        r"^(?:khesari\s+lal(?:\s+yadav)?|pawan\s+singh|priyanka\s+singh|shilpi\s+raj|"
        r"antra\s+singh|neelkamal\s+singh|samar\s+singh|ritesh\s+pandey|arvind\s+akela(?:\s+kallu)?|"
        r"sannu\s+kumar|maithili\s+thakur|madhav\s+rai)$",
        re.IGNORECASE,
    )
    clean_parts = [p for p in parts if not noise_part.match(p)] or parts
    # Prefer a readable non-hashtag segment that isn't solely the channel/artist name
    chosen = clean_parts[0] if clean_parts else raw_title.strip()
    artist_norm = norm_title_key(artist)
    for p in clean_parts:
        p_norm = norm_title_key(p)
        if "#" not in p and len(p) >= 3 and p_norm != artist_norm and not performer_part.match(p):
            chosen = p
            break
    chosen = re.sub(r"\s*#\S+", "", chosen).strip(" -|:")
    # Strip redundant leading "Artist - " or "Artist: " prefix
    if len(artist) >= 3:
        chosen = re.sub(rf"^{re.escape(artist)}\s*[-:]\s+", "", chosen, flags=re.IGNORECASE).strip(" -|:")
    chosen = re.sub(
        r"\s+(?:8k|4k|hd|full|official|lyrical|lyric)?\s*(?:video\s*song|audio\s*song|music\s*video|lyric\s*video|full\s*video|full\s*song)\b.*$",
        "",
        chosen,
        flags=re.IGNORECASE,
    ).strip(" -|:") or chosen
    chosen = re.sub(r"\s+\b202\d\b$", "", chosen).strip(" -|:")
    if len(chosen) > 68:
        chosen = chosen[:65].rsplit(" ", 1)[0].strip()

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


def fetch_candidates(yt_dlp: str, query_str: str, limit: int = 25) -> list[dict[str, Any]]:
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
        channel = d.get("channel") or d.get("uploader") or ""
        if JUNK_TITLE_RE.search(f"{title} {channel}"):
            continue
        out.append(
            {
                "vid": vid,
                "raw_title": title,
                "channel": channel,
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
    existing_titles = {(s["language"], norm_title_key(s["title"])) for s in songs}

    def is_duplicate_title(lang: str, clean_t: str) -> bool:
        if (lang, norm_title_key(clean_t)) in existing_titles:
            return True
        if " - " in clean_t:
            head, tail = [x.strip() for x in clean_t.split(" - ", 1)]
            if len(head) >= 5 and (lang, norm_title_key(head)) in existing_titles:
                return True
            if len(tail) >= 5 and (lang, norm_title_key(tail)) in existing_titles:
                return True
        return False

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
        with concurrent.futures.ThreadPoolExecutor(max_workers=min(5, len(spec["queries"]))) as qex:
            query_results = list(qex.map(lambda q: fetch_candidates(yt_dlp, q, limit=25), spec["queries"]))
        for candidates in query_results:
            for c in candidates:
                vid = c["vid"]
                if vid in existing_vids or vid in raw_pool:
                    continue
                if c["views"] < min_views:
                    continue
                if not matches_language(lang, c["raw_title"], c["channel"]):
                    continue
                clean_t, _ = clean_title_and_artist(c["raw_title"], c["channel"])
                if is_duplicate_title(lang, clean_t):
                    continue
                raw_pool[vid] = c

        ranked = sorted(raw_pool.values(), key=lambda x: x["views"], reverse=True)
        verified: list[dict[str, Any]] = []
        batch_size = max(args.per_lang * 2, 16)
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
            for start in range(0, len(ranked), batch_size):
                if len(verified) >= args.per_lang:
                    break
                batch = ranked[start : start + batch_size]
                checks = list(ex.map(lambda c: (c, is_embeddable(c["vid"])), batch))
                for c, ok in checks:
                    if not ok:
                        continue
                    clean_t, _ = clean_title_and_artist(c["raw_title"], c["channel"])
                    if is_duplicate_title(lang, clean_t):
                        continue
                    existing_titles.add((lang, norm_title_key(clean_t)))
                    if " - " in clean_t:
                        head, tail = [x.strip() for x in clean_t.split(" - ", 1)]
                        if len(head) >= 5:
                            existing_titles.add((lang, norm_title_key(head)))
                        if len(tail) >= 5:
                            existing_titles.add((lang, norm_title_key(tail)))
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
        print(f"Dry run complete: would add {total_added} songs (total {len(songs)}).")
    else:
        print("Catalog already up to date (0 new songs added).")

    return 0


if __name__ == "__main__":
    sys.exit(main())
