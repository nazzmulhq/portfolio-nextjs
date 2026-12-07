#!/usr/bin/env python3
"""
Import the FastAPI, Pydantic and SQLAlchemy guides from the fastapi-bd site
(the built MkDocs output, which has every code include, tab and admonition
already resolved) into the portfolio blog.

    python3 scripts/blog/import_fastapi_bd.py [path/to/fastapi-bd]

For each series it writes src/content/blog/<series>/meta.json (sidebar tree,
page titles, descriptions, tables of contents) and one HTML fragment per post
in src/content/blog/<series>/pages/. Images the posts use are copied to
public/blog-assets/<series>/. Mermaid diagrams are read from
scripts/blog/mermaid-cache.json (fill it with render_mermaid.mjs).

The MkDocs theme is dropped: only the article body is kept, and the blog's own
CSS (src/app/blog/blog.css, portfolio tokens) styles it.

Needs beautifulsoup4 and lxml.
"""

from __future__ import annotations

import hashlib
import html as html_lib
import json
import posixpath
import re
import shutil
import sys
from pathlib import Path
from urllib.parse import urlsplit

from bs4 import BeautifulSoup, Comment, Tag

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blog_extras import flat_slugs, insert_in_nav, load_extras  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT.parent / "fastapi-bd"
OUT = ROOT / "src" / "content" / "blog"
ASSETS = ROOT / "public" / "blog-assets"
MERMAID_CACHE = ROOT / "scripts" / "blog" / "mermaid-cache.json"
MERMAID_TODO = ROOT / "scripts" / "blog" / "mermaid-todo.json"

# Series that come from fastapi-bd. "prefix" is the source URL folder.
SERIES = {
    "fastapi": {"prefix": "", "nav_titles": None},
    "pydantic": {"prefix": "pydantic/", "nav_titles": ["Pydantic"]},
    "sqlalchemy": {"prefix": "sqlalchemy/", "nav_titles": ["SQLAlchemy"]},
}
# Top-level nav entries that are not FastAPI (Pydantic AI is not imported).
NOT_FASTAPI = {"Pydantic", "Pydantic AI", "SQLAlchemy"}
# Pages that exist in the build but are includes, not pages.
SKIP_PATHS = {"translation-banner"}

SOURCE_REPOS = {
    "fastapi": "https://github.com/fastapi/fastapi/blob/master/",
    "starlette": "https://github.com/encode/starlette/blob/master/",
    "pydantic": "https://github.com/pydantic/pydantic/blob/main/",
    "pydantic_core": "https://github.com/pydantic/pydantic-core/blob/main/python/",
    "pydantic_settings": "https://github.com/pydantic/pydantic-settings/blob/main/",
    "pydantic_extra_types": "https://github.com/pydantic/pydantic-extra-types/blob/main/",
}

BANNER_MARK = "সহজ বাংলায় ব্যাখ্যাসহ সংস্করণ"


def norm_path(p: str) -> str:
    """'./tutorial/first-steps/' or '/tutorial/first-steps/index.html' -> 'tutorial/first-steps'."""
    p = p.split("#", 1)[0]
    if p.endswith("index.html"):
        p = p[: -len("index.html")]
    p = p.strip("/")
    if p.startswith("./"):
        p = p[2:]
    return "" if p == "." else p


# --------------------------------------------------------------------- nav ---


def read_nav() -> list[dict]:
    soup = BeautifulSoup((SRC / "index.html").read_text("utf-8"), "lxml")
    nav = soup.select_one("nav.md-nav--primary")

    def walk(ul: Tag) -> list[dict]:
        out = []
        for li in ul.find_all("li", recursive=False):
            a = li.find("a", class_="md-nav__link", recursive=False)
            div = li.find("div", class_="md-nav__link", recursive=False)
            lab = li.find("label", class_="md-nav__link", recursive=False)
            title = href = None
            if a:
                title, href = a.get_text(" ", strip=True), a.get("href")
            elif div:
                inner = div.find("a")
                title = div.get_text(" ", strip=True)
                href = inner.get("href") if inner else None
            elif lab:
                title = lab.get_text(" ", strip=True)
            if href is not None and href.startswith("#"):
                continue  # the home page's own table of contents
            node: dict = {"title": re.sub(r"\s+", " ", title or "")}
            if href is not None:
                node["path"] = norm_path(href)
            sub = li.find("nav", recursive=False)
            if sub and sub.find("ul", recursive=False):
                kids = walk(sub.find("ul", recursive=False))
                if kids:
                    node["children"] = kids
            out.append(node)
        return out

    return walk(nav.find("ul", recursive=False))


