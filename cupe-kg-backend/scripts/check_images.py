"""Verify every site has an optimised photo, a thumbnail, and valid credits.

Usage: venv\\Scripts\\python scripts\\check_images.py
Exit code 0 when everything is OK, 1 otherwise.
"""
import json
import sys
from pathlib import Path

import requests
from PIL import Image

API = "http://localhost:5000/api/locations"
IMAGES = Path(__file__).resolve().parents[2] / "cupe-kg-frontend" / "public" / "assets" / "images"
MAX_BYTES = 400 * 1024
MIN_BYTES = 10 * 1024
MAX_WIDTH = 1600
THUMB_WIDTH = 400


def main() -> int:
    ids = [loc["id"] for loc in requests.get(API, timeout=10).json()]
    credits_path = IMAGES / "credits.json"
    credits = json.loads(credits_path.read_text(encoding="utf-8")) if credits_path.exists() else {}
    failures = []

    for site_id in ids:
        main_img = IMAGES / f"{site_id}.jpg"
        if not main_img.exists():
            failures.append(f"{site_id}: missing {main_img.name}")
        else:
            size = main_img.stat().st_size
            if not MIN_BYTES <= size <= MAX_BYTES:
                failures.append(f"{site_id}: {main_img.name} is {size // 1024} KB")
            try:
                with Image.open(main_img) as im:
                    if im.width > MAX_WIDTH:
                        failures.append(f"{site_id}: {main_img.name} is {im.width}px wide")
            except Exception as exc:  # noqa: BLE001
                failures.append(f"{site_id}: {main_img.name} unreadable ({exc})")

        thumb = IMAGES / "thumbs" / f"{site_id}.jpg"
        if not thumb.exists():
            failures.append(f"{site_id}: missing thumbs/{thumb.name}")
        else:
            with Image.open(thumb) as im:
                if im.width != THUMB_WIDTH:
                    failures.append(f"{site_id}: thumb is {im.width}px wide")

    for site_id, credit in credits.items():
        if site_id not in ids:
            failures.append(f"credits.json: unknown id {site_id}")
        for field in ("author", "license", "sourceUrl"):
            if not str(credit.get(field, "")).strip():
                failures.append(f"credits.json: {site_id} missing {field}")

    for hist in (IMAGES / "historical").glob("*.jpg"):
        if hist.stat().st_size > 1024 and hist.stat().st_size > MAX_BYTES:
            failures.append(f"historical/{hist.name} is {hist.stat().st_size // 1024} KB")

    if failures:
        print("\n".join(failures))
        print(f"\n{len(failures)} problem(s)")
        return 1
    print("all images OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
