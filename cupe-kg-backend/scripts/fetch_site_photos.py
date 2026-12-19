"""Download one freely licensed photo per heritage site from Wikimedia Commons.

Only sites with no usable photo (missing or < 10 KB) are fetched unless --force.
Credits are written to cupe-kg-frontend/public/assets/images/credits.json.

Usage:
  venv\\Scripts\\python scripts\\fetch_site_photos.py
  venv\\Scripts\\python scripts\\fetch_site_photos.py --force --ids jaipur
  venv\\Scripts\\python scripts\\fetch_site_photos.py --query "jaipur=Amber Fort Jaipur" --skip 1
  venv\\Scripts\\python scripts\\fetch_site_photos.py --credit "jaipur=File:Hawa Mahal.jpg"   (credit only, no download)
"""
import argparse
import html
import json
import re
import sys
import time
from pathlib import Path

import requests

API = "https://commons.wikimedia.org/w/api.php"
LOCATIONS_API = "http://localhost:5000/api/locations"
IMAGES = Path(__file__).resolve().parents[2] / "cupe-kg-frontend" / "public" / "assets" / "images"
CREDITS = IMAGES / "credits.json"
ORIGINALS = Path(__file__).resolve().parents[2] / "_cleanup_backup" / "images-original"
HEADERS = {"User-Agent": "CuPe-KG-photo-fetch/1.0 (heritage site photo import)"}
MIN_USABLE_BYTES = 10 * 1024
MIN_WIDTH = 1280  # narrower files are served unscaled, which Commons rate-limits
REJECT_TITLE = re.compile(r"\b(map|plan|logo|diagram|drawing|stamp|coin|interior|inscription|panorama)\b", re.I)

# The most recognisable landmark for each site makes a far better search than the bare name.
QUERIES = {
    "goa-churches": "Basilica of Bom Jesus Goa",
    "jaipur": "Hawa Mahal Jaipur",
    "bodh-gaya": "Mahabodhi Temple Bodh Gaya",
    "madurai": "Meenakshi Amman Temple gopuram Madurai",
    "amritsar": "Harmandir Sahib Amritsar sarovar",
    "udaipur": "City Palace Udaipur Lake Pichola",
    "mahabalipuram": "Shore Temple Mahabalipuram",
    "belur-halebidu": "Chennakeshava Temple Belur",
    "rishikesh": "Lakshman Jhula Rishikesh",
    "thanjavur": "Brihadeeswarar Temple Thanjavur",
    "kanchipuram": "Ekambareswarar Temple Kanchipuram",
    "chidambaram": "Thillai Nataraja Temple Chidambaram",
    "thiruvannamalai": "Annamalaiyar Temple Tiruvannamalai",
    "puri": "Jagannath Temple Puri",
    "sundarbans": "Sundarbans mangrove forest",
    "victoria-memorial": "Victoria Memorial Kolkata",
    "nalanda": "Nalanda Mahavihara ruins",
    "patna-golghar": "Golghar Patna",
    "badami": "Badami cave temples",
    "pattadakal": "Pattadakal temple complex",
    "warangal-fort": "Warangal Fort Kakatiya Kala Thoranam",
    "rameshwaram": "Ramanathaswamy Temple Rameswaram",
    "tirupati": "Tirumala Venkateswara Temple",
    "lepakshi": "Lepakshi Veerabhadra Temple",
    "red-fort": "Red Fort Delhi Lahori Gate",
    "humayuns-tomb": "Humayun's Tomb Delhi",
    "lotus-temple": "Lotus Temple Delhi",
    "fatehpur-sikri": "Buland Darwaza Fatehpur Sikri",
    "somnath": "Somnath Temple Gujarat",
    "dwarkadhish": "Dwarkadhish Temple Dwarka",
    "kanyakumari": "Vivekananda Rock Memorial Kanyakumari",
    "birla-mandir": "Birla Mandir Hyderabad",
    "golconda": "Golconda Fort Hyderabad",
    "charminar": "Charminar Hyderabad",
    "chittorgarh": "Vijay Stambha Chittorgarh Fort",
    "jaisalmer": "Jaisalmer Fort",
    "elephanta": "Elephanta Caves Trimurti",
    "sarnath": "Dhamek Stupa Sarnath",
    "rani-ki-vav": "Rani ki Vav Patan",
    "kaziranga": "Kaziranga rhinoceros",
    # Owner photos below 800 px wide, replaced for sharpness (originals kept in _cleanup_backup)
    "ajanta": "Ajanta Caves exterior Maharashtra",
    "ellora": "Kailasa temple Ellora",
    "india-gate": "India Gate New Delhi",
    "qutub-minar": "Qutub Minar Delhi",
    "varanasi": "Varanasi ghats Ganges",
}


def polite_get(url: str, **kwargs) -> requests.Response:
    """GET with a pause between calls and backoff on HTTP 429 / 503."""
    for attempt in range(6):
        time.sleep(1.5)
        resp = requests.get(url, headers=HEADERS, timeout=60, **kwargs)
        if resp.status_code not in (429, 503):
            resp.raise_for_status()
            return resp
        wait = int(resp.headers.get("Retry-After", 0) or 0) or 20 * (attempt + 1)
        print(f"        rate limited, waiting {wait}s")
        time.sleep(wait)
    resp.raise_for_status()
    return resp


def licence_ok(name: str) -> bool:
    n = name.strip().lower()
    if "nc" in n.split() or "-nc" in n or "nd" in n.split() or "-nd" in n:
        return False
    return n.startswith(("cc by", "cc-by", "cc0", "public domain", "pd"))


