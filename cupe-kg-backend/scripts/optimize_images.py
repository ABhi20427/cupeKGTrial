"""Resize and recompress site photos, and write 400px thumbnails.

Originals are copied once to _cleanup_backup/images-original/ before being replaced.

Usage: venv\\Scripts\\python scripts\\optimize_images.py
"""
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
IMAGES = ROOT / "cupe-kg-frontend" / "public" / "assets" / "images"
BACKUP = ROOT / "_cleanup_backup" / "images-original"
MAX_WIDTH = 1600
THUMB_WIDTH = 400
MAX_BYTES = 400 * 1024
MIN_REAL_BYTES = 1024  # smaller files are text placeholders, not images


def save_jpeg(im: Image.Image, path: Path, max_bytes: int) -> Image.Image:
    """Save under max_bytes: lower the quality first, then shrink 10% at a time. Returns what was saved."""
    while True:
        for quality in (80, 74, 68, 62, 56):
            im.save(path, "JPEG", quality=quality, optimize=True, progressive=True)
            if path.stat().st_size <= max_bytes:
                return im
        im = im.resize((round(im.width * 0.9), round(im.height * 0.9)), Image.LANCZOS)


def optimise(path: Path, make_thumb: bool) -> str:
    rel = path.relative_to(IMAGES)
    backup = BACKUP / rel
    if not backup.exists():
        backup.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, backup)

    # Always start from the untouched original, so re-runs never re-compress a compressed file.
    with Image.open(backup) as src:
        im = ImageOps.exif_transpose(src).convert("RGB")

    if im.width > MAX_WIDTH:
        im = im.resize((MAX_WIDTH, round(im.height * MAX_WIDTH / im.width)), Image.LANCZOS)
    im = save_jpeg(im, path, MAX_BYTES)

    if make_thumb:
        thumb = im.resize((THUMB_WIDTH, round(im.height * THUMB_WIDTH / im.width)), Image.LANCZOS)
        thumb_path = IMAGES / "thumbs" / path.name
        thumb_path.parent.mkdir(exist_ok=True)
        save_jpeg(thumb, thumb_path, 80 * 1024)

    return f"{rel}: {im.width}px, {path.stat().st_size // 1024} KB"


def main() -> int:
    for path in sorted(IMAGES.glob("*.jpg")):
        if path.stat().st_size < MIN_REAL_BYTES:
            continue
        print(optimise(path, make_thumb=True))
    for path in sorted((IMAGES / "historical").glob("*.jpg")):
        if path.stat().st_size < MIN_REAL_BYTES:
            continue
        print(optimise(path, make_thumb=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
