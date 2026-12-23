#!/usr/bin/env python3
"""Render the site's favicons from the app's launcher icon master (needs Pillow).

    python3 scripts/make_favicons.py ../pacemaker

The master is a 512 px orange disc with the runner on a transparent background, so the browser favicons keep the
round shape with transparent corners and still show on Safari's dark tab bar. The Apple touch icon is square and
opaque (iOS rounds it): the disc's orange fills the corners.
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

SITE = Path(__file__).resolve().parent.parent
MASTER = "supporting-files/launcher/launcher.png"
PNG_SIZES = {"favicon.png": 48, "favicon-96.png": 96, "favicon-192.png": 192}
ICO_SIZES = [16, 32, 48]
TOUCH_SIZE = 180


def scaled(image: Image.Image, size: int) -> Image.Image:
    return image.resize((size, size), Image.LANCZOS)


def touch_icon(master: Image.Image) -> Image.Image:
    """Square, opaque: the disc's colour behind the whole icon"""
    disc = master.getpixel((master.width // 8, master.height // 2))
    background = Image.new("RGBA", master.size, disc[:3] + (255,))
    background.alpha_composite(master)
    return scaled(background.convert("RGB"), TOUCH_SIZE)


def main(app: Path) -> None:
    master = Image.open(app / MASTER).convert("RGBA")
    for name, size in PNG_SIZES.items():
        scaled(master, size).save(SITE / name, optimize=True)
    master.save(SITE / "favicon.ico", sizes=[(s, s) for s in ICO_SIZES])
    touch_icon(master).save(SITE / "apple-touch-icon.png", optimize=True)
    print("favicon.ico, " + ", ".join(PNG_SIZES) + ", apple-touch-icon.png")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else SITE.parent / "pacemaker")