def series_nav(tree: list[dict], name: str) -> list[dict]:
    cfg = SERIES[name]
    if cfg["nav_titles"] is None:
        return [n for n in tree if n["title"] not in NOT_FASTAPI]
    top = next(n for n in tree if n["title"] in cfg["nav_titles"])
    # The tab's own page is the series home; its children are the sidebar.
    return top.get("children", [])


def to_slug(path: str, name: str) -> str:
    prefix = SERIES[name]["prefix"].rstrip("/")
    if prefix:
        if path == prefix:
            return ""
        assert path.startswith(prefix + "/"), (path, name)
        return path[len(prefix) + 1 :]
    return path


def series_of(path: str) -> str | None:
    if path == "pydantic-ai" or path.startswith("pydantic-ai/"):
        return None
    for name in ("pydantic", "sqlalchemy"):
        p = SERIES[name]["prefix"].rstrip("/")
        if path == p or path.startswith(p + "/"):
            return name
    return "fastapi"


def nav_to_slugs(nodes: list[dict], name: str) -> list[dict]:
    out = []
    for n in nodes:
        m: dict = {"title": n["title"]}
        if "path" in n and n["path"] is not None:
            m["slug"] = to_slug(n["path"], name)
        if n.get("children"):
            m["children"] = nav_to_slugs(n["children"], name)
        out.append(m)
    return out


def flat_slugs(nodes: list[dict]) -> list[str]:
    out = []
    for n in nodes:
        if "slug" in n:
            out.append(n["slug"])
        out += flat_slugs(n.get("children", []))
    return out


# ------------------------------------------------------------------ assets ---

copied: dict[str, str] = {}


def copy_asset(src_file: Path, name: str) -> str | None:
    if not src_file.is_file():
        return None
    rel = src_file.relative_to(SRC).as_posix()
    if rel in copied:
        return copied[rel]
    # Flat file names: a folder named "data" would be git-ignored here.
    flat = rel.replace("/", "--")
    dest = ASSETS / name / flat
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src_file, dest)
    url = f"/blog-assets/{name}/{flat}"
    copied[rel] = url
    return url


# ----------------------------------------------------------------- cleanup ---

mermaid_cache: dict[str, str] = (
    json.loads(MERMAID_CACHE.read_text("utf-8")) if MERMAID_CACHE.exists() else {}
)
mermaid_todo: dict[str, str] = {}


def page_url(path: str) -> str:
    return "/" + (path + "/" if path else "")


def rewrite_href(href: str, path: str, name: str, known: set[str]) -> str:
    if not href or href.startswith(("http://", "https://", "mailto:", "#", "data:", "javascript:")):
        return href
    parts = urlsplit(href)
    target = posixpath.normpath(posixpath.join(page_url(path), parts.path or "."))
    if parts.path.endswith("/") and not target.endswith("/"):
        target += "/"
    frag = f"#{parts.fragment}" if parts.fragment else ""
    if re.search(r"\.[a-z0-9]{2,5}$", target, re.I) and not target.endswith(".html"):
        url = copy_asset(SRC / target.lstrip("/"), name)
        return url or href
    tp = norm_path(target)
    s = series_of(tp)
    if s is None:  # Pydantic AI lives in its official docs
        return "https://ai.pydantic.dev/" + tp[len("pydantic-ai") :].lstrip("/") + frag
    slug = to_slug(tp, s)
    if f"{s}:{slug}" not in known:
        return href
    return f"/blog/{s}" + (f"/{slug}" if slug else "") + frag


