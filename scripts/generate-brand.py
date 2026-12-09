"""Generates Foltiva's brand assets (SVGs and app-icon PNGs) from one geometric definition.

The mark is a wallet with two bank-style cards tucked into it: a dark card behind and an
emerald card with a chip in front, peeking out of an emerald wallet with a stitch line and a
flap with a clasp.

Run: python3 scripts/generate-brand.py
Writes assets/brand/*.svg, assets/brand/foltiva-icon.png and the Expo icon/splash PNGs in assets/.
Requires Pillow (pip install pillow) for the PNGs.
"""
from pathlib import Path

LIGHT_BG = "#F4F5F6"
DARK_BG = "#0E0F11"

# Palettes: the app icon uses LIGHT; DARK swaps the back card to white for the dark-mode splash.
LIGHT = dict(card_back="#0E0F11", card_front="#34D399", chip="#F6D77A", chip_line=("#B8892B", 0.55),
             wallet="#10B981", stitch=("#FFFFFF", 0.32), flap="#0B8A60", clasp="#F4F5F6")
DARK = dict(LIGHT, card_back="#F4F5F6")

# Geometry on a 1024 canvas. Angles are clockwise degrees (SVG convention).
FRONT_CENTER = (555, 395)
CARD_BACK = dict(box=(255, 215, 705, 505), r=46, angle=-9)
CARD_FRONT = dict(box=(320, 250, 790, 540), r=46, angle=7, center=FRONT_CENTER)
CHIP = dict(box=(390, 300, 490, 376), r=16, angle=7, center=FRONT_CENTER)
CHIP_LINES = [
    dict(box=(390, 334, 490, 342), r=4, angle=7, center=FRONT_CENTER),
    dict(box=(436, 300, 444, 376), r=4, angle=7, center=FRONT_CENTER),
]
WALLET = dict(box=(190, 430, 834, 815), r=92)
STITCH = dict(box=(232, 472, 792, 480), r=4)
FLAP = dict(box=(600, 540, 880, 712), r=78)
CLASP = dict(center=(790, 626), r=30)

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
BRAND = ASSETS / "brand"


def _center(shape):
    x0, y0, x1, y1 = shape["box"]
    return shape.get("center", ((x0 + x1) / 2, (y0 + y1) / 2))


def _color(value):
    return value if isinstance(value, str) else value[0]


def _alpha(value):
    return 1.0 if isinstance(value, str) else value[1]


def _layers(p, mono):
    """(shape, color) pairs from back to front; mono drops detail and paints one color."""
    if mono:
        return [(CARD_BACK, mono), (CARD_FRONT, mono), (WALLET, mono)]
    return [
        (CARD_BACK, p["card_back"]),
        (CARD_FRONT, p["card_front"]),
        (CHIP, p["chip"]),
        *[(line, p["chip_line"]) for line in CHIP_LINES],
        (WALLET, p["wallet"]),
        (STITCH, p["stitch"]),
        (FLAP, p["flap"]),
    ]


# ---------- SVG ----------

def _rect_svg(shape, fill) -> str:
    x0, y0, x1, y1 = shape["box"]
    rot = ""
    if shape.get("angle"):
        cx, cy = _center(shape)
        rot = f' transform="rotate({shape["angle"]} {cx} {cy})"'
    op = "" if _alpha(fill) == 1 else f' opacity="{_alpha(fill)}"'
    return (f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" rx="{shape["r"]}" '
            f'fill="{_color(fill)}"{op}{rot}/>')


def mark_svg(p=LIGHT, mono: str | None = None, scale: float = 1.0) -> str:
    parts = [_rect_svg(shape, fill) for shape, fill in _layers(p, mono)]
    if not mono:
        cx, cy = CLASP["center"]
        parts.append(f'<circle cx="{cx}" cy="{cy}" r="{CLASP["r"]}" fill="{p["clasp"]}"/>')
    body = "\n    ".join(parts)
    tr = f"translate(512 512) scale({scale}) translate(-512 -512)"
    return f'<g transform="{tr}">\n    {body}\n  </g>'


def svg(body: str) -> str:
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">\n  '
        f"{body}\n</svg>\n"
    )


# ---------- PNG (Pillow, 4x supersampled) ----------

