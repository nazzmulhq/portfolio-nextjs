#!/usr/bin/env python3
"""
Build a series made only of hand-written posts (scripts/blog/extra/<series>/)
into src/content/blog/<series>/, the same layout the importers write.

    python3 scripts/blog/build_extra_series.py python

index.html is the series home. Every other file is placed in the sidebar by
its JSON header ("group" / "after" / "before", ordered by "order"); see
blog_extras.py and scripts/blog/README.md. Needs beautifulsoup4, lxml and
pygments.
"""

from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blog_extras import flat_slugs, insert_in_nav, load_extras  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]


def file_name(slug: str) -> str:
    return (slug.replace("/", "__") or "index") + ".html"


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("usage: build_extra_series.py <series>")
    series = sys.argv[1]
    extras = load_extras(series)
    if not extras:
        raise SystemExit(f"no posts in scripts/blog/extra/{series}/")

    home = next((e for e in extras if e["slug"] == "index"), None)
    if home is None:
        raise SystemExit("the series needs an index.html (its home page)")
    home["slug"] = ""

    nav: list[dict] = [{"title": home["title"], "slug": ""}]
    pages: dict[str, dict] = {}
    out_dir = ROOT / "src" / "content" / "blog" / series
    if out_dir.exists():
        shutil.rmtree(out_dir)
    (out_dir / "pages").mkdir(parents=True)

    total = 0
    for ex in extras:
        if ex["slug"]:
            insert_in_nav(nav, ex)
        (out_dir / "pages" / file_name(ex["slug"])).write_text(ex["html"] + "\n", "utf-8")
        pages[ex["slug"]] = {
            k: ex[k] for k in ("title", "description", "toc", "eyebrow", "english") if k in ex
        }
        total += len(ex["html"].encode("utf-8"))

    order = flat_slugs(nav)
    (out_dir / "meta.json").write_text(
        json.dumps({"nav": nav, "order": order, "pages": pages}, ensure_ascii=False, indent=1) + "\n",
        "utf-8",
    )
    print(f"{series}: {len(order)} posts, {total / 1e6:.2f} MB html")


if __name__ == "__main__":
    main()
