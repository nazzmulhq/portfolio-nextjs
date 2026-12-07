# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Start dev server at http://localhost:3000
npm run build    # Production build (next build --webpack)
npm run start    # Serve the production build
npm run lint     # ESLint flat config + Prettier

# QuickDB backend (MySQL) — see "QuickDB backend" below
npm run qdb:migrate                   # apply pending migrations (also auto-runs on server start)
npm run qdb:status                    # applied / pending migrations
npm run qdb:rollback                  # revert last migration (needs a `down` step)
npm run qdb:seed                      # insert missing catalog plans/features + RBAC (never overwrites admin edits)
npm run qdb:make-admin <email>        # promote a user who has signed in once
npm run qdb:generate-keys             # Ed25519 auth/lease keys + AES field key for .env
```

`npm test` runs `tests/*.test.ts` (node:test via tsx): security unit checks plus a layering rule that forbids `executeSql`/`queryOne`/`queryRows` anywhere in `src/lib/qdb/services` or `src/app/api/quickdb` (SQL lives only in repositories). `npm install` requires `legacy-peer-deps=true` (set in `.npmrc`) because of React 19 peer-dependency conflicts.

## Architecture

Single-developer portfolio site plus the QuickDB account backend. Next.js 16 (App Router) + React 19 + Tailwind CSS v4, running with a Node server (route handlers under `src/app/api/`).

- **[next.config.mjs](next.config.mjs)** — no static export anymore. Portfolio pages still set `export const dynamic = "force-static"`; QuickDB portal pages are `force-dynamic`. `basePath` is read from `NEXT_PUBLIC_BASE_PATH` env at build time. `poweredByHeader` is off.
- **[security-headers.mjs](security-headers.mjs)** — CSP, HSTS, nosniff, frame and referrer headers for every path the proxy skips (portfolio, `/cv`, the guide, `/api/cv`, metadata routes). Its `headers()` source excludes exactly the proxied paths, because a second CSP would also be enforced on the portal. The CSP allows only the origins the pages use (Google Fonts, img.icons8.com, Google Analytics); a new third-party script, image host or API call needs adding there. `tests/security-headers.test.ts` checks both sides with Next's own matcher.
- **[src/proxy.ts](src/proxy.ts)** (Next 16's renamed middleware) only acts on QuickDB paths: security headers and issuing the `qdb_csrf` cookie before portal pages render. Everything else passes through.

### QuickDB backend (port of the FastAPI service in `../quickdb/backend`)

- **Backend = `src/app/api/quickdb/**/route.ts`** (route → service → repository). Shared request wrappers live in [src/lib/qdb/routers/](src/lib/qdb/routers/) (`formHelpers.ts` for portal form POSTs with CSRF + optional admin permission, `apiHelpers.ts` for extension bearer APIs, `oauthFlow.ts`, `webAuthHelper.ts`); domain logic in [src/lib/qdb/services/](src/lib/qdb/services/); all SQL in [src/lib/qdb/repositories/](src/lib/qdb/repositories/). API base for clients = `<origin>/api/quickdb`. Member settings forms still POST to `/api/quickdb/admin/settings/*` (historical path; it is not admin-only).
- **Portal UI = [src/app/quickdb/(portal)/](src/app/quickdb/(portal)/)** (its layout adds `.qdb-root`, `portal.css` and `noindex`). Auth/onboarding pages sit at the group's top level (`login`, `check-email`, `auth/*`, `onboarding/*`, `maintenance`); `/quickdb/login` doubles as the "send me to my workspace" entry for signed-in users. Nested route groups provide the shells: `(member)/` (dashboard + `settings/*`, layout = member sidebar) and `admin/(console)/` (layout = admin sidebar, requires admin). `admin/login` and `admin/login/mfa` are outside the console group. Old `/quickdb/admin/settings/*` URLs redirect to `/quickdb/settings/*` (next.config). Plain HTML forms POST with a `csrf_token` field; handlers answer 303 redirects with `?ok=`/`?error=` codes rendered by [Flash.tsx](src/components/quickdb-portal/Flash.tsx) (add new codes there). Server Components can't set cookies — that's why proxy.ts issues the CSRF cookie.
- **Server-first UI:** components are in [src/components/quickdb-portal/](src/components/quickdb-portal/); only `client/` (SubmitButton, NavLink, NavToggle, CopyButton) is `"use client"`. Keep it that way. The CSP is nonce-based with no `'unsafe-inline'` styles in production, so never use `style={...}`/`next/image` in the portal; add classes to [portal.css](src/app/quickdb/portal.css) (dark theme scoped under `.qdb-root`, intentionally not the portfolio's tokens). Charts are SVG attributes or `<meter>`.
- **Auth DAL:** [portalAuth.ts](src/lib/qdb/portalAuth.ts) — `getPortalSession`/`getPortalPolicy` are React `cache()`d per request, so layouts and pages both call `requireOnboardedPortalSession()` / `requireAdminPortalSession(permission)` (pages must still check; layouts don't re-run on client navigation).
- **Admin-controlled access policy:** [platformPolicyService.ts](src/lib/qdb/services/platformPolicyService.ts) stores one JSON row (`system_settings.platform_policy`, 15 s in-memory cache): plan mode (`login_only` hides plans and auto-assigns the default plan, `default_plan` auto-assigns but shows upgrades, `plan_required` adds the plan step), default plan, open sign-ups, allowed email domains, member sign-in methods, profile step, admin MFA, maintenance mode, announcement, trial plan/length. Edited at `/quickdb/admin/access`. `getRequiredOnboardingStep(user, policy)` and `advanceOnboarding()` drive onboarding from it.
- **Plans are DB-owned:** admins create/edit/archive plans at `/quickdb/admin/plans` ([planCatalogService.ts](src/lib/qdb/services/planCatalogService.ts)); plan codes are arbitrary slugs, "paid" means `price_cents > 0`. [catalog.ts](src/lib/qdb/catalog.ts) only seeds missing plans. Feature keys come from `FEATURE_DESCRIPTIONS`. Active plans are cached in memory for 30 s (`invalidatePlanCatalogCache()` after writes).
- **Admin sign-in** (`/quickdb/admin/login`) reuses the passwordless methods with `intent=admin`; non-admin accounts are refused before a session is created, and admins needing 2FA go to `/quickdb/admin/login/mfa`. Bootstrap the first admin with `npm run qdb:make-admin <email>`.
- **DB:** MySQL/MariaDB via `mysql2` ([db.ts](src/lib/qdb/db.ts)); env vars are all `QUICKDB_*` ([.env.example](.env.example)). Migrations are TS files in [src/lib/qdb/migrations/](src/lib/qdb/migrations/) tracked in `qdb_schema_migrations`, serialized with `GET_LOCK`, auto-applied from [src/instrumentation.ts](src/instrumentation.ts) and lazily before the first query. Never edit an applied migration — add a new one (`NNNN_name.ts`, registered in [migrations/index.ts](src/lib/qdb/migrations/index.ts)). MySQL 8 has no `ADD COLUMN IF NOT EXISTS`, and mysql2 prepared statements reject numeric `LIMIT ?` on MySQL 8.0.22+, so inline validated integers instead.
- No Redis: rate limits are per-instance memory, except magic-link limits (`rate_limit_counters` table); uploads/exports live in `storage_objects` (no local disk).

### Routing & pages

- **`src/app/page.tsx`** — the home page. Composes the portfolio from section components in [src/components/home/](src/components/home/) (`Home`, `Skills`, `Experience`, `Education`, `Works`, plus `NavBar`/`NavBarMobile`) and the contact footer. The sections are Server Components; the only client pieces are `CodeWindow` (the hero's typing editor), `HeroActions`, the nav, and [HomeMotion.tsx](src/components/home/HomeMotion.tsx), which owns **all** home-page GSAP and picks elements up by data attribute (`data-hero*`, `data-reveal`, `data-heading`, `data-count`, `data-pkg`, `data-timeline*` — documented at the top of that file). Add motion there rather than a `useGSAP` per section.
- **`src/app/(doc)/`** — route group for standalone project/doc pages: `/cv`, `/quick-cicd`. Each is its own SEO-optimized landing page.
- **`/quickdb`** — the QuickDB user guide, which is also QuickDB's public home on the site ([src/app/quickdb/(docs)/](src/app/quickdb/(docs)/)): the guide home at `/quickdb` plus a `[...slug]` page prerendered for every guide page, e.g. `/quickdb/get-started/install` (`generateStaticParams`, `dynamicParams = false`, `force-static`). It shares the `/quickdb` URL space with the portal: static portal routes win over the catch-all, and a guide section must never reuse a portal route's first segment. Content is data in [src/components/quickdb-docs/pages/](src/components/quickdb-docs/pages/) (blocks + a small inline markup, see `types.ts`); `nav.ts`'s `NAV` is the sidebar tree and mirrors the extension's own sidebar (Connections, Tools with the same groups, names, Codicon icons and colours, Query History, Saved Queries), with one page per Tools-view entry (most in `pages/toolPages.ts`); a page's URL keeps its content file's area, so regrouping never moves a page. `NAV` also drives prev/next, sitemap entries and the search index. Icons come from the `public/images/quickdb-docs/codicons.svg` sprite (Codicons, CC BY 4.0, credited in the footer). Screenshots named `t-*` were taken against a local PostgreSQL demo so the panels' Connection → Database → Schema → Table pickers show; `product.ts` holds the engine list and install links. Screenshots are real QuickDB panels in `public/images/quickdb-docs/` with numbered markers from `shots.ts`; chart thumbnails come from QuickDB's `src/charts` (`gallery.ts`). Short screen recordings (`{ t: "clip" }` blocks, the docs home's tour in `tour.ts`) are animated WebPs in `public/images/quickdb-docs/clips/`, each with a `-still` frame that `Clip.tsx` swaps in under `prefers-reduced-motion`, and the docs home's tour clips also have an 800 px `-sm` copy (`sm: true`); their sizes and alt text are in `clips.ts`. All three data files are generated, so regenerate them rather than hand-editing. Most guide pages open with a clip of their tool. The header and sidebar live in the `(docs)` layout (`DocsShell`), so they stay mounted between pages and the sidebar keeps its scroll; each page renders its column with `DocsPage`. The only client JS is `DocsSearch`, `DocsSidebar` (current page from the URL) and the theme toggle. [proxy.ts](src/proxy.ts) must skip the guide (a per-request CSP nonce would block its prerendered inline scripts): its matcher requires a path after `/quickdb/` and lists the guide's URL areas (`get-started`, `query`, `data`…), so **adding a new URL area means adding it to that matcher and to `GUIDE_AREAS` in security-headers.mjs** (`tests/quickdb-docs.test.ts` and `tests/security-headers.test.ts` fail otherwise). Old `/quickdb/docs/*` URLs redirect to `/quickdb/*` (next.config).
- **`/blog`** is a Bangla blog with five series: `python`, `fastapi`, `pydantic`, `sqlalchemy` and `ml` ([src/app/blog/](src/app/blog/)). `/blog` is the index; `[series]/[[...slug]]` prerenders every post (`generateStaticParams`, `dynamicParams = false`, `force-static`); `/blog/<series>` is the series home. The posts are **generated HTML** in `src/content/blog/<series>/` (`meta.json` holds nav, order and per-page title/description/TOC; `pages/*.html` are the bodies), read at build time by [src/lib/blog/content.ts](src/lib/blog/content.ts). [series.ts](src/lib/blog/series.ts) only describes each series. Never hand-edit `src/content/blog/`. Regenerate it with the importers in [scripts/blog/](scripts/blog/) (see its README):
  - `import_fastapi_bd.py` reads FastAPI, Pydantic and SQLAlchemy from the built `../fastapi-bd` site;
  - `import_ml.py` reads the Bangla ML Crash Course book in `../ml`;
  - hand-written posts live in `scripts/blog/extra/<series>/*.html`, with a JSON header comment that gives title, description and sidebar placement;
  - `build_extra_series.py python` builds the whole `python` series (Python 3.15 docs A–Z, ~68 posts) from `scripts/blog/extra/python/` alone: `index.html` is the series home and roadmap, every other post has a `group` and an `order`. Its examples are REPL sessions with real 3.15 output, so keep them doctest-clean; when adding a post, also add it to the roadmap in `index.html`.

  Post bodies are styled only by [blog.css](src/app/blog/blog.css) under `.bl-prose` with the portfolio tokens. Bengali text must not get `letter-spacing` (it breaks conjuncts), and the mono font has no Bengali glyphs. The only client JS is the sidebar, the search, the theme toggle and `ProseEnhancer` (client-side navigation for links between posts; ML widgets and quizzes from `public/blog-assets/ml/widgets.js`). Mermaid is pre-rendered to SVG and math is MathML. The blog is not proxied, so `security-headers.mjs` covers it; a new image host for posts goes into its `BLOG_IMG`. `tests/blog.test.ts` checks that order, nav, TOC and internal links match and that the fragments contain no scripts or inline handlers. Run it after every import. The sitemap lists every post automatically.
- SEO is a primary concern: `layout.tsx` holds global metadata, and pages emit JSON-LD structured data (`Person`, `SoftwareApplication`) via inline `<script type="application/ld+json">`. `robots.ts`, `sitemap.ts`, and `manifest.ts` are all `force-static` route handlers. **When adding a new doc page, add its URL to [src/app/sitemap.ts](src/app/sitemap.ts).**

### Content is data-driven

- **[src/components/home/data.ts](src/components/home/data.ts)** is the single source of truth for portfolio content (bio, skills, experience, education, works). Edit this file to update site content rather than touching the section components.
- **[src/components/doc/index.jsx](src/components/doc/index.jsx)** is a generic renderer for doc pages: it maps over a `data` array and switches on `item.type` (`"basic"` | `"list"` | `"tabs"`) to render cards, code blocks (via `ReactCodeBlocks`), and embedded videos. Doc pages pass their content array to this component instead of hand-writing markup.

### Styling, theming & animation

- Tailwind v4 (PostCSS plugin, no `tailwind.config.js`). Everything lives in **[src/app/globals.css](src/app/globals.css)**.
- **Theming is token-based.** Semantic CSS variables (`--canvas`, `--surface`, `--fg`, `--muted`, `--line`, `--accent`, `--glow`, …) are defined for dark (`:root`) and light (`:root[data-theme="light"]` + a `prefers-color-scheme: light` block for the system default). They are exposed to Tailwind via `@theme inline` so utilities like `bg-surface`, `text-fg`, `text-muted`, `border-line`, `text-accent` re-resolve live on theme flip. **Use these tokens, not literal `slate-*`/`white`/`emerald-*` classes** — hardcoded colors break light mode and the single-accent (emerald/teal) consistency across all pages.
- Theme is chosen by system preference by default; a manual override is persisted to `localStorage` under `theme` and applied as `data-theme` on `<html>` by an inline no-FOUC script in [layout.tsx](src/app/layout.tsx). [ThemeToggle.tsx](src/components/ThemeToggle.tsx) flips it; doc pages mount it via [DocThemeToggle.tsx](src/components/DocThemeToggle.tsx).
- **Shared component utilities** keep markup lean and consistent: `.glass`, `.glass-card`, `.rail` (hover accent rail), `.eyebrow`, `.chip`, `.btn-accent`/`.btn-ghost`, `.sheen` (hover sweep), `.text-gradient`, `.aurora` + `.aurora-grid` (themed ambient background). Prefer these over re-deriving long class strings.
- **Animation is CSS scroll-driven** (`animation-timeline: view()/scroll()`) for performance — compositor-only, no JS. Reveal classes: `.reveal`, `.reveal-left/right`, `.reveal-scale`, `.reveal-blur`; a `[data-stagger]` parent staggers its children by a `--i` index var; `.scroll-progress` (top bar) and `.scrub-out`/`.parallax` use the scroll timeline. All gated behind `@supports` (visible fallback) and disabled under `prefers-reduced-motion`. Hover lifts on `.glass-card` use the `translate` longhand so they compose with `transform`-based reveals instead of being overridden.
- **GSAP & @gsap/react**: `gsap` and `@gsap/react` are installed for complex UI animations and scroll triggers. Official GSAP skills are configured in `.agents/skills/` and `.claude/skills/`.
- [src/components/ScrollAnimate.tsx](src/components/ScrollAnimate.tsx) is the legacy JS IntersectionObserver reveal wrapper — superseded by the CSS reveal classes; no longer used.

### Conventions

- Path aliases (see [tsconfig.json](tsconfig.json)): `@src/*`, `@components/*`, `@public/*`. Note some files import via relative paths (`../../../components/...`); both styles exist.
- Section/page components are React Server Components by default; only files needing hooks/interactivity (e.g. `ScrollAnimate`, `InfiniteCounter`, `doc/index.jsx`) carry `"use client"`.
- `src/components/PdfGenerator.tsx.disabled` is intentionally disabled (the `.disabled` extension keeps it out of the build); don't re-enable without reason.
- ESLint uses a flat config ([eslint.config.mjs](eslint.config.mjs)) extending Airbnb + Next + Prettier; formatting is enforced via `eslint-plugin-prettier` ([.prettierrc.js](.prettierrc.js)).
</content>
</invoke>

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
