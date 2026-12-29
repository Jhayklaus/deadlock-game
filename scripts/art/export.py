"""Turn finished renders into what the site serves.

    python scripts/art/export.py <folder of renders>

Shrinks every picture, saves it as WebP under `public/art`, and puts together
the app icon and the card people see when somebody shares a link.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

SRC = Path(sys.argv[1])
ROOT = Path(__file__).resolve().parents[2] / 'public'
OUT = ROOT / 'art'

ROOM = (12, 88, 72)
BRASS = (255, 197, 46)


def load(path):
    return Image.open(SRC / path).convert('RGBA')


def fade_floor(im, by=0.16):
    """The floor's shadow runs out of the picture. Let it die away instead."""
    a = np.asarray(im).astype(np.float32)
    h, w = a.shape[:2]
    # Shadow is see-through and close to black. Anything with colour is a person.
    dark = np.clip((90 - a[..., :3].max(axis=2)) / 50, 0, 1) * np.clip((235 - a[..., 3]) / 40, 0, 1)
    x, y = np.arange(w) / w, np.arange(h) / h
    ease = lambda t: np.clip(t / by, 0, 1) ** 1.5
    edge = np.minimum(ease(x), ease(1 - x))[None, :] * np.minimum(1, np.clip((1 - y) / (by * 0.7), 0, 1))[:, None]
    a[..., 3] *= 1 - dark * (1 - edge)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def save(im, path, quality=84):
    to = OUT / f'{path}.webp'
    to.parent.mkdir(parents=True, exist_ok=True)
    im.save(to, quality=quality, alpha_quality=90, method=6)


def fit(im, width):
    return im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)


for folder, width in (('faces', 256), ('crew', 384), ('roles', 520), ('props', 440)):
    for f in sorted((SRC / folder).glob('*.png')):
        im = load(f.relative_to(SRC))
        if folder in ('roles', 'props', 'crew'):
            im = fade_floor(im)
        save(fit(im, min(width, im.width)), f'{folder}/{f.stem}')

for f in sorted((SRC / 'scenes').glob('*.png')):
    if f.stem in ('logo', 'badge'):
        continue
    save(fit(fade_floor(load(f.relative_to(SRC)), 0.08), {'lineup': 1600, 'door': 660}.get(f.stem, 1000)), f'scenes/{f.stem}')

logo = load('scenes/logo.png')
logo = fit(logo.crop(logo.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()), 1400)
save(logo, 'logo', 88)
print('logo', logo.size)

# ── The app icon: the boss, on brass ──
bust = load('scenes/badge.png').resize((1024, 1024), Image.LANCZOS)


def icon(size, corner):
    im = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
    mask = Image.new('L', (1024, 1024), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, 1023, 1023), corner, fill=255)
    face = Image.new('RGBA', (1024, 1024), (*BRASS, 255))
    face.alpha_composite(bust)
    im.paste(face, (0, 0), mask)
    return im.resize((size, size), Image.LANCZOS)


save(icon(256, 0), 'badge')
icon(192, 230).save(ROOT / 'icon-192.png', optimize=True)
icon(180, 0).convert('RGB').save(ROOT / 'apple-touch-icon.png', optimize=True)
icon(512, 0).convert('RGB').save(ROOT / 'icon-512.png', optimize=True)

# ── The link card ──
card = Image.new('RGBA', (1200, 630), (*ROOM, 255))
draw = ImageDraw.Draw(card)
for y in range(-20, 630, 84):
    draw.rectangle((0, y, 1200, y + 3), fill=(20, 98, 81, 255))
top = fit(logo, 880)
card.alpha_composite(top, (160, 46))
line = fit(fade_floor(load('scenes/lineup.png'), 0.08), 1180)
card.alpha_composite(line, (10, 630 - line.height + 18))
card.convert('RGB').save(ROOT / 'share.jpg', quality=86, optimize=True)
