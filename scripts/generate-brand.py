"""Generates Foltiva's brand assets (SVGs and app-icon PNGs) from one geometric definition.

The mark is an "F" built from cards: a white card standing on edge (the stem) and two
emerald cards laid across it as the arms. The arms sit in front of the stem with a thin
cut-out around them, like cards stacked in a wallet.

Run: python3 scripts/generate-brand.py
Writes assets/brand/*.svg, assets/brand/foltiva-icon.png and the Expo icon PNGs in assets/.
Requires Pillow (pip install pillow) for the PNGs.
"""
from pathlib import Path

BG = "#0E0F11"
STEM = "#F4F5F6"
TOP = "#34D399"  # upper arm, front
MID = "#10B981"  # middle arm
GAP = 24  # cut-out between the stem and the arms
OFFSET_X = -38  # optical centring of the F on the canvas

# (x, y, w, h, r) on a 1024 canvas, before OFFSET_X.
STEM_R = (300, 232, 160, 560, 54)
TOP_R = (380, 232, 420, 160, 54)
MID_R = (380, 480, 310, 150, 54)
STRIPE_R = (600, 298, 150, 26, 13)  # "magnetic stripe" on the top card

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
BRAND = ASSETS / "brand"


# ---------- SVG ----------

def _rect(r, **attrs) -> str:
    x, y, w, h, rx = r
    extra = " ".join(f'{k.replace("_", "-")}="{v}"' for k, v in attrs.items())
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" {extra}/>'


def mark_svg(mono: str | None = None, scale: float = 1.0) -> str:
    s, t, m = (mono, mono, mono) if mono else (STEM, TOP, MID)
    tr = f"translate(512 512) scale({scale}) translate(-512 -512) translate({OFFSET_X} 0)"
    stripe = "" if mono else _rect(STRIPE_R, fill=BG, opacity="0.16")
    return f"""<defs>
    <mask id="gap" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
      <rect width="1024" height="1024" fill="#fff"/>
      {_rect(TOP_R, fill="#000", stroke="#000", stroke_width=GAP * 2)}
      {_rect(MID_R, fill="#000", stroke="#000", stroke_width=GAP * 2)}
    </mask>
  </defs>
  <g transform="{tr}">
    <g mask="url(#gap)">{_rect(STEM_R, fill=s)}</g>
    {_rect(MID_R, fill=m)}
    {_rect(TOP_R, fill=t)}
    {stripe}
  </g>"""


def svg(body: str) -> str:
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">\n  '
        f"{body}\n</svg>\n"
    )


# ---------- PNG (Pillow, 4x supersampled) ----------

def render_png(path: Path, size: int, *, bg: str | None, tile_radius: int = 0, mono: str | None = None,
               scale: float = 1.0, mark: bool = True) -> None:
    from PIL import Image, ImageDraw

    ss = 4
    n = 1024 * ss
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    if bg:
        d = ImageDraw.Draw(img)
        if tile_radius:
            d.rounded_rectangle((0, 0, n - 1, n - 1), radius=tile_radius * ss, fill=bg)
        else:
            d.rectangle((0, 0, n, n), fill=bg)

    if mark:
        def box(r, grow=0):
            x, y, w, h, rx = r
            x += OFFSET_X
            # scale around the canvas centre
            cx = cy = 512
            x0 = cx + (x - grow - cx) * scale
            y0 = cy + (y - grow - cy) * scale
            x1 = cx + (x + w + grow - cx) * scale
            y1 = cy + (y + h + grow - cy) * scale
            return [v * ss for v in (x0, y0, x1, y1)], (rx + grow) * scale * ss

        s, t, m = (mono, mono, mono) if mono else (STEM, TOP, MID)

        # Stem on its own layer, with the arms (+ gap) erased from it.
        stem = Image.new("RGBA", (n, n), (0, 0, 0, 0))
        sd = ImageDraw.Draw(stem)
        b, rad = box(STEM_R)
        sd.rounded_rectangle(b, radius=rad, fill=s)
        cut = Image.new("L", (n, n), 255)
        cd = ImageDraw.Draw(cut)
        for r in (TOP_R, MID_R):
            b, rad = box(r, GAP)
            cd.rounded_rectangle(b, radius=rad, fill=0)
        stem.putalpha(Image.composite(stem.getchannel("A"), Image.new("L", (n, n), 0), cut))
        img.alpha_composite(stem)

        d = ImageDraw.Draw(img)
        for r, color in ((MID_R, m), (TOP_R, t)):
            b, rad = box(r)
            d.rounded_rectangle(b, radius=rad, fill=color)
        if not mono:
            overlay = Image.new("RGBA", (n, n), (0, 0, 0, 0))
            od = ImageDraw.Draw(overlay)
            b, rad = box(STRIPE_R)
            r_, g_, b_ = (int(BG[i:i + 2], 16) for i in (1, 3, 5))
            od.rounded_rectangle(b, radius=rad, fill=(r_, g_, b_, int(255 * 0.16)))
            img.alpha_composite(overlay)

    img = img.resize((size, size), Image.LANCZOS)
    if bg and not tile_radius:
        img = img.convert("RGB")  # store icons must not carry transparency
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, optimize=True)


def main() -> None:
    BRAND.mkdir(parents=True, exist_ok=True)
    for old in BRAND.glob("kardly-*"):
        old.unlink()

    files = {
        # Rounded app tile — docs, store previews, marketing.
        "foltiva-icon.svg": svg(f'<rect width="1024" height="1024" rx="230" fill="{BG}"/>\n  ' + mark_svg()),
        # Full-bleed square — iOS applies its own corner mask.
        "foltiva-icon-ios.svg": svg(f'<rect width="1024" height="1024" fill="{BG}"/>\n  ' + mark_svg()),
        # Mark only, transparent (splash, light/dark surfaces).
        "foltiva-mark.svg": svg(mark_svg()),
        "foltiva-mark-mono.svg": svg(mark_svg(mono="#111214")),
        # Android adaptive icon: keep the mark inside the 66% safe zone.
        "android-foreground.svg": svg(mark_svg(scale=0.62)),
        "android-background.svg": svg(f'<rect width="1024" height="1024" fill="{BG}"/>'),
        "android-monochrome.svg": svg(mark_svg(mono="#FFFFFF", scale=0.62)),
    }
    for name, content in files.items():
        (BRAND / name).write_text(content)

    try:
        import PIL  # noqa: F401
    except ImportError:
        print("Pillow not installed: SVGs written, PNGs skipped.")
        return

    render_png(ASSETS / "icon.png", 1024, bg=BG)
    render_png(ASSETS / "splash-icon.png", 1024, bg=None)
    render_png(ASSETS / "android-icon-foreground.png", 1024, bg=None, scale=0.62)
    render_png(ASSETS / "android-icon-background.png", 1024, bg=BG, mark=False)
    render_png(ASSETS / "android-icon-monochrome.png", 1024, bg=None, mono="#FFFFFF", scale=0.62)
    render_png(ASSETS / "favicon.png", 48, bg=BG, tile_radius=230)
    render_png(BRAND / "foltiva-icon.png", 1024, bg=BG, tile_radius=230)
    print("Brand assets written.")


if __name__ == "__main__":
    main()
