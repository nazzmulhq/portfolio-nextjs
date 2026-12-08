#!/usr/bin/env python3
"""Draw the blog's series covers: public/blog-assets/covers/<series>.svg.

Each cover is a code window with that series' kind of code, a side card
(a response, a validation result, the emitted SQL, a loss curve...) and the
series' own accent colour. They are shown on the home page's blog section and
on the /blog index cards. Text is ASCII only, in system fonts, so the SVGs
need no web fonts; nothing here is a logo.

    python3 scripts/blog/make_covers.py
"""

from __future__ import annotations

from pathlib import Path
from xml.sax.saxutils import escape

OUT = Path(__file__).resolve().parents[2] / "public" / "blog-assets" / "covers"

W, H = 1280, 720
MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace"
SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"

# token colours (a dark editor theme)
FG = "#d6deeb"
DIM = "#6b7a90"
KW = "#c792ea"
STR = "#a5e075"
NUM = "#f78c6c"
FN = "#82aaff"
DEC = "#ffcb6b"
TYPE = "#7fdbca"

Line = list[tuple[str, str]]


def code_lines(lines: list[Line], x: int, y: int, size: int = 28, gap: int = 46) -> str:
    out = []
    for i, toks in enumerate(lines):
        spans = "".join(
            f'<tspan fill="{c}">{escape(t)}</tspan>' for t, c in toks
        )
        out.append(
            f'<text x="{x}" y="{y + i * gap}" font-family="{MONO}" '
            f'font-size="{size}" xml:space="preserve">{spans}</text>'
        )
    return "\n".join(out)


def window(title: str, lines: list[Line], h: int) -> str:
    x, y, w = 72, 96, 800
    dots = "".join(
        f'<circle cx="{x + 30 + i * 24}" cy="{y + 26}" r="7" fill="{c}"/>'
        for i, c in enumerate(["#ff5f57", "#febc2e", "#28c840"])
    )
    return f"""
<g filter="url(#shadow)">
  <rect x="{x}" y="{y}" width="{w}" height="{h}" rx="18" fill="#0f1626" stroke="#ffffff" stroke-opacity="0.12"/>
  <path d="M{x} {y + 52}h{w}" stroke="#ffffff" stroke-opacity="0.08"/>
  {dots}
  <text x="{x + w / 2}" y="{y + 33}" text-anchor="middle" font-family="{MONO}" font-size="18" fill="{DIM}">{escape(title)}</text>
  {code_lines(lines, x + 32, y + 104)}
</g>"""


def card(body: str, y: int, h: int, accent: str) -> str:
    x, w = 812, 396
    return f"""
<g filter="url(#shadow)">
  <rect x="{x}" y="{y}" width="{w}" height="{h}" rx="16" fill="#121b2e" stroke="{accent}" stroke-opacity="0.45"/>
  {body}
</g>"""


def label(text: str, accent: str) -> str:
    w = 24 + len(text) * 15
    x = 1208 - w
    return f"""
<rect x="{x}" y="96" width="{w}" height="44" rx="22" fill="{accent}" fill-opacity="0.16" stroke="{accent}" stroke-opacity="0.6"/>
<text x="{x + w / 2}" y="125" text-anchor="middle" font-family="{MONO}" font-size="20" font-weight="700" fill="{accent}">{escape(text)}</text>"""


def svg(accent: str, content: str, title: str) -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="{escape(title)}">
<title>{escape(title)}</title>
<defs>
  <radialGradient id="glow" cx="0.82" cy="0.08" r="0.75">
    <stop offset="0" stop-color="{accent}" stop-opacity="0.42"/>
    <stop offset="1" stop-color="{accent}" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="glow2" cx="0.05" cy="1" r="0.6">
    <stop offset="0" stop-color="{accent}" stop-opacity="0.16"/>
    <stop offset="1" stop-color="{accent}" stop-opacity="0"/>
  </radialGradient>
  <pattern id="grid" width="64" height="64" patternUnits="userSpaceOnUse">
    <path d="M64 0H0V64" fill="none" stroke="#ffffff" stroke-opacity="0.045"/>
  </pattern>
  <filter id="shadow" x="-10%" y="-10%" width="120%" height="130%">
    <feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#000" flood-opacity="0.55"/>
  </filter>
