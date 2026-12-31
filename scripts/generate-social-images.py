"""Images locales de partage (Pillow optionnel ; aucun besoin Python pour le build).
Reproduction : python3 -m venv .cache/seo-python
.cache/seo-python/bin/pip install Pillow==13.0.0
.cache/seo-python/bin/python scripts/generate-social-images.py
Police libre DejaVu Sans ; images sans photo ni personne générée.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / 'public' / 'social'
OUT.mkdir(parents=True, exist_ok=True)
GREEN, CREAM, LIME = '#115334', '#F9F4EC', '#D3F489'
FONT = Path('/usr/share/fonts/truetype/dejavu')


def font(size, bold=False):
    return ImageFont.truetype(str(FONT / ('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf')), size)


def mark(draw, x, y, scale):
    # Reprise géométrique du symbole de public/favicon.svg.
    def points(coords):
        return [(x + a * scale, y + b * scale) for a, b in coords]
    draw.rounded_rectangle((x, y, x + 32 * scale, y + 36 * scale), radius=7 * scale, fill=GREEN)
    draw.polygon(points([(16, 5), (18.8, 10.6), (22.1, 13.1), (18.8, 15.7), (16, 21.7), (13.2, 15.7), (9.9, 13.1), (13.2, 10.6)]), fill=CREAM)
    draw.polygon(points([(16, 13.5), (18.3, 18), (20.9, 20.2), (18.3, 22.4), (16, 27.3), (13.7, 22.4), (11.1, 20.2), (13.7, 18)]), fill=CREAM)
    for left in (3, 20):
        draw.rounded_rectangle((x + left * scale, y + 31.5 * scale, x + (left + 9) * scale, y + 34.5 * scale), radius=scale, fill=CREAM)


image = Image.new('RGB', (1200, 630), CREAM)
d = ImageDraw.Draw(image)
d.rectangle((0, 0, 18, 630), fill=GREEN)
d.ellipse((875, -120, 1450, 455), fill=LIME)
d.ellipse((995, 355, 1335, 695), fill=GREEN)
mark(d, 72, 56, 2)
d.text((158, 65), 'AMOUR SOLIDARITÉ', font=font(24, True), fill=GREEN)
d.text((158, 99), 'MONDIAL', font=font(24, True), fill=GREEN)
d.text((72, 220), 'Agir ensemble.', font=font(68, True), fill=GREEN)
d.text((72, 310), 'Faire grandir', font=font(68, True), fill=GREEN)
d.text((72, 400), 'la solidarité.', font=font(68, True), fill=GREEN)
d.line((75, 535, 135, 535), fill=GREEN, width=3)
d.text((155, 519), 'Actions solidaires · Campagnes · Appels à projets', font=font(23), fill=GREEN)
image.save(OUT / 'asm-share-v1.jpg', quality=90, optimize=True, subsampling=0)
logo = Image.new('RGB', (512, 512), CREAM)
mark(ImageDraw.Draw(logo), 56, 31, 12.5)
logo.save(OUT / 'asm-mark.png', optimize=True)
assert (OUT / 'asm-share-v1.jpg').stat().st_size < 600_000
print('Images produites :', OUT)
