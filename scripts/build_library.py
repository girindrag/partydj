#!/usr/bin/env python3
"""Builds src/data/songs.json from the harvested NAUX cue dumps.

Keeps a balanced, de-duplicated library and merges every list a song appears in.
"""
import json, os, collections, hashlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CAP_PER_SUB = 170
MIN_POOL = 12


def load():
    songs = {}
    for fn in ("raw_songs.jsonl", "raw_songs2.jsonl"):
        path = os.path.join(ROOT, fn)
        if not os.path.exists(path):
            continue
        for line in open(path, encoding="utf-8"):
            try:
                d = json.loads(line)
            except Exception:
                continue
            sid = d.get("song_id")
            if not sid or not d.get("youtube_ids"):
                continue
            if sid not in songs:
                songs[sid] = d
                songs[sid]["_subs"] = set()
            songs[sid]["_subs"].add(d.get("_sub", f"{d.get('language')}:{d.get('subtype')}"))
    return songs


def clamp_cut(entry, exit_, duration):
    entry = max(0, int(entry or 0))
    if duration:
        duration = int(duration)
    if exit_ is None:
        return entry, None
    exit_ = int(exit_)
    if duration and exit_ > duration:
        exit_ = duration
    if exit_ <= entry + 12:
        return entry, None
    return entry, exit_


def main():
    songs = load()
    out = []
    for sid, d in songs.items():
        duration = int(d.get("duration_sec") or 0)
        # Junk metadata: sub-minute files are previews or bad matches, never party cuts.
        if duration < 60:
            continue
        entry, exit_ = clamp_cut(d.get("entry_sec") or 0, d.get("exit_sec"), duration)
        if entry >= duration - 20:
            continue
        if (exit_ or duration) - entry < 25:
            continue
        yts = [y for y in d.get("youtube_ids", []) if y][:3]
        if not yts:
            continue
        subs = sorted(d["_subs"])
        out.append({
            "id": sid,
            "title": (d.get("title") or "").strip(),
            "artist": (d.get("artist") or "").strip(),
            "yt": yts,
            "entry": entry,
            "exit": exit_,
            "duration": duration,
            "language": d.get("language") or subs[0].split(":")[0],
            "subs": subs,
            "energy": round(float(d.get("energy") or 5), 1),
            "era": d.get("era") or "",
            "style": d.get("style") or "",
            "hue": int(hashlib.md5(sid.encode()).hexdigest()[:4], 16) % 360,
        })

    # Balance the library: greedy pick, respecting the per-subtype cap, preferring
    # songs that cover several lists and a spread of energy.
    by_sub = collections.Counter()
    for s in songs.values():
        for sub in s["_subs"]:
            by_sub[sub] += 1
    out.sort(key=lambda s: (-len(s["subs"]), s["energy"], s["title"].lower()))
    picked = []
    per = collections.Counter()
    for s in out:
        if all(per[sub] < CAP_PER_SUB for sub in s["subs"]):
            picked.append(s)
            for sub in s["subs"]:
                per[sub] += 1
    # Ensure tiny lists never vanish.
    have = {s["id"] for s in picked}
    for s in out:
        if any(per[sub] < MIN_POOL for sub in s["subs"]) and s["id"] not in have:
            picked.append(s)
            have.add(s["id"])
            for sub in s["subs"]:
                per[sub] += 1

    picked.sort(key=lambda s: (s["language"], s["subs"][0], s["title"].lower()))
    dest = os.path.join(ROOT, "src", "data", "songs.json")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with open(dest, "w", encoding="utf-8") as f:
        json.dump(picked, f, ensure_ascii=False, separators=(",", ":"))

    langs = collections.Counter(s["language"] for s in picked)
    print(f"wrote {len(picked)} songs -> {dest} ({os.path.getsize(dest)/1024:.0f} KB)")
    print("languages:", dict(langs))
    print("lists:", dict(sorted(per.items())))


if __name__ == "__main__":
    main()
