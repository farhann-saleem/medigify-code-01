#!/usr/bin/env python3
"""Make Medigify's link-preview images and icons from the brain logo.

  python3 scripts/brand/make_assets.py

Writes to frontend/public/brand/ and frontend/app/favicon.ico:
  og-image.png                                                1200x630 link preview (the logo)
  icon-192.png, icon-512.png                                  app icons
  icon-maskable-192.png, icon-maskable-512.png                Android adaptive icons
  apple-touch-icon.png                                        iPhone home screen (180)
  favicon-32.png + app/favicon.ico (16/32/48)                 browser tab

The preview is rendered from share-card.html in headless Chrome (a throwaway
profile, nothing shared with your own Chrome). Icons are drawn with Pillow:
the brain in ice (#DCE8E6) on graphite (#172226).
Needs: google-chrome, Pillow.
"""

import functools
import http.server
import shutil
import subprocess
import tempfile
import threading
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / 'frontend' / 'public' / 'brand'
FAVICON = ROOT / 'frontend' / 'app' / 'favicon.ico'

GRAPHITE = (0x17, 0x22, 0x26, 255)
ICE = (0xDC, 0xE8, 0xE6, 255)


def render_previews():
    chrome = shutil.which('google-chrome') or shutil.which('chromium') or shutil.which('chromium-browser')
    if not chrome:
        raise SystemExit('google-chrome not found')
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(HERE))
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    port = server.server_address[1]
    try:
        with tempfile.TemporaryDirectory() as profile:
            for out in [OUT / 'og-image.png']:
                subprocess.run([
                    chrome, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
                    f'--user-data-dir={profile}', '--force-device-scale-factor=1',
                    '--window-size=1200,630', '--virtual-time-budget=6000',
                    f'--screenshot={out}', f'http://127.0.0.1:{port}/share-card.html',
                ], check=True, capture_output=True)
                im = Image.open(out)
                if im.size != (1200, 630):
                    im.crop((0, 0, 1200, 630)).save(out)
                print(f'  {out.relative_to(ROOT)}  {Image.open(out).size}')
    finally:
        server.shutdown()


def brain_mask(thickness: int) -> Image.Image:
    """Square alpha mask of the brain, strokes thickened for small sizes."""
    a = Image.open(HERE / 'mask-brain.png').split()[3]
    s = max(a.size)
    sq = Image.new('L', (s, s), 0)
    sq.paste(a, ((s - a.size[0]) // 2, (s - a.size[1]) // 2))
    if thickness:
        sq = sq.filter(ImageFilter.MaxFilter(thickness)).filter(ImageFilter.GaussianBlur(1.5))
    return sq.point(lambda v: 255 if v > 128 else v * 2)


def icon(size: int, brain_share: float, thickness: int, radius: float = 0.0) -> Image.Image:
    """Graphite square (optionally rounded) with the ice brain centred."""
    big = size * 4  # draw large, shrink once: smooth edges
    canvas = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    bg = Image.new('L', (big, big), 0)
    ImageDraw.Draw(bg).rounded_rectangle((0, 0, big - 1, big - 1), radius=int(big * radius), fill=255)
    canvas.paste(Image.new('RGBA', (big, big), GRAPHITE), (0, 0), bg)
    w = int(big * brain_share)
    m = brain_mask(thickness).resize((w, w), Image.LANCZOS)
    off = ((big - w) // 2, (big - w) // 2 + int(big * 0.01))
    canvas.paste(Image.new('RGBA', (w, w), ICE), off, m)
    return canvas.resize((size, size), Image.LANCZOS)


def make_icons():
    # App / home screen: full square (the phone rounds the corners itself).
    icon(512, 0.70, 7).save(OUT / 'icon-512.png')
    icon(192, 0.70, 11).save(OUT / 'icon-192.png')
    icon(180, 0.66, 11).save(OUT / 'apple-touch-icon.png')
    # Android adaptive: keep the brain inside the centre safe zone.
    icon(512, 0.56, 7).save(OUT / 'icon-maskable-512.png')
    icon(192, 0.56, 11).save(OUT / 'icon-maskable-192.png')
    # Browser tab: rounded tile so it shows on light and dark tab bars.
    icon(32, 0.80, 21, radius=0.22).save(OUT / 'favicon-32.png')
    tile = icon(256, 0.80, 21, radius=0.22)
    tile.save(FAVICON, sizes=[(16, 16), (32, 32), (48, 48)])
    for p in ['icon-512.png', 'icon-192.png', 'apple-touch-icon.png', 'icon-maskable-512.png', 'icon-maskable-192.png', 'favicon-32.png']:
        print(f'  {(OUT / p).relative_to(ROOT)}')
    print(f'  {FAVICON.relative_to(ROOT)}')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    print('Link preview:')
    render_previews()
    print('Icons:')
    make_icons()