def clean_article(art: Tag, path: str, name: str, known: set[str]) -> dict:
    # The h1 becomes the post title.
    h1 = art.find("h1")
    for hl in art.select("a.headerlink"):
        hl.decompose()
    title = re.sub(r"\s+", " ", h1.get_text(" ", strip=True)) if h1 else path
    title_html = "".join(str(c) for c in h1.contents).strip() if h1 else title
    if h1:
        h1.decompose()

    # The per-page "easy Bangla" banner: keep only its English link.
    english = None
    for d in art.find_all("details", recursive=False):
        s = d.find("summary")
        if s and BANNER_MARK in s.get_text():
            for a in d.find_all("a", href=True):
                if a["href"].startswith("http"):
                    english = a["href"]
            d.decompose()
            break

    for el in art.select(
        "aside.md-source-file, .md-source-file, a.md-content__button, nav.md-tags, "
        "script, noscript, .md-feedback, form"
    ):
        el.decompose()
    for c in art.find_all(string=lambda t: isinstance(t, Comment)):
        c.extract()

    # Pygments: drop the per-line wrapper spans and anchors.
    for sp in art.select('span[id*="__span-"]'):
        sp.unwrap()
    for a in art.select('a[id*="__codelineno-"], a[name*="__codelineno-"]'):
        a.decompose()

    # Terminal sessions ("termy"): the console text carries raw <font>/<span>
    # colour markup that the site's JS used to render. Keep plain text, with
    # prompts and output told apart.
    for term in art.select("div.termy"):
        code = term.find("code")
        if not code:
            continue
        raw = html_lib.unescape(re.sub(r"<[^>]+>", "", code.get_text()))
        lines = []
        for line in raw.rstrip("\n").split("\n"):
            if line.startswith("$ "):
                lines.append('<span class="gp">$ </span>' + html_lib.escape(line[2:], quote=False))
            elif line.startswith("// "):
                lines.append('<span class="c1">' + html_lib.escape(line, quote=False) + "</span>")
            else:
                lines.append('<span class="go">' + html_lib.escape(line, quote=False) + "</span>")
        new = BeautifulSoup(
            '<div class="termy"><div class="highlight"><pre><code>' + "\n".join(lines) + "</code></pre></div></div>",
            "lxml",
        ).find("div", class_="termy")
        term.replace_with(new)
    for sp in art.select("span.linenos"):
        sp.decompose()

    # mkdocstrings: library source listings become a link to the file.
    for d in art.select("details.mkdocstrings-source"):
        code = d.find("summary").find("code") if d.find("summary") else None
        file = code.get_text(strip=True) if code else ""
        repo = SOURCE_REPOS.get(file.split("/", 1)[0])
        p = BeautifulSoup("", "lxml").new_tag("p", attrs={"class": "doc-source"})
        if repo:
            a = BeautifulSoup("", "lxml").new_tag(
                "a", href=repo + file, rel="noopener noreferrer", target="_blank"
            )
            a.string = f"সোর্স কোড: {file}"
            p.append(a)
            d.replace_with(p)
        else:
            d.decompose()
    for a in art.select("a.autorefs"):
        if a.has_attr("title"):
            del a["title"]
    for el in art.select("[title]"):
        t = el.get("title", "")
        if "&lt;" in t or "<code" in t:
            del el["title"]

    # Mermaid: swap in the pre-rendered SVG.
    for pre in art.select("pre.mermaid, div.mermaid"):
        src = pre.get_text()
        key = hashlib.sha1(src.encode("utf-8")).hexdigest()[:16]
        svg = mermaid_cache.get(key)
        if svg:
            fig = BeautifulSoup(f'<figure class="mermaid-svg">{svg}</figure>', "lxml").figure
            pre.replace_with(fig)
        else:
            mermaid_todo[key] = src
            pre["class"] = ["mermaid-src"]

    # Embeds the site's CSP would block: show a link instead.
    for fr in art.find_all("iframe"):
        src = fr.get("src", "")
        p = BeautifulSoup("", "lxml").new_tag("p", attrs={"class": "embed-link"})
        a = BeautifulSoup("", "lxml").new_tag("a", href=src, rel="noopener noreferrer", target="_blank")
        a.string = "ভিডিও/এমবেড খুলুন ↗" if "loom" in src or "youtube" in src else "এমবেড করা পেজ খুলুন ↗"
        p.append(a)
        wrapper = fr.parent if fr.parent and fr.parent.name == "div" and len(fr.parent.find_all(True)) == 1 else fr
        wrapper.replace_with(p)

    # Links and images.
    for a in art.find_all("a", href=True):
        a["href"] = rewrite_href(a["href"], path, name, known)
        if a["href"].startswith("http") and not a.has_attr("target"):
            a["target"] = "_blank"
            a["rel"] = "noopener noreferrer"
    for img in art.find_all("img", src=True):
        src = img["src"]
        if not src.startswith(("http://", "https://", "data:")):
            target = posixpath.normpath(posixpath.join(page_url(path), src)).lstrip("/")
            url = copy_asset(SRC / target, name)
            if url:
                img["src"] = url
        img["loading"] = "lazy"
        img["decoding"] = "async"
    for src_el in art.find_all("source", src=True):
        target = posixpath.normpath(posixpath.join(page_url(path), src_el["src"])).lstrip("/")
        url = copy_asset(SRC / target, name)
        if url:
            src_el["src"] = url

    # Table of contents: h2/h3 with ids.
    toc = []
    for h in art.find_all(["h2", "h3"]):
        if h.get("id"):
            text = re.sub(r"\s+", " ", h.get_text(" ", strip=True))
            if text:
                toc.append({"id": h["id"], "text": text, "level": int(h.name[1])})

    # Description: first plain paragraph outside admonitions.
    desc = ""
    for p in art.find_all("p"):
        if p.find_parent(["details", "table"]) or p.find_parent(class_="admonition"):
            continue
        t = re.sub(r"\s+", " ", p.get_text(" ", strip=True))
        if len(t) > 30:
            desc = t
            break
    if not desc:
        note = art.select_one(".admonition li")
        desc = re.sub(r"\s+", " ", note.get_text(" ", strip=True)) if note else title
    if len(desc) > 180:
        desc = desc[:177].rsplit(" ", 1)[0] + "…"

    inner = "".join(str(c) for c in art.contents)
    inner = re.sub(r"\n\s*\n+", "\n", inner).strip()
    return {
        "title": title,
        "titleHtml": title_html if title_html != title else None,
        "description": desc,
        "english": english,
        "toc": toc,
        "html": inner,
    }


