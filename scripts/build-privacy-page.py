"""Builds docs/privacy/index.html (served by GitHub Pages) from docs/PRIVACY_POLICY.md.

Run after editing the policy:  python3 scripts/build-privacy-page.py
Handles the Markdown the policy uses: headings, paragraphs, bullet lists, tables, bold, italics, code, links.
"""

import html
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'docs' / 'PRIVACY_POLICY.md'
OUT = ROOT / 'docs' / 'privacy' / 'index.html'


def inline(t: str) -> str:
    t = html.escape(t, quote=False)
    t = re.sub(r'`([^`]+)`', r'<code>\1</code>', t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'(?<![\w*])[_*](.+?)[_*](?![\w*])', r'<em>\1</em>', t)
    t = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', r'<a href="\2">\1</a>', t)
    return t


def convert(lines: list[str]) -> str:
    out: list[str] = []
    i, n = 0, len(lines)
    while i < n:
        line = lines[i]
        if not line.strip():
            i += 1
        elif line.startswith('#'):
            k = len(line) - len(line.lstrip('#'))
            out.append(f'<h{k}>{inline(line[k:].strip())}</h{k}>')
            i += 1
        elif line.startswith('|'):
            rows = []
            while i < n and lines[i].startswith('|'):
                rows.append([c.strip() for c in lines[i].strip().strip('|').split('|')])
                i += 1
            head = ''.join(f'<th>{inline(c)}</th>' for c in rows[0])
            body = ''.join('<tr>' + ''.join(f'<td>{inline(c)}</td>' for c in r) + '</tr>' for r in rows[2:])
            out.append(f'<table><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table>')
        elif line.startswith('- '):
            items: list[str] = []
            while i < n and (lines[i].startswith('- ') or (items and lines[i].startswith('  '))):
                if lines[i].startswith('- '):
                    items.append(lines[i][2:])
                else:
                    items[-1] += ' ' + lines[i].strip()
                i += 1
            out.append('<ul>' + ''.join(f'<li>{inline(x)}</li>' for x in items) + '</ul>')
        else:
            para = []
            while i < n and lines[i].strip() and not lines[i].startswith(('#', '|', '- ')):
                para.append(lines[i].strip())
                i += 1
            out.append(f'<p>{inline(" ".join(para))}</p>')
    return '\n'.join(out)


STYLE = """
body{font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif;background:#F4F5F6;color:#101211;margin:0}
main{max-width:760px;margin:0 auto;padding:40px 22px 64px}h1{font-size:30px;line-height:1.2}h2{font-size:20px;margin-top:32px}
a{color:#0B8C64}code{background:#E2E5E3;padding:1px 5px;border-radius:4px;font-size:14px}
table{border-collapse:collapse;width:100%;font-size:14px;margin:12px 0}
th,td{border:1px solid #CDD2CF;padding:8px;text-align:left;vertical-align:top}th{background:#ECEEED}
"""

page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Foltiva — Privacy Policy</title><style>{STYLE}</style></head>
<body><main>
{convert(SRC.read_text(encoding='utf-8').split(chr(10)))}
</main></body></html>
"""

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(page, encoding='utf-8')
print(f'wrote {OUT.relative_to(ROOT)}')