def render_png(path: Path, size: int, *, bg: str | None, tile_radius: int = 0, palette=LIGHT,
               mono: str | None = None, scale: float = 1.0, mark: bool = True) -> None:
    from PIL import Image, ImageColor, ImageDraw

    ss = 4
    n = 1024 * ss

    def rgba(value):
        r, g, b = ImageColor.getrgb(_color(value))[:3]
        return (r, g, b, round(255 * _alpha(value)))

    def tx(x, y):
        return ((512 + (x - 512) * scale) * ss, (512 + (y - 512) * scale) * ss)

    def rect(img, shape, fill):
        layer = Image.new("RGBA", (n, n), (0, 0, 0, 0))
        x0, y0, x1, y1 = shape["box"]
        (a, b), (c, d) = tx(x0, y0), tx(x1, y1)
        ImageDraw.Draw(layer).rounded_rectangle((a, b, c, d), radius=shape["r"] * scale * ss, fill=rgba(fill))
        if shape.get("angle"):
            cx, cy = tx(*_center(shape))
            # Pillow rotates counter-clockwise for positive angles.
            layer = layer.rotate(-shape["angle"], resample=Image.BICUBIC, center=(cx, cy))
        img.alpha_composite(layer)

    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    if bg:
        d = ImageDraw.Draw(img)
        if tile_radius:
            d.rounded_rectangle((0, 0, n - 1, n - 1), radius=tile_radius * ss, fill=bg)
        else:
            d.rectangle((0, 0, n, n), fill=bg)

    if mark:
        for shape, fill in _layers(palette, mono):
            rect(img, shape, fill)
        if not mono:
            cx, cy = tx(*CLASP["center"])
            r = CLASP["r"] * scale * ss
            ImageDraw.Draw(img).ellipse((cx - r, cy - r, cx + r, cy + r), fill=rgba(palette["clasp"]))

    img = img.resize((size, size), Image.LANCZOS)
    if bg and not tile_radius:
        img = img.convert("RGB")  # store icons must not carry transparency
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, optimize=True)


def main() -> None:
    BRAND.mkdir(parents=True, exist_ok=True)
    files = {
        # Rounded app tile — docs, store previews, marketing.
        "foltiva-icon.svg": svg(f'<rect width="1024" height="1024" rx="230" fill="{LIGHT_BG}"/>\n  ' + mark_svg()),
        # Full-bleed square — iOS applies its own corner mask.
        "foltiva-icon-ios.svg": svg(f'<rect width="1024" height="1024" fill="{LIGHT_BG}"/>\n  ' + mark_svg()),
        # Mark only, transparent (light and dark surfaces).
        "foltiva-mark.svg": svg(mark_svg()),
        "foltiva-mark-dark.svg": svg(mark_svg(DARK)),
        "foltiva-mark-mono.svg": svg(mark_svg(mono="#111214")),
        # Android adaptive icon: keep the mark inside the 66% safe zone.
        "android-foreground.svg": svg(mark_svg(scale=0.62)),
        "android-background.svg": svg(f'<rect width="1024" height="1024" fill="{LIGHT_BG}"/>'),
        "android-monochrome.svg": svg(mark_svg(mono="#FFFFFF", scale=0.62)),
    }
    for name, content in files.items():
        (BRAND / name).write_text(content)

    try:
        import PIL  # noqa: F401
    except ImportError:
        print("Pillow not installed: SVGs written, PNGs skipped.")
        return

    render_png(ASSETS / "icon.png", 1024, bg=LIGHT_BG)
    render_png(ASSETS / "splash-icon.png", 1024, bg=None)
    render_png(ASSETS / "splash-icon-dark.png", 1024, bg=None, palette=DARK)
    render_png(ASSETS / "android-icon-foreground.png", 1024, bg=None, scale=0.62)
    render_png(ASSETS / "android-icon-background.png", 1024, bg=LIGHT_BG, mark=False)
    render_png(ASSETS / "android-icon-monochrome.png", 1024, bg=None, mono="#FFFFFF", scale=0.62)
    render_png(ASSETS / "favicon.png", 48, bg=LIGHT_BG, tile_radius=230)
    render_png(BRAND / "foltiva-icon.png", 1024, bg=LIGHT_BG, tile_radius=230)
    print("Brand assets written.")


if __name__ == "__main__":
    main()
