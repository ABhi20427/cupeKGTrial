"""Download one genuinely historical image per site (a photograph, painting or print made
before 1930) from Wikimedia Commons, for the "Then" side of the Historical View.

Only public-domain files with a recorded date before CUTOFF_YEAR are accepted.
Saves historical/<id>-historical.jpg and a credit under "historical/<id>" in credits.json.

Usage:
  venv\\Scripts\\python scripts\\fetch_historical_photos.py                 (sites still missing one)
  venv\\Scripts\\python scripts\\fetch_historical_photos.py --force --ids hampi --skip 1
  venv\\Scripts\\python scripts\\fetch_historical_photos.py --query "hampi=Vijayanagara ruins 1856"
"""
import argparse
import re
import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fetch_site_photos import (  # noqa: E402  (shared Commons helpers)
    API, IMAGES, LOCATIONS_API, REJECT_TITLE, polite_get, save_credits, strip_html,
)

HISTORICAL = IMAGES / "historical"
CUTOFF_YEAR = 1930
MIN_WIDTH = 1280  # narrower files are served unscaled, which Commons rate-limits
MIN_REAL_BYTES = 10 * 1024

# Searches aimed at well-known 19th- and early 20th-century photographers and artists.
QUERIES = {
    "taj-mahal": "Taj Mahal Agra 1860s photograph",
    "hampi": "Hampi Vijayanagara 1856 Greenlaw",
    "khajuraho": "Khajuraho temple 1880s photograph",
    "ajanta": "Ajanta caves 19th century",
    "ellora": "Ellora Kailasa 19th century",
    "golden-temple": "Golden Temple Amritsar 1870s",
    "goa-churches": "Bom Jesus Goa 19th century",
    "qutub-minar": "Qutb Minar 1860s photograph",
    "sanchi-stupa": "Sanchi stupa gateway 1880s",
    "jaipur": "Hawa Mahal Jeypore 1870s",
    "bodh-gaya": "Buddha Gaya temple 1870s",
    "varanasi": "Benares ghats 1880s photograph",
    "madurai": "Madura temple Tripe",
    "amritsar": "Amritsar city 1880s",
    "konark": "Black Pagoda Kanarak",
    "udaipur": "Oodeypore palace lake 1870s",
    "mahabalipuram": "Seven Pagodas Mahabalipuram 19th century",
    "mysore-palace": "Mysore palace 1890s photograph",
    "belur-halebidu": "Halebid temple 1860s",
    "rishikesh": "Lachman Jhula Rishikesh 1900s",
    "thanjavur": "Tanjore great pagoda Tripe",
    "kanchipuram": "Conjeeveram temple 19th century",
    "chidambaram": "Chillambaram temple 19th century",
    "thiruvannamalai": "Tiruvannamalai temple 19th century",
    "puri": "Jagannath temple Puri 1890s",
    "sundarbans": "Sunderbunds 19th century",
    "victoria-memorial": "Victoria Memorial Calcutta 1920s",
    "nalanda": "Nalanda excavation 1920s",
    "patna-golghar": "Golghar Patna 19th century",
    "badami": "Badami cave temple 1880s",
    "pattadakal": "Pattadakal temple 1880s",
    "warangal-fort": "Warangal fort gateway 19th century",
    "rameshwaram": "Rameswaram temple corridor 19th century",
    "tirupati": "Tirupati temple 19th century",
    "lepakshi": "Lepakshi temple 19th century",
}

YEAR = re.compile(r"\b(1[5-9]\d\d)\b")


def year_of(meta) -> int | None:
    """Earliest plausible year from the file's recorded date, or None if it has none."""
    for key in ("DateTimeOriginal", "DateTime"):
        text = strip_html(meta.get(key, {}).get("value", ""))
        years = [int(y) for y in YEAR.findall(text)]
        if years:
            return min(years)
    return None


def is_public_domain(licence: str) -> bool:
    n = licence.strip().lower()
    return n.startswith(("public domain", "pd")) or n == "cc0"


def candidates(query: str):
    params = {
        "action": "query", "format": "json", "generator": "search",
        "gsrsearch": f"{query} filetype:bitmap", "gsrnamespace": 6, "gsrlimit": 40,
        "prop": "imageinfo", "iiprop": "url|extmetadata|size|mime", "iiurlwidth": 1280,
    }
    for attempt in range(6):
        data = polite_get(API, params=params).json()
        if not data.get("error"):
            break
        print(f"        search busy, retrying ({attempt + 1})")
        import time
        time.sleep(30 * (attempt + 1))
    else:
        raise RuntimeError(f"Commons search kept failing for '{query}'")

    pages = data.get("query", {}).get("pages", {})
    for page in sorted(pages.values(), key=lambda p: p.get("index", 999)):
        info = (page.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        licence = strip_html(meta.get("LicenseShortName", {}).get("value", ""))
        thumb = info.get("thumburl", "")
        year = year_of(meta)
        if info.get("mime") not in ("image/jpeg", "image/tiff", "image/png") or not thumb.lower().split("?")[0].endswith((".jpg", ".jpeg", ".png")):
            continue
        if info.get("width", 0) < MIN_WIDTH or info.get("width", 0) < 0.9 * info.get("height", 1):
            continue
        if REJECT_TITLE.search(page.get("title", "")) or not is_public_domain(licence):
            continue
        if year is None or year >= CUTOFF_YEAR:
            continue
        yield {
            "title": page["title"], "url": thumb, "year": year,
            "author": strip_html(meta.get("Artist", {}).get("value", "")) or "Unknown",
            "license": licence or "Public domain",
            "sourceUrl": info.get("descriptionurl", ""),
        }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--ids", nargs="*")
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--query", action="append", default=[], help="id=search text")
    parser.add_argument("--skip", type=int, default=0)
    args = parser.parse_args()

    queries = dict(QUERIES)
    for q in args.query:
        key, _, text = q.partition("=")
        queries[key.strip()] = text.strip()

    ids = [loc["id"] for loc in requests.get(LOCATIONS_API, timeout=10).json()]
    unresolved = []
    for site_id in ids:
        if args.ids and site_id not in args.ids:
            continue
        target = HISTORICAL / f"{site_id}-historical.jpg"
        if not args.force and target.exists() and target.stat().st_size >= MIN_REAL_BYTES:
            continue
        query = queries.get(site_id, f"{site_id.replace('-', ' ')} 19th century")
        picks = list(candidates(query))[args.skip:]
        if not picks:
            unresolved.append(site_id)
            print(f"[none]  {site_id}: nothing public-domain before {CUTOFF_YEAR} for '{query}'")
            continue
        pick = picks[0]
        data = polite_get(pick["url"]).content
        target.write_bytes(data)
        save_credits({f"historical/{site_id}": {
            "author": pick["author"], "license": pick["license"], "sourceUrl": pick["sourceUrl"], "year": pick["year"],
        }})
        print(f"[ok]    {site_id}: {pick['title']} ({pick['year']}, {len(data) // 1024} KB)")

    if unresolved:
        print("unresolved:", " ".join(unresolved))
    return 0


if __name__ == "__main__":
    sys.exit(main())
