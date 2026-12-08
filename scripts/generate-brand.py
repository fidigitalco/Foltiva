"""Generates Kardly's brand SVGs from one geometric definition.

The mark is a "K" built from cards: a white card standing on edge (stem) and two
emerald cards fanned out from it, the front one stacked over the back one.
Run: python3 scripts/generate-brand.py  (writes assets/brand/*.svg)
"""
from pathlib import Path

BG = "#0E0F11"
STEM = "#F4F5F6"
FRONT = "#34D399"
BACK = "#10B981"
GAP = 24  # cut-out between the stacked cards

STEM_RECT = 'x="268" y="232" width="160" height="560" rx="54"'
CARD = 'x="470" y="432" width="380" height="160" rx="54"'
FRONT_T = "rotate(-42 520 512)"
BACK_T = "rotate(42 520 512)"
STRIPE = 'x="630" y="476" width="180" height="26" rx="13"'


def mark(mono: str | None = None, offset=-22, scale=1.0) -> str:
    """Mark geometry on a 1024 canvas, transparent background. `mono` paints everything one color."""
    s, f, b = (mono, mono, mono) if mono else (STEM, FRONT, BACK)
    # Scale around the canvas centre, then nudge for optical centring.
    tr = f"translate(512 512) scale({scale}) translate(-512 -512) translate({offset} 0)"
    stripe = "" if mono else f'<rect {STRIPE} fill="{BG}" opacity="0.16" transform="{FRONT_T}"/>'
    return f"""<defs>
    <mask id="gap" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
      <rect width="1024" height="1024" fill="#fff"/>
      <rect {CARD} transform="{FRONT_T}" fill="#000" stroke="#000" stroke-width="{GAP * 2}"/>
    </mask>
  </defs>
  <g transform="{tr}">
    <rect {STEM_RECT} fill="{s}"/>
    <g mask="url(#gap)"><rect {CARD} transform="{BACK_T}" fill="{b}"/></g>
    <rect {CARD} transform="{FRONT_T}" fill="{f}"/>
    {stripe}
  </g>"""


def svg(body: str) -> str:
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">\n  {body}\n</svg>\n'


out = Path(__file__).resolve().parent.parent / "assets" / "brand"
out.mkdir(parents=True, exist_ok=True)
files = {
    # Rounded app tile — for docs, stores previews, marketing.
    "kardly-icon.svg": svg(f'<rect width="1024" height="1024" rx="230" fill="{BG}"/>\n  ' + mark()),
    # Full-bleed square — iOS applies its own corner mask.
    "kardly-icon-ios.svg": svg(f'<rect width="1024" height="1024" fill="{BG}"/>\n  ' + mark()),
    # Mark only, transparent (splash, light/dark surfaces).
    "kardly-mark.svg": svg(mark()),
    # Android adaptive foreground: keep the mark inside the 66% safe zone.
    "android-foreground.svg": svg(mark(scale=0.62)),
    "android-background.svg": svg(f'<rect width="1024" height="1024" fill="{BG}"/>'),
    "android-monochrome.svg": svg(mark(mono="#FFFFFF", scale=0.62)),
    "kardly-mark-mono.svg": svg(mark(mono="#111214")),
}
for name, content in files.items():
    (out / name).write_text(content)
    print("wrote", name)
