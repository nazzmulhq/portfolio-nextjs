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
npm run qdb:make-migration <name>     # new src/lib/qdb/migrations/<utc-ts>_<name>.ts (+ regenerates index.ts)
npm run qdb:rollback                  # revert last migration (needs a `down` step)
npm run qdb:seed                      # re-sync catalog.json plans/features/packages + RBAC
npm run qdb:make-admin <email>        # promote a user who has signed in once
npm run qdb:generate-keys             # Ed25519 auth/lease keys + AES field key for .env
```

There is no test suite. `npm install` requires `legacy-peer-deps=true` (set in `.npmrc`) because of React 19 peer-dependency conflicts.

## Architecture

Single-developer portfolio site plus the QuickDB account backend. Next.js 16 (App Router) + React 19 + Tailwind CSS v4, running with a Node server (route handlers under `src/app/api/`).

- **[next.config.mjs](next.config.mjs)** — no static export anymore. Portfolio pages still set `export const dynamic = "force-static"`; QuickDB portal pages are `force-dynamic`. `basePath` is read from `NEXT_PUBLIC_BASE_PATH` env at build time.
- **[src/proxy.ts](src/proxy.ts)** (Next 16's renamed middleware) only acts on QuickDB paths: security headers and issuing the `qdb_csrf` cookie before portal pages render. Everything else passes through.

### QuickDB backend (port of the FastAPI service in `../quickdb/backend`)

- **Backend = `src/app/api/quickdb/**/route.ts`** (111 thin re-exports) → handlers in [src/lib/qdb/routers/](src/lib/qdb/routers/) (`v1.ts`, `extensionApi.ts`, `portal.ts`, `adminPortal.ts`) → domain logic in [src/lib/qdb/services/](src/lib/qdb/services/). API base for clients = `<origin>/api/quickdb` (extension calls `<base>/v1/...` and `<base>/api/v1/...`).
- **Portal UI = `src/app/(quickdb-portal)/quickdb/**`** (login, onboarding, dashboard, billing, account, admin). Plain HTML forms POST to `/api/quickdb/...` with a `csrf_token` field; handlers answer 303 redirects. Server Components can't set cookies — that's why proxy.ts issues the CSRF cookie. Styles are [portal.css](src/app/(quickdb-portal)/quickdb/portal.css), the backend's dark CSS scoped under `.qdb-root` (intentionally not the portfolio's theme tokens).
- **DB:** MySQL/MariaDB via `mysql2` ([db.ts](src/lib/qdb/db.ts)); env vars are all `QUICKDB_*` ([.env.example](.env.example)). Migrations are TS files in [src/lib/qdb/migrations/](src/lib/qdb/migrations/) tracked in `qdb_schema_migrations`, serialized with `GET_LOCK`, auto-applied from [src/instrumentation.ts](src/instrumentation.ts) and lazily before the first query. Never edit an applied migration — add a new one.
- No Redis: rate limits are per-instance memory, except magic-link limits (`rate_limit_counters` table); uploads/exports live in `storage_objects` (no local disk).

### Routing & pages

- **`src/app/page.tsx`** — the home page. Composes the portfolio from section components in [src/components/home/](src/components/home/) (`Home`, `Skills`, `Experience`, `Education`, `Works`, plus `NavBar`/`NavBarMobile`). Renders inside a fixed "glass terminal" frame with an ambient animated background.
- **`src/app/(doc)/`** — route group for standalone project/doc pages: `/cv`, `/quickdb`, `/quick-cicd`. Each is its own SEO-optimized landing page.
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