# -------------------------------------------------------------------- main ---


def file_name(slug: str) -> str:
    return (slug.replace("/", "__") or "index") + ".html"


def main() -> None:
    tree = read_nav()
    navs = {name: nav_to_slugs(series_nav(tree, name), name) for name in SERIES}

    # Every built page belongs to one series (Pydantic AI excepted).
    all_paths = sorted(
        norm_path(str(p.relative_to(SRC)))
        for p in SRC.glob("**/index.html")
        if not str(p.relative_to(SRC)).startswith("_")
    )
    pages_by_series: dict[str, list[str]] = {n: [] for n in SERIES}
    for p in all_paths:
        s = series_of(p)
        if s is None or p in SKIP_PATHS or p == "404":
            continue
        pages_by_series[s].append(p)

    known = {f"{s}:{to_slug(p, s)}" for s, ps in pages_by_series.items() for p in ps}

    for name in SERIES:
        out_dir = OUT / name
        if out_dir.exists():
            shutil.rmtree(out_dir)
        (out_dir / "pages").mkdir(parents=True)
        if (ASSETS / name).exists():
            shutil.rmtree(ASSETS / name)

        nav = navs[name]
        order = [s for s in flat_slugs(nav)]
        if "" not in order:
            order.insert(0, "")
        # Pages missing from the sidebar still get published, after the rest.
        extra = [to_slug(p, name) for p in pages_by_series[name] if to_slug(p, name) not in order]
        if extra:
            nav.append({"title": "অন্যান্য", "children": [{"slug": s, "title": s} for s in extra]})
            order += extra

        pages = {}
        total = 0
        for slug in order:
            path = (SERIES[name]["prefix"] + slug).rstrip("/") if slug else SERIES[name]["prefix"].rstrip("/")
            f = SRC / path / "index.html" if path else SRC / "index.html"
            soup = BeautifulSoup(f.read_text("utf-8"), "lxml")
            art = soup.select_one("article.md-content__inner")
            data = clean_article(art, path, name, known)
            (out_dir / "pages" / file_name(slug)).write_text(data["html"] + "\n", "utf-8")
            total += len(data["html"].encode("utf-8"))
            meta = {k: v for k, v in data.items() if k != "html" and v is not None}
            pages[slug] = meta

        # Hand-written posts (scripts/blog/extra/<series>/).
        for ex in load_extras(name):
            insert_in_nav(nav, ex)
            (out_dir / "pages" / file_name(ex["slug"])).write_text(ex["html"] + "\n", "utf-8")
            pages[ex["slug"]] = {
                k: ex[k] for k in ("title", "description", "toc") if k in ex
            }
            total += len(ex["html"].encode("utf-8"))
        order = flat_slugs(nav)
        if "" not in order:
            order.insert(0, "")

        # Sidebar titles for pages that had none.
        def fill(nodes):
            for n in nodes:
                if "slug" in n and (not n["title"] or n["title"] == n["slug"]):
                    n["title"] = pages[n["slug"]]["title"]
                fill(n.get("children", []))

        fill(nav)
        (out_dir / "meta.json").write_text(
            json.dumps({"nav": nav, "order": order, "pages": pages}, ensure_ascii=False, indent=1) + "\n",
            "utf-8",
        )
        print(f"{name}: {len(order)} posts, {total / 1e6:.2f} MB html")

    if mermaid_todo:
        MERMAID_TODO.write_text(json.dumps(mermaid_todo, ensure_ascii=False, indent=1), "utf-8")
        print(f"{len(mermaid_todo)} mermaid diagrams need rendering -> {MERMAID_TODO.name}")
    elif MERMAID_TODO.exists():
        MERMAID_TODO.unlink()


if __name__ == "__main__":
    main()