</defs>
<rect width="{W}" height="{H}" fill="#0a0f1c"/>
<rect width="{W}" height="{H}" fill="url(#grid)"/>
<rect width="{W}" height="{H}" fill="url(#glow)"/>
<rect width="{W}" height="{H}" fill="url(#glow2)"/>
<g transform="translate(0 60)">
{content}
</g>
</svg>
"""


def text(x: float, y: float, s: str, fill: str = FG, size: int = 22, font: str = MONO, weight: int = 400, anchor: str = "start") -> str:
    return (
        f'<text x="{x}" y="{y}" font-family="{font}" font-size="{size}" '
        f'font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" '
        f'xml:space="preserve">{escape(s)}</text>'
    )


def badge(x: float, y: float, s: str, color: str) -> str:
    w = 20 + len(s) * 13
    return (
        f'<rect x="{x}" y="{y}" width="{w}" height="34" rx="8" fill="{color}" fill-opacity="0.18"/>'
        + text(x + w / 2, y + 24, s, color, 19, weight=700, anchor="middle")
    )


# ── the five covers ────────────────────────────────────────────────


def python() -> str:
    a = "#4f8cff"
    p = (">>> ", DIM)
    lines: list[Line] = [
        [p, ("scores = {", FG), ('"rahim"', STR), (": ", FG), ("91", NUM), (", ", FG), ('"mina"', STR), (": ", FG), ("78", NUM), ("}", FG)],
        [p, ("max", FN), ("(scores, ", FG), ("key", TYPE), ("=scores.get)", FG)],
        [("'rahim'", STR)],
        [p, ("[n * n ", FG), ("for", KW), (" n ", FG), ("in", KW), (" ", FG), ("range", FN), ("(", FG), ("6", NUM), (") ", FG), ("if", KW), (" n % ", FG), ("2", NUM), ("]", FG)],
        [("[1, 9, 25]", NUM)],
        [p, ('f"{', STR), ("3.14159", NUM), (':.2f}"', STR)],
        [("'3.14'", STR)],
    ]
    types = ["str", "list", "dict", "set", "tuple", "int", "bytes", "range"]
    chips = []
    for i, t in enumerate(types):
        cx = 844 + (i % 2) * 176
        cy = 300 + (i // 2) * 62
        chips.append(
            f'<rect x="{cx}" y="{cy}" width="156" height="44" rx="10" fill="{a}" fill-opacity="0.13" stroke="{a}" stroke-opacity="0.35"/>'
            + text(cx + 78, cy + 30, t, TYPE, 22, anchor="middle")
        )
    body = text(844, 276, "# built-in types", DIM, 20) + "".join(chips)
    return svg(a, label("PYTHON 3.15", a) + window("python3.15 - REPL", lines, 410) + card(body, 232, 330, a), "Python 3.15 series cover")


def fastapi() -> str:
    a = "#10b981"
    lines: list[Line] = [
        [("from", KW), (" fastapi ", FG), ("import", KW), (" FastAPI", TYPE)],
        [],
        [("app = ", FG), ("FastAPI", TYPE), ("()", FG)],
        [],
        [("@app.get", DEC), ("(", FG), ('"/items/{item_id}"', STR), (")", FG)],
        [("async def", KW), (" ", FG), ("read_item", FN), ("(item_id: ", FG), ("int", TYPE), ("):", FG)],
        [("    ", FG), ("return", KW), (" {", FG), ('"item_id"', STR), (": item_id}", FG)],
    ]
    body = (
        badge(844, 262, "GET", a)
        + text(920, 286, "/items/42", FG, 22)
        + '<path d="M844 320h332" stroke="#ffffff" stroke-opacity="0.08"/>'
        + badge(844, 340, "200 OK", a)
        + text(844, 424, "{", FG, 24)
        + text(870, 462, '"item_id": 42', STR, 24)
        + text(844, 500, "}", FG, 24)
    )
    return svg(a, label("FASTAPI", a) + window("main.py", lines, 410) + card(body, 232, 310, a), "FastAPI series cover")


def pydantic() -> str:
    a = "#e5487a"
    lines: list[Line] = [
        [("from", KW), (" pydantic ", FG), ("import", KW), (" BaseModel", TYPE)],
        [],
        [("class", KW), (" ", FG), ("User", TYPE), ("(", FG), ("BaseModel", TYPE), ("):", FG)],
        [("    name: ", FG), ("str", TYPE)],
        [("    age: ", FG), ("int", TYPE)],
        [],
        [("User", TYPE), (".", FG), ("model_validate", FN), ("(data)", FG)],
    ]
    body = (
        text(844, 276, '{"name": "Rahim",', STR, 21)
        + text(844, 306, ' "age": "30"}', STR, 21)
        + '<path d="M844 330h332" stroke="#ffffff" stroke-opacity="0.08"/>'
        + badge(844, 348, "valid", "#34d399")
        + text(844, 420, "User(name='Rahim',", FG, 21)
        + text(844, 450, "     age=30)", NUM, 21)
        + '<path d="M844 478h332" stroke="#ffffff" stroke-opacity="0.08"/>'
        + badge(844, 496, "1 error", "#f87171")
        + text(970, 520, "age: int", DIM, 20)
    )
    return svg(a, label("PYDANTIC V2", a) + window("models.py", lines, 410) + card(body, 232, 330, a), "Pydantic series cover")


def sqlalchemy() -> str:
    a = "#f59e0b"
    lines: list[Line] = [
        [("stmt = (", FG)],
        [("    ", FG), ("select", FN), ("(", FG), ("User", TYPE), (")", FG)],
        [("    .", FG), ("where", FN), ("(", FG), ("User", TYPE), (".age >= ", FG), ("18", NUM), (")", FG)],
        [("    .", FG), ("order_by", FN), ("(", FG), ("User", TYPE), (".name)", FG)],
        [(")", FG)],
        [("for", KW), (" user ", FG), ("in", KW), (" session.", FG), ("scalars", FN), ("(stmt):", FG)],
        [("    ", FG), ("print", FN), ("(user.name)", FG)],
    ]
    rows = [("1", "Karim", "34"), ("2", "Mina", "27"), ("3", "Rahim", "30")]
    table = [
        '<rect x="844" y="402" width="332" height="40" rx="6" fill="#ffffff" fill-opacity="0.06"/>',
        text(860, 429, "id", DIM, 19) + text(916, 429, "name", DIM, 19) + text(1086, 429, "age", DIM, 19),
    ]
    for i, (id_, name, age) in enumerate(rows):
        y = 472 + i * 36
        table.append(text(860, y, id_, NUM, 20) + text(916, y, name, FG, 20) + text(1086, y, age, NUM, 20))
    body = (
        text(844, 276, "SELECT", KW, 21, weight=700)
        + text(940, 276, "user.*", FG, 21)
        + text(844, 308, "FROM", KW, 21, weight=700)
        + text(940, 308, "user", FG, 21)
        + text(844, 340, "WHERE", KW, 21, weight=700)
        + text(940, 340, "age >= 18", FG, 21)
        + text(844, 372, "ORDER BY", KW, 21, weight=700)
        + text(966, 372, "name", FG, 21)
        + "".join(table)
    )
    return svg(a, label("SQLALCHEMY 2.X", a) + window("queries.py", lines, 410) + card(body, 232, 360, a), "SQLAlchemy series cover")


def ml() -> str:
    a = "#a78bfa"
    p = (">>> ", DIM)
    lines: list[Line] = [
        [p, ("model.", FG), ("fit", FN), ("(X, y, ", FG), ("epochs", TYPE), ("=", FG), ("50", NUM), (")", FG)],
        [("epoch  1   loss ", DIM), ("0.693", NUM)],
        [("epoch 10   loss ", DIM), ("0.412", NUM)],
        [("epoch 25   loss ", DIM), ("0.187", NUM)],
        [("epoch 50   loss ", DIM), ("0.042", NUM)],
        [p, ("model.", FG), ("predict", FN), ("(x_new)", FG)],
        [("array([", FG), ("0.97", NUM), ("])", FG)],
    ]
    # a loss curve: axes, a falling line, points
    x0, y0, x1, y1 = 852, 500, 1170, 280
    pts = [(0, 0.693), (5, 0.55), (10, 0.412), (17, 0.29), (25, 0.187), (35, 0.11), (50, 0.042)]
    xy = [(x0 + (e / 50) * (x1 - x0), y0 - (v / 0.75) * (y0 - y1)) for e, v in pts]
    path = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in xy)
    dots = "".join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="5" fill="{a}"/>' for x, y in xy)
    body = (
        text(844, 270, "# training loss", DIM, 20)
        + f'<path d="M{x0} {y1 - 10}V{y0}H{x1 + 10}" fill="none" stroke="#ffffff" stroke-opacity="0.2" stroke-width="2"/>'
        + "".join(f'<path d="M{x0} {y}H{x1}" stroke="#ffffff" stroke-opacity="0.06"/>' for y in (330, 390, 450))
        + f'<path d="{path}" fill="none" stroke="{a}" stroke-width="4" stroke-linejoin="round"/>'
        + dots
        + text(x1, y0 + 34, "epoch", DIM, 18, anchor="end")
    )
    return svg(a, label("ML CRASH COURSE", a) + window("train.py", lines, 410) + card(body, 232, 330, a), "Machine Learning series cover")


COVERS = {
    "python": python,
    "fastapi": fastapi,
    "pydantic": pydantic,
    "sqlalchemy": sqlalchemy,
    "ml": ml,
}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for key, make in COVERS.items():
        path = OUT / f"{key}.svg"
        path.write_text(make(), encoding="utf-8")
        print(f"{path.relative_to(OUT.parents[2])}  {path.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    main()