def strip_html(value: str) -> str:
    text = re.sub(r"<[^>]+>", "", value or "")
    text = re.sub(r"\s+", " ", html.unescape(text)).strip()
    return re.sub(r"\s*\((talk|contribs)\)$", "", text)  # user-page links leak into author names


def candidates(query: str):
    params = {
        "action": "query", "format": "json", "generator": "search",
        "gsrsearch": f"{query} filetype:bitmap", "gsrnamespace": 6, "gsrlimit": 30,
        "prop": "imageinfo", "iiprop": "url|extmetadata|size|mime", "iiurlwidth": 1280,  # a standard Commons thumbnail size; others are rate-limited
    }
    for attempt in range(6):
        data = polite_get(API, params=params).json()
        error = data.get("error", {}).get("code", "")
        if not error:
            break
        # "Search is currently too busy" arrives as HTTP 200 with an error body.
        wait = 30 * (attempt + 1)
        print(f"        search error '{error}', waiting {wait}s")
        time.sleep(wait)
    else:
        raise RuntimeError(f"Commons search kept failing for '{query}'")
    pages = data.get("query", {}).get("pages", {})
    for page in sorted(pages.values(), key=lambda p: p.get("index", 999)):
        info = (page.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        licence = meta.get("LicenseShortName", {}).get("value", "")
        if info.get("mime") != "image/jpeg":
            continue
        if info.get("width", 0) < MIN_WIDTH or info.get("width", 0) < 0.9 * info.get("height", 1):
            continue
        if REJECT_TITLE.search(page.get("title", "")) or not licence_ok(licence):
            continue
        yield {
            "title": page["title"],
            "url": info.get("thumburl") or info["url"],
            "author": strip_html(meta.get("Artist", {}).get("value", "")) or "Unknown",
            "license": strip_html(licence),
            "sourceUrl": info.get("descriptionurl", ""),
        }


def credit_for_titles(titles):
    """Look up author, licence and page URL for Commons file titles (one request per 50)."""
    found = {}
    for i in range(0, len(titles), 50):
        params = {
            "action": "query", "format": "json", "titles": "|".join(titles[i:i + 50]),
            "prop": "imageinfo", "iiprop": "extmetadata|url",
        }
        data = polite_get(API, params=params).json()
        normalized = {n["to"]: n["from"] for n in data.get("query", {}).get("normalized", [])}
        for page in data.get("query", {}).get("pages", {}).values():
            info = (page.get("imageinfo") or [{}])[0]
            meta = info.get("extmetadata", {})
            licence = strip_html(meta.get("LicenseShortName", {}).get("value", ""))
            title = normalized.get(page["title"], page["title"])
            if not info or not licence_ok(licence):
                print(f"[skip]  {title}: missing or not an accepted licence ({licence or 'none'})")
                continue
            found[title] = {
                "author": strip_html(meta.get("Artist", {}).get("value", "")) or "Unknown",
                "license": licence,
                "sourceUrl": info.get("descriptionurl", ""),
            }
    return found


def save_credits(credits):
    # Merge with what is on disk so earlier or interrupted runs are never overwritten.
    on_disk = json.loads(CREDITS.read_text(encoding="utf-8")) if CREDITS.exists() else {}
    on_disk.update(credits)
    CREDITS.write_text(json.dumps(on_disk, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--ids", nargs="*", help="only these site ids")
    parser.add_argument("--force", action="store_true", help="refetch even if a photo exists")
    parser.add_argument("--query", action="append", default=[], help="override search: id=text")
    parser.add_argument("--skip", type=int, default=0, help="skip the first N acceptable candidates")
    parser.add_argument("--credit", action="append", default=[],
                        help="record the credit for an existing photo, no download: id=File:Title.jpg")
    args = parser.parse_args()

    if args.credit:
        wanted = dict(c.split("=", 1) for c in args.credit)
        found = credit_for_titles(list(wanted.values()))
        credits = {sid: found[title] for sid, title in wanted.items() if title in found}
        save_credits(credits)
        for sid in credits:
            print(f"[credit] {sid}: {credits[sid]['author']} · {credits[sid]['license']}")
        missing = sorted(set(wanted) - set(credits))
        if missing:
            print("no credit for:", ", ".join(missing))
        return 1 if missing else 0

    queries = dict(QUERIES)
    for q in args.query:
        key, _, text = q.partition("=")
        queries[key.strip()] = text.strip()

    locations = requests.get(LOCATIONS_API, timeout=10).json()
    credits = json.loads(CREDITS.read_text(encoding="utf-8")) if CREDITS.exists() else {}
    unresolved = []

    for loc in locations:
        site_id = loc["id"]
        if args.ids and site_id not in args.ids:
            continue
        target = IMAGES / f"{site_id}.jpg"
        if not args.force and target.exists() and target.stat().st_size >= MIN_USABLE_BYTES:
            continue

        query = queries.get(site_id, f"{loc['name']} India")
        picks = list(candidates(query))[args.skip:]
        if not picks:
            unresolved.append(site_id)
            print(f"[none]  {site_id}: no acceptable photo for '{query}'")
            continue

        pick = picks[0]
        data = polite_get(pick["url"]).content
        stale = ORIGINALS / target.name
        if stale.exists():  # the optimiser works from this copy, so retire the old original
            stale.replace(stale.with_suffix(".replaced.jpg"))
        target.write_bytes(data)
        credits[site_id] = {k: pick[k] for k in ("author", "license", "sourceUrl")}
        save_credits(credits)  # after every photo, so an interrupted run keeps its credits
        print(f"[ok]    {site_id}: {pick['title']} ({pick['license']}, {len(data) // 1024} KB)")

    if unresolved:
        print("unresolved:", ", ".join(unresolved))
    return 0


if __name__ == "__main__":
    sys.exit(main())
