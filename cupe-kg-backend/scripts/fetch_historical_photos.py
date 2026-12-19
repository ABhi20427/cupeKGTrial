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
MIN_WIDTH = 960  # old scans are often narrow; we always fetch a standard-size thumbnail
THUMB_STEPS = (1280, 960)  # standard Commons thumbnail widths (others are rate-limited)
MIN_REAL_BYTES = 10 * 1024

# Several searches per site, using the spellings 19th-century captions used
# (Khajraho, Tanjore, Conjeveram, Benares ...). Tried in order until one finds a match.
QUERIES = {
    "taj-mahal": ["Taj Mahal Agra 1860s photograph"],
    "hampi": ["Hampi Vijayanagara 1856 Greenlaw"],
    "khajuraho": ["Khajraho temple", "Khajuraho 19th century photograph", "Kandariya Mahadeva old photograph"],
    "ajanta": ["Ajanta caves 19th century", "Ajunta caves", "Ajanta cave photograph 1870s"],
    "ellora": ["Ellora Kylas", "Ellora caves 19th century", "Kailasa Ellora old photograph", "Elora caves Daniell"],
    "golden-temple": ["Golden Temple Amritsar 1870s"],
    "goa-churches": ["Bom Jesus Goa 1890s", "Old Goa church 19th century", "Church Goa old photograph"],
    "qutub-minar": ["Kutub Minar", "Qutb Minar 1860s photograph", "Kootub Minar"],
    "sanchi-stupa": ["Sanchi tope", "Sanchi stupa 19th century", "Sanchi gateway old photograph"],
    "jaipur": ["Jeypore palace", "Hawa Mahal old photograph", "Amber palace Jeypore"],
    "bodh-gaya": ["Buddha Gaya temple", "Bodh Gaya 19th century", "Mahabodhi temple old photograph"],
    "varanasi": ["Benares ghats", "Benares 19th century photograph", "Benares river view"],
    "madurai": ["Madura temple", "Madurai temple 19th century", "Madura Tripe"],
    "amritsar": ["Amritsar 19th century", "Umritsur", "Amritsar old photograph"],
    "konark": ["Black Pagoda Kanarak", "Konarak temple 19th century", "Konark old photograph"],
    "udaipur": ["Oodeypore", "Udaipur palace 19th century", "Udaipur lake palace old photograph"],
    "mahabalipuram": ["Seven Pagodas Mahabalipuram", "Mahabalipur", "Mamallapuram 19th century"],
    "mysore-palace": ["Mysore palace 19th century", "Mysore palace old photograph", "Mysore old palace"],
    "belur-halebidu": ["Halebid temple", "Halebidu 19th century", "Belur temple old photograph"],
    "rishikesh": ["Rishikesh old photograph", "Lachman Jhula", "Hardwar Rishikesh 19th century"],
    "thanjavur": ["Tanjore pagoda", "Tanjore temple Tripe", "Thanjavur 19th century"],
    "kanchipuram": ["Conjeveram", "Conjeeveram temple", "Kanchipuram 19th century"],
    "chidambaram": ["Chillambaram", "Chidambaram temple 19th century", "Chidambaram old photograph"],
    "thiruvannamalai": ["Tiruvannamalai 19th century", "Trinomalee", "Tiruvannamalai old photograph"],
    "puri": ["Juggernaut temple Puri", "Jagannath temple Puri 19th century", "Pooree temple"],
    "sundarbans": ["Sunderbunds", "Sundarbans 19th century", "Sundarban old photograph"],
    "victoria-memorial": ["Victoria Memorial Calcutta 1920s", "Victoria Memorial Hall construction", "Victoria Memorial Calcutta old photograph"],
    "nalanda": ["Nalanda excavation", "Nalanda ruins old photograph", "Nalanda 1920s"],
    "patna-golghar": ["Golghar Patna", "Gola Patna", "Bankipore granary"],
    "badami": ["Badami cave temple 1880s", "Badami old photograph", "Badami 19th century"],
    "pattadakal": ["Pattadkal", "Pattadakal 19th century", "Pattadakal old photograph"],
    "warangal-fort": ["Warangal fort 19th century", "Warangal old photograph", "Warangal gateway"],
    "rameshwaram": ["Rameswaram temple 19th century", "Ramisseram", "Rameswaram corridor old photograph"],
    "tirupati": ["Tirupati 19th century", "Tripati temple", "Tirupati old photograph"],
    "lepakshi": ["Lepakshi 19th century", "Lepakshi old photograph", "Lepakshi Nandi old"],
    "red-fort": ["Red Fort Delhi 1850s", "Lahore Gate Delhi Fort", "Delhi Fort old photograph"],
    "humayuns-tomb": ["Humayun's Tomb 1860s", "Humayoon tomb Delhi", "Humayun tomb old photograph"],
    "india-gate": ["All India War Memorial 1931", "India Gate construction", "India Gate 1930s"],
    "lotus-temple": ["Bahai House of Worship New Delhi 1986", "Lotus Temple construction"],
    "fatehpur-sikri": ["Futtehpore Sikri", "Fatehpur Sikri 19th century", "Buland Darwaza old photograph"],
    "somnath": ["Somnath temple ruins 1869", "Somnath Patan old photograph", "Somnath temple 19th century"],
    "dwarkadhish": ["Dwarka temple 19th century", "Dwarka old photograph", "Dwarkadhish old photograph"],
    "kanyakumari": ["Cape Comorin 19th century", "Cape Comorin old photograph", "Kanyakumari temple old"],
    "birla-mandir": ["Birla Mandir Hyderabad 1970s", "Naubat Pahad Hyderabad"],
    "golconda": ["Golconda fort 19th century", "Golconda tombs old photograph", "Golkonda Hyderabad 1880s"],
    "charminar": ["Char Minar Hyderabad 1880s", "Charminar old photograph", "Charminar Deen Dayal"],
    "chittorgarh": ["Chittore", "Chittor tower of victory 19th century", "Chitorgarh old photograph"],
    "jaisalmer": ["Jeysulmere", "Jaisalmer fort 19th century", "Jaisalmer old photograph"],
    "elephanta": ["Elephanta cave 19th century", "Elephanta Trimurti old photograph", "Elephanta island 1860s"],
    "sarnath": ["Dhamek stupa 19th century", "Sarnath excavation", "Sarnath old photograph"],
    "rani-ki-vav": ["Rani ki Vav excavation", "Patan stepwell old photograph"],
    "kaziranga": ["Kaziranga 1930s", "Kaziranga rhinoceros old photograph"],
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


def standard_thumb(info) -> str:
    """URL of the largest standard-width thumbnail no wider than the original."""
    url, width = info.get("url", "").split("?")[0], info.get("width", 0)  # drop utm_* tracking params
    step = next((w for w in THUMB_STEPS if width > w), None)
    if not step or "/commons/" not in url:
        return ""
    head, name = url.rsplit("/", 1)
    thumb = head.replace("/commons/", "/commons/thumb/", 1) + f"/{name}/{step}px-{name}"
    return thumb + (".jpg" if name.lower().endswith((".tif", ".tiff")) else "")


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
        thumb = standard_thumb(info)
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
        queries[key.strip()] = [text.strip()]

    ids = [loc["id"] for loc in requests.get(LOCATIONS_API, timeout=10).json()]
    unresolved = []
    for site_id in ids:
        if args.ids and site_id not in args.ids:
            continue
        target = HISTORICAL / f"{site_id}-historical.jpg"
        if not args.force and target.exists() and target.stat().st_size >= MIN_REAL_BYTES:
            continue
        terms = queries.get(site_id, [f"{site_id.replace('-', ' ')} 19th century"])
        terms = [terms] if isinstance(terms, str) else terms
        picks, seen = [], set()
        for term in terms:
            for c in candidates(term):
                if c["title"] not in seen:
                    seen.add(c["title"])
                    picks.append(c)
            if len(picks) > args.skip:
                break
        query = " / ".join(terms)
        picks = picks[args.skip:]
        if not picks:
            unresolved.append(site_id)
            print(f"[none]  {site_id}: nothing public-domain before {CUTOFF_YEAR} for '{query}'")
            continue
        data = None
        for pick in picks[:4]:
            try:
                data = polite_get(pick["url"]).content
                break
            except requests.HTTPError as exc:
                print(f"        skip {pick['title']}: {exc.response.status_code}")
        if data is None:
            unresolved.append(site_id)
            continue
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
