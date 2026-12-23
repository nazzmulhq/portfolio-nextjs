"""
Hand-written posts that are not in the source repos (scripts/blog/extra/<series>/).

Each file is an HTML fragment whose first line is a JSON comment:

    <!-- {"title": "...", "description": "...", "after": "<slug>"} -->

"after" puts the post right after that slug in the sidebar (same group),
"before" right before it; "group" (a sidebar group title) appends it to that
group instead, creating the group at the end when it does not exist. Extras
are placed in file-name order unless they carry "order" (a number, default
100; lower comes first). The file name is the slug, with "__" standing for "/".
"""

from __future__ import annotations

import json
import re
from html import unescape
from pathlib import Path

from bs4 import BeautifulSoup
from pygments import highlight
from pygments.formatters import HtmlFormatter
from pygments.lexers import get_lexer_by_name

EXTRA = Path(__file__).resolve().parent / "extra"


_CODE = re.compile(
    r'<div class="highlight"><pre><code(?: class="language-(\w+)")?>(.*?)</code></pre></div>',
    re.S,
)


def highlight_code(html: str) -> str:
    """Pygments-highlight plain code blocks, matching the imported posts'
    markup. A block is Python unless its <code> has class="language-xxx"."""

    def repl(m: re.Match) -> str:
        source = unescape(m.group(2))
        lexer = get_lexer_by_name(m.group(1) or "python")
        body = highlight(source, lexer, HtmlFormatter(nowrap=True)).rstrip("\n")
        return f'<div class="highlight"><pre><span></span><code>{body}\n</code></pre></div>'

    return _CODE.sub(repl, html)


def load_extras(series: str) -> list[dict]:
    out = []
    folder = EXTRA / series
    if not folder.is_dir():
        return out
    for f in sorted(folder.glob("*.html")):
        text = f.read_text("utf-8")
        m = re.match(r"\s*<!--\s*(\{.*?\})\s*-->\s*", text, re.S)
        if not m:
            raise ValueError(f"{f}: missing JSON header comment")
        meta = json.loads(m.group(1))
        html = highlight_code(text[m.end():].strip())
        soup = BeautifulSoup(html, "lxml")
        toc = []
        for h in soup.find_all(["h2", "h3"]):
            if h.get("id"):
                toc.append(
                    {
                        "id": h["id"],
                        "text": re.sub(r"\s+", " ", h.get_text(" ", strip=True)),
                        "level": int(h.name[1]),
                    }
                )
        out.append(
            {
                "slug": f.stem.replace("__", "/"),
                "html": html,
                "toc": toc,
                **meta,
            }
        )
    out.sort(key=lambda e: e.get("order", 100))
    return out


def insert_in_nav(nav: list[dict], extra: dict) -> None:
    # "nav" (optional) is a short sidebar label, W3Schools style; the post
    # page, search and pager keep using the full "title".
    node = {"title": extra.get("nav", extra["title"]), "slug": extra["slug"]}
    for key, offset in (("after", 1), ("before", 0)):
        if key not in extra:
            continue

        def place(nodes: list[dict]) -> bool:
            for i, n in enumerate(nodes):
                if n.get("slug") == extra[key]:
                    nodes.insert(i + offset, node)
                    return True
                if place(n.get("children", [])):
                    return True
            return False

        if not place(nav):
            raise ValueError(f"{key}={extra[key]!r} not found for {extra['slug']}")
        return
    group = extra.get("group")

    def find(nodes: list[dict]):
        for n in nodes:
            if n.get("title") == group and "children" in n:
                return n
            hit = find(n.get("children", []))
            if hit:
                return hit
        return None

    g = find(nav) if group else None
    if g is None:
        if group:
            nav.append({"title": group, "children": [node]})
        else:
            nav.append(node)
    else:
        g["children"].append(node)


def flat_slugs(nodes: list[dict]) -> list[str]:
    out = []
    for n in nodes:
        if "slug" in n:
            out.append(n["slug"])
        out += flat_slugs(n.get("children", []))
    return out
