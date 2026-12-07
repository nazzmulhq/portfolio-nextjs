# Blog content pipeline

The blog at `/blog` has four series: **FastAPI**, **Pydantic**, **SQLAlchemy**
and **Machine Learning**, all in easy Bangla. The posts are not written in
this repo's components: they are generated HTML fragments in
`src/content/blog/<series>/`, made by the scripts here from two sibling
repositories, plus a few hand-written posts in `extra/`.

| Series | Source | Importer |
| --- | --- | --- |
| `fastapi`, `pydantic`, `sqlalchemy` | `../fastapi-bd` (the built MkDocs site: code includes, tabs and admonitions already resolved) | `import_fastapi_bd.py` |
| `ml` | `../ml` (the single-page Bangla Machine Learning Crash Course book) | `import_ml.py` |

The source repos are only read; nothing is written back to them.

## Regenerating

```bash
pip install beautifulsoup4 lxml pygments
python3 scripts/blog/import_fastapi_bd.py [path/to/fastapi-bd]   # ~2 min
python3 scripts/blog/import_ml.py [path/to/ml]
npx tsx --test tests/blog.test.ts
```

Both default to the sibling folder (`../fastapi-bd`, `../ml`). Each run
replaces the series' output completely:

- `src/content/blog/<series>/meta.json`: `nav` (the sidebar tree),
  `order` (every slug, in reading order; `""` is the series home) and
  `pages` (title, description, table of contents, optional `eyebrow`,
  `english` source link and `titleHtml` per slug).
- `src/content/blog/<series>/pages/<slug>.html`: one fragment per post. In
  file names `/` becomes `__`; the series home is `index.html`.
- `public/blog-assets/<series>/`: images the posts use, and for ML
  `widgets.js` (the book's interactive widgets and quizzes, rebuilt from its
  script). `ProseEnhancer.tsx` loads it on ML posts and calls
  `window.mlWidgets.init(root)`.

The importers drop the source sites' themes, scripts and chrome. Only the
article bodies are kept, and `src/app/blog/blog.css` (portfolio tokens, under
`.bl-prose`) styles them. Do not hand-edit anything in `src/content/blog/`:
the next import overwrites it. Change the importer or an extra instead.

### Mermaid diagrams

Diagrams are pre-rendered to static SVG (one light, one dark), so the blog
ships no Mermaid JavaScript. `import_fastapi_bd.py` reads
`mermaid-cache.json`. If a diagram is missing from it, the importer lists it in
`mermaid-todo.json` and warns. Then run:

```bash
npm i --prefix /tmp/mm mermaid
node scripts/blog/render_mermaid.mjs /tmp/mm/node_modules/mermaid/dist/mermaid.min.js
```

and import again. `render_mermaid.mjs` uses the pre-installed Playwright Chromium.

## Hand-written posts (`extra/<series>/*.html`)

Posts the sources do not have (SQLAlchemy 2.1's basic relationship patterns
and guide/reference pages, MLCC's prerequisites page) live in
`extra/<series>/`. Both importers add them via `blog_extras.py`. Each file
is an HTML fragment whose **first line** is a JSON comment:

```html
<!-- {"title": "...", "description": "...", "after": "relationships"} -->
<h2 id="setup">১. সেটআপ</h2>
...
```

- The file name is the slug, with `__` for `/`:
  `guide__faq.html` → `/blog/sqlalchemy/guide/faq`.
- Placement in the sidebar uses one of these keys:
  - `"after": "<slug>"` puts it right after that post;
  - `"before": "<slug>"` puts it right before that post;
  - `"group": "<title>"` appends it to that sidebar group, creating the group
    at the end if needed.
- `"order"` (number, default 100) sets the order in which extras are placed,
  lowest first. Without it, extras go in file-name order. Use it to order the
  posts within a `group`.
- `"eyebrow"` (optional): the small label above the title. A value that
  starts with a digit is shown as "পাঠ N".
- `h2`/`h3` elements with an ASCII `id` become the post's table of contents.
- Code blocks use the plain form below, and the importer highlights them with
  Pygments. They are Python unless the `<code>` has `class="language-xxx"`.
  Escape `<`, `>` and `&` inside them:

  ```html
  <div class="highlight"><pre><code class="language-bash">pip install sqlalchemy</code></pre></div>
  ```

- Admonitions use the MkDocs markup the imported posts use:
  `<div class="admonition note|tip|warning|check"><p class="admonition-title">…</p>…</div>`.
- No `<script>`, `<iframe>`, inline event handlers or `javascript:` URLs.
  `tests/blog.test.ts` fails on them.

Write extras as original explanations with original examples. They
paraphrase and link to the upstream docs; they do not copy them.

## Tests

`tests/blog.test.ts` (part of `npm test`) checks every series:

- each slug in `order` has metadata, a title and a page file, with no
  duplicates;
- the sidebar lists every post exactly once;
- table-of-contents ids exist in the page;
- internal `/blog/...` links point to real posts;
- `/blog-assets/...` files exist;
- the fragments contain no scripts, iframes, inline handlers or `javascript:`
  URLs.

## Adding a series

1. Generate `src/content/blog/<key>/` (a new importer, or an existing one with
   a new entry).
2. Add the key to `SERIES_KEYS` and its entry to `SERIES` in
   `src/lib/blog/series.ts` (names, descriptions, source and licence).
3. If its posts load images from a new host, add the host to `BLOG_IMG` in
   `security-headers.mjs`.

The routes, sitemap and search pick the new series up from there.
