# QuickDB Backend — Complete Step-by-Step Build Plan & Full Implementation

> **Scope:** Production-ready FastAPI + Async SQLAlchemy 2 + MySQL 8 + Redis 7 backend with **GitHub & Google OAuth (PKCE S256)**, automatic browser tab close back to VS Code / Desktop, **Free / Opt-in 90-Day One-Time Pro Trial / Paid Pro** plans, **mandatory sign-in**, **offline fail-closed tab locking**, high-traffic scaling, and full security hardening — plus the exact VS Code extension & Desktop client wiring.

---

## Table of Contents

1. [Architecture & End-to-End Flows](#1-architecture--end-to-end-flows)
2. [Folder Structure (FastAPI Docs + DI + Repository Pattern)](#2-folder-structure-fastapi-docs--di--repository-pattern)
3. [Step 1 — Project Setup, Dependencies & Environment](#step-1--project-setup-dependencies--environment)
4. [Step 2 — Core Infrastructure (`app/core/`)](#step-2--core-infrastructure-appcore)
5. [Step 3 — Async Database Models & Alembic (`app/models/`, `alembic/`)](#step-3--async-database-models--alembic-appmodels-alembic)
6. [Step 4 — Repositories & Domain Services (`app/domain/`)](#step-4--repositories--domain-services-appdomain)
7. [Step 5 — DI Providers, Schemas, Routers, Browser Return Page, `main.py` & CLI](#step-5--di-providers-schemas-routers-browser-return-page-mainpy--cli)
8. [Step 6 — High Traffic, Nginx Reverse Proxy, Docker & Security Hardening](#step-6--high-traffic-nginx-reverse-proxy-docker--security-hardening)
9. [Step 7 — VS Code Extension & Desktop Wiring (Mandatory Login + Offline Lock + Opt-In Trial)](#step-7--vs-code-extension--desktop-wiring-mandatory-login--offline-lock--opt-in-trial)
10. [Step 8 — OAuth Provider Setup, Deployment & Verification Runbook](#step-8--oauth-provider-setup-deployment--verification-runbook)

---

## 1. Architecture & End-to-End Flows

### 1.1 Google / GitHub Login Flow (Click -> Browser -> Close Tab -> Back to VS Code)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant VSCode as VS Code / Desktop Client
    participant Browser as System Browser
    participant API as FastAPI Backend (/v1/auth)
    participant OAuth as GitHub / Google
    participant DB as MySQL 8 + Redis

    User->>VSCode: Click "Sign in with Google" or "Sign in with GitHub"
    VSCode->>VSCode: Generate PKCE (verifier, S256 challenge), state, install_id
    VSCode->>API: POST /v1/auth/transactions {provider, code_challenge, state, redirect_uri, install_id}
    API->>DB: Store hashed provider_state, nonce, challenge, redirect_uri (TTL 300s)
    API-->>VSCode: { authorization_url, expires_in }
    VSCode->>Browser: openExternal(authorization_url)
    Browser->>OAuth: User authenticates & consents
    OAuth-->>Browser: 302 -> /v1/auth/callback/{provider}?code=...&state=...
    API->>DB: Atomic claim: UPDATE oauth_transactions SET used_at=now WHERE used_at IS NULL
    API->>OAuth: Exchange code with client_secret; verify GitHub /user/emails or Google JWKS + nonce
    API->>DB: Resolve or create User (Free plan by default, NO auto-trial), store single-use AuthCode hash
    API-->>Browser: 200 HTML page: auto-triggers vscode://quickdb.quickdb/auth?code=...&state=... + window.close()
    Browser-->>VSCode: OS deep-link routes URI to AuthUriHandler
    VSCode->>API: POST /v1/auth/token {code, code_verifier, device}
    API->>DB: Atomic burn AuthCode + verify PKCE S256 + verify install_id + enforce device_limit
    API-->>VSCode: { access_token (15m Ed25519 JWT), refresh_token (30d), session_id, device_id, user }
    VSCode->>API: POST /v1/access/lease {nonce, client_version}
    API-->>VSCode: Signed short-TTL Ed25519 lease (e.g. 120s)
    VSCode->>VSCode: Save tokens in SecretStorage, unlock Sidebar + broadcastSignedIn() to tabs
```

### 1.2 Plan & Trial Rules (Free / Opt-in 90-Day Pro Trial / Paid Pro)

| Rule                     | Behavior                                                                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Default on Sign-Up**   | Every new account starts on **`free`** (`status: "free"`). The 90-day trial is **NOT** activated automatically on sign-up.                                    |
| **Opt-in 90-Day Trial**  | Eligible users explicitly click **"Activate 90-Day Pro Trial"** (`POST /v1/trials/activate`).                                                                 |
| **One-Time Enforcement** | Enforced in MySQL with `UNIQUE(user_id)` **and** `UNIQUE(device_install_hash)` inside `trials`. One trial per account **and** per machine/device.             |
| **Trial Expiry**         | Checked strictly against server UTC time (`utcnow()`). When `now >= trial.ends_at`, `/v1/access/lease` and `/v1/auth/me` immediately drop back to **`free`**. |
| **Paid Pro Plan**        | Stored in `subscriptions` (written by billing webhook / checkout fulfillment). Active `pro` subscription overrides trial & free.                              |

### 1.3 Mandatory Login & Offline Tab Locking

- **`isLoginRequired()` is unconditionally `true`**. No bypass setting and no unauthenticated access.
- **Short-TTL Signed Lease + Heartbeat**:
    - Client holds a short-lived Ed25519-signed lease (`lease_ttl = 120s` default, configurable 30–600s) verified locally using the pinned Ed25519 public key (`LeaseHolder` in `src/core/licensing/lease.ts`).
    - Heartbeat refreshes the lease every 60 seconds while active.
- **Offline / Signed-Out Fail-Closed**:
    - If the user is **signed out**, **offline** (heartbeat/lease/network probe fails and the short lease expires or network is unavailable), or the session is revoked on the server:
        1. `AccessGate.guard()` blocks opening any database command or tab and shows the login/offline prompt.
        2. `getReactWebviewHtml()` returns the **lock screen HTML** instead of rendering the React panel (`table-viewer`, `query-console`, etc.).
        3. `broadcastSignedOut()` / `broadcastOffline()` pushes `{ command: "signedOut", reason: "offline" | "signed_out" }` to all open webviews so **already-open tabs immediately switch to the same login/offline gate message** instead of staying usable.
        4. Same rule in Electron Desktop (`desktop/main.js` IPC gate).

### 1.4 Extension Login, Logout, Silent Token Refresh & Uninstall/Reinstall Reset

| Event                               | Client Action (`BackendClient` + `InstallLifecycle` + `desktop/auth.js`)                                                                                                                                                                                                                                                                                                                                                                             | Backend Action (`SessionService` + `AuthService`)                                                                                                           | Resulting User State                                        |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| **Extension / App Login**           | Click Login -> PKCE `S256` -> System Browser (Google/GitHub) -> Deep link callback -> Store `access_token`, `refresh_token`, `device_id`, `install_fingerprint`, and signed lease.                                                                                                                                                                                                                                                                   | Creates/updates `Device(install_hash)`, `UserSession`, and initial `RefreshToken` hash.                                                                     | Signed in; browser tab auto-closes.                         |
| **Access Token Expires (Online)**   | **Never logs out.** Proactive refresh `< 90s` before `exp` OR reactive single-flight refresh on HTTP `401` (`token_expired` / `invalid_token`) and replays request transparently.                                                                                                                                                                                                                                                                    | `POST /v1/auth/refresh` atomically rotates `refresh_token` (`rotated_at` claim) and mints fresh 15m JWT.                                                    | **Seamless — stays logged in.**                             |
| **Multi-Window Refresh Race**       | Concurrent VS Code window gets HTTP `409 refresh_raced` -> waits 250ms, re-reads newly rotated token from shared `SecretStorage`, retries once; `secrets.onDidChange` syncs all windows.                                                                                                                                                                                                                                                             | Rejects duplicate refresh within 10s (`REFRESH_RACE_GRACE`) with `409` without revoking session; revokes only after grace window expires (reuse detection). | **Zero accidental sign-outs.**                              |
| **Offline / `5xx` When Refreshing** | **Never deletes `refresh_token`** on network timeout, offline state, `5xx`, or normal `403` (`pro_required`, `rate_limited`). Tabs lock with offline/login lock screen; once internet returns, next heartbeat silently refreshes.                                                                                                                                                                                                                    | Existing `UserSession` & `RefreshToken` remain valid until `expires_at` (30d rolling / 90d max).                                                            | Tabs locked while offline; resumes online without re-login. |
| **Explicit Logout (`Sign Out`)**    | Calls `POST /v1/auth/logout` (fallback `POST /v1/auth/revoke` with `{ refresh_token, device_id, reason: "logout" }` if JWT already expired), clears all `SecretStorage` & `globalState` auth keys, locks open tabs.                                                                                                                                                                                                                                  | Marks `sessions.revoked_at = NOW()`, `revoke_reason = 'logout'`.                                                                                            | Logged out; requires Google/GitHub sign-in.                 |
| **Uninstall / Reinstall**           | VS Code preserves `SecretStorage` & `globalState` across uninstall/reinstall (and Electron preserves `userData`). On startup (`activate()`), `InstallLifecycle` compares current install directory/binary fingerprint (`dev:ino:birthtimeMs`) against stored `install_fingerprint`. On mismatch: sends best-effort `POST /v1/auth/revoke` (`reason: "reinstall"`), wipes local tokens/lease/installId/cache, and stamps the new install fingerprint. | Revokes prior installation's server session (`revoke_reason = 'reinstall'`).                                                                                | **Must log in again after reinstall.**                      |

---

## 2. Folder Structure (FastAPI Docs + DI + Repository Pattern)

```text
backend/
├── .env.example
├── Dockerfile
├── docker-compose.yml
├── pyproject.toml
├── alembic.ini
├── deploy/
│   └── nginx.conf
├── alembic/
│   ├── env.py
│   ├── script.py.mako
│   └── versions/
│       └── 20261125_0001_initial_schema.py
├── app/
│   ├── __init__.py
│   ├── main.py                         # Top-level `app = FastAPI(...)` (NOT wrapped in create_app)
│   ├── manage.py                       # CLI: generate-keys, seed, make-admin
│   ├── catalog.json                    # Plan & feature matrix synced with src/core/licensing/features.ts
│   ├── core/
│   │   ├── __init__.py
│   │   ├── audit.py                    # Sanitized audit logger (strips tokens/secrets)
│   │   ├── cache.py                    # Redis + in-memory fallback rate limiter & response cache
│   │   ├── config.py                   # Pydantic BaseSettings + production safety validator
│   │   ├── database.py                 # Async SQLAlchemy engine, pooling, utcnow()
│   │   ├── dependencies.py             # Depends() hub: Repos, Services, Auth, WebAuth, CSRF, Rate limits, SSR
│   │   ├── errors.py                   # ApiError & Appendix-D global exception handlers
│   │   ├── middleware.py               # Security headers (API no-store vs SSR CSP), X-Request-Id, trusted proxy IP
│   │   ├── providers.py                # GitHub OAuth & Google OIDC verification + JWKS cache
│   │   ├── redirects.py                # Strict redirect_uri allow-list (+ internal web portal callback)
│   │   └── security.py                 # Ed25519 KeyRing, JWT access tokens, web cookie/PKCE tokens, PKCE, leases
│   ├── models/
│   │   ├── __init__.py
│   │   ├── base.py                     # Base, BigIntPK, UtcDateTime (DATETIME(6)), new_public_id
│   │   ├── user.py                     # User, UserIdentity
│   │   ├── oauth.py                    # OAuthTransaction, AuthCode
│   │   ├── session.py                  # Device, UserSession, RefreshToken
│   │   ├── entitlement.py              # Plan, Feature, PlanFeature, PlanLimit, Trial, Subscription
│   │   └── audit.py                    # AuditLog
│   ├── domain/
│   │   ├── __init__.py
│   │   ├── auth/
│   │   │   ├── __init__.py
│   │   │   ├── repository.py           # AuthRepository (OAuthTransaction, AuthCode)
│   │   │   └── service.py              # AuthService (pure domain logic & DTOs — no HTML strings)
│   │   ├── users/
│   │   │   ├── __init__.py
│   │   │   ├── repository.py           # UserRepository (User, UserIdentity)
│   │   │   └── service.py              # UserService (resolve_identity, unlink, ensure_usable)
│   │   ├── sessions/
│   │   │   ├── __init__.py
│   │   │   ├── repository.py           # SessionRepository (Device, UserSession, RefreshToken)
│   │   │   └── service.py              # SessionService (rotation, reuse detection, revoke, heartbeat)
│   │   └── entitlements/
│   │       ├── __init__.py
│   │       ├── repository.py           # EntitlementRepository (Plan, Feature, Trial, Subscription)
│   │       └── service.py              # EntitlementService (effective, activate_trial, seed_catalog)
│   │   ├── billing/
│   │   │   ├── __init__.py
│   │   │   ├── repository.py           # BillingRepository (BillingPackage, Subscription, PaymentTransaction)
│   │   │   └── service.py              # BillingService (checkout, renew, cancel/resume, Stripe webhooks)
│   │   └── admin/
│   │       ├── __init__.py
│   │       └── service.py              # AdminService (plan/package CRUD, manual grants, payment ledger)
│   ├── templates/                      # Jinja2 Server-Side Rendered (SSR) HTML pages
│   │   ├── base.html
│   │   ├── auth/
│   │   │   ├── login.html              # SSR Google/GitHub sign-in page
│   │   │   ├── callback.html           # SSR deep-link handoff + auto window.close() (CSP nonce)
│   │   │   └── error.html              # SSR OAuth error / expired link page
│   │   ├── plans/
│   │   │   └── index.html              # SSR Free / 90-Day Opt-In Trial / Pro & packages showcase
│   │   ├── billing/
│   │   │   └── index.html              # SSR Bills, active subscription, package checkout, renew & invoices
│   │   ├── admin/
│   │   │   ├── plans.html              # SSR Admin Plan, feature & package management UI
│   │   │   └── users.html              # SSR Admin Users, manual plan grants/renewals & payment ledger
│   │   └── account/
│   │       └── index.html              # SSR Account, connected providers, trial activation & active sessions
│   ├── static/
│   │   └── app.css                     # Shared SSR styles (served via StaticFiles, CSP style-src 'self')
│   └── api/
│       ├── __init__.py
│       ├── web/
│       │   ├── __init__.py
│       │   ├── router.py               # SSR HTML routes (/login, /plans, /billing, /account, /oauth/callback/web)
│       │   └── admin_router.py         # SSR Admin routes (/admin/plans, /admin/users, /admin/subscriptions/*)
│       └── v1/
│           ├── __init__.py
│           ├── schemas/
│           │   ├── __init__.py
│           │   ├── auth.py             # Request/Response Pydantic schemas for /v1/auth/*
│           │   ├── access.py           # Request/Response Pydantic schemas for /v1/access/* & trials
│           │   ├── billing.py          # Schemas for /v1/billing/* (packages, checkout, summary)
│           │   └── admin.py            # Schemas for /v1/admin/* (plans, packages, user grants)
│           └── routers/
│               ├── __init__.py
│               ├── auth.py             # /v1/auth/* routes + SSR callback rendering via TemplatesDep
│               ├── access.py           # /v1/access/*, /v1/plans, /v1/me/features, /v1/trials/activate
│               ├── billing.py          # /v1/billing/* (packages, summary, checkout, renew, cancel, webhook)
│               └── admin.py            # /v1/admin/* RBAC-protected plan, package & subscription routes
└── tests/
    ├── __init__.py
    ├── conftest.py
    ├── test_auth.py
    ├── test_cache.py
    ├── test_lease.py
    ├── test_security.py
    └── test_sessions.py
```

---

## Step 1 — Project Setup, Dependencies & Environment

### 1.1 `backend/pyproject.toml`

```toml
[project]                                  # Standard PEP 621 package metadata table
name = "quickdb-backend"                   # Package distribution name
version = "0.1.0"                          # Initial backend release version
description = "QuickDB account, OAuth, session, entitlement, SSR UI and lease service"
requires-python = ">=3.11"                 # Needed for datetime.UTC and PEP 604 `X | Y` types
dependencies = [
    "fastapi==0.115.6",                    # ASGI web framework + Depends DI + Pydantic validation
    "uvicorn[standard]==0.34.0",           # High-speed ASGI server with uvloop + httptools
    "sqlalchemy[asyncio]==2.0.36",         # Async ORM + typed Mapped columns
    "asyncmy==0.2.10",                     # Pure-C/Python async MySQL 8 driver
    "alembic==1.14.0",                     # Database schema migration runner
    "redis==5.2.1",                        # Distributed rate limiter + response cache client
    "pydantic-settings==2.7.1",            # Typed env/.env settings validation on startup
    "pyjwt[crypto]==2.10.1",               # EdDSA (Ed25519) & RS256 JWT encode/verify
    "cryptography==44.0.0",                # Ed25519 key generation + PEM serialization
    "httpx==0.28.1",                       # Async HTTP client for GitHub & Google OAuth calls
    "jinja2==3.1.5",                       # Server-Side Rendered (SSR) HTML templates
    "python-multipart==0.0.12",            # Parses HTML <form method="post"> Form(...) fields
]

[project.optional-dependencies]            # Extra packages installed with `pip install -e .[test]`
test = [
    "pytest==8.3.4",                       # Test runner
    "pytest-asyncio==0.25.0",              # Async test support for FastAPI + SQLAlchemy
    "aiosqlite==0.20.0",                   # Fast in-memory SQLite async driver for unit tests
]

[build-system]
requires = ["setuptools>=69"]              # Build backend for editable & wheel installs
build-backend = "setuptools.build_meta"

[tool.setuptools.packages.find]
include = ["app*"]                         # Include `app/` Python package automatically

[tool.pytest.ini_options]
asyncio_mode = "auto"                      # Run `async def test_*` automatically without decorators
asyncio_default_fixture_loop_scope = "function"  # Fresh event loop per test for clean isolation
testpaths = ["tests"]                      # Discover tests under `tests/`
filterwarnings = ["error::DeprecationWarning:app.*"]  # Fail tests if our code uses deprecated APIs
```

### 1.2 `backend/.env.example`

```dotenv
APP_ENV=development                                                     # development | test | production
PUBLIC_BASE_URL=http://127.0.0.1:8000                                   # External HTTPS base URL in prod (no trailing slash)

# MySQL 8 async (production) or SQLite (local dev only)
DATABASE_URL=mysql+asyncmy://quickdb:change-me@127.0.0.1:3306/quickdb?charset=utf8mb4  # Async MySQL DSN (utf8mb4 safe for all Unicode)
REDIS_URL=redis://127.0.0.1:6379/0                                      # Redis connection for rate limits & /v1/plans cache

# Separate Ed25519 keys (generate via: python -m app.manage generate-keys)
AUTH_SIGNING_KEY=                                                       # Private key signing short-lived JWT access/web tokens
AUTH_SIGNING_KEY_ID=auth-2026-11                                        # JWT `kid` header for auth key rotation
LEASE_SIGNING_KEY=                                                      # Distinct private key signing client entitlement leases
LEASE_SIGNING_KEY_ID=lease-2026-11                                      # Lease `kid` verified by extension/desktop
LEASE_NEXT_PUBLIC_KEY=                                                  # Optional staged next public key for zero-downtime rotation
LEASE_NEXT_KEY_ID=                                                      # Key ID matching LEASE_NEXT_PUBLIC_KEY

# OAuth Credentials (confidential server-side only)
GITHUB_CLIENT_ID=                                                       # GitHub OAuth App Client ID
GITHUB_CLIENT_SECRET=                                                   # GitHub OAuth App Secret (never ships in extension)
GOOGLE_CLIENT_ID=                                                       # Google Web OAuth Client ID
GOOGLE_CLIENT_SECRET=                                                   # Google Web OAuth Client Secret (server-side only)

# Security, Trials & Stripe Billing
MIN_CLIENT_VERSION=1.2.26                                               # Minimum VS Code / Desktop version allowed to obtain leases
LEASE_TTL=120                                                           # Offline/online lock threshold in seconds (short fail-closed lease)
TRIAL_DAYS=90                                                           # Duration of opt-in one-time Pro trial (in days)
RATE_LIMIT_AUTH_PER_MINUTE=30                                           # Max OAuth/refresh/revoke requests per IP per 60s
RATE_LIMIT_LEASE_PER_MINUTE=120                                         # Max lease heartbeats per session per 60s
TRUSTED_PROXIES=127.0.0.1,172.30.0.10                                   # Nginx proxy IPs allowed to supply X-Forwarded-For
STRIPE_SECRET_KEY=                                                      # Stripe secret API key (`sk_live_...` / `sk_test_...`)
STRIPE_WEBHOOK_SECRET=                                                  # Stripe `whsec_...` HMAC signing secret for `/v1/billing/webhooks/stripe`
```

---

## Step 2 — Core Infrastructure (`app/core/`)

### 2.1 `backend/app/core/config.py`

```python
"""Settings loaded from environment variables or .env in development."""

from __future__ import annotations  # Postpone evaluation of type hints (`X | Y`, forward refs)

import base64                       # Used for unpadded URL-safe base64 encoding (`b64url`)
from functools import lru_cache     # Caches `get_settings()` singleton so env parses once
from typing import Literal          # Restricts `app_env` to exact valid mode strings

from pydantic import Field, field_validator, model_validator  # Declarative config constraints
from pydantic_settings import BaseSettings, SettingsConfigDict  # Loads env vars + `.env` file

# Allowed custom URI schemes for VS Code forks and Electron Desktop deep-link callbacks
DEFAULT_REDIRECT_SCHEMES = (
    "vscode,vscode-insiders,vscodium,cursor,windsurf,positron,trae,kiro,quickdb"
)


class Settings(BaseSettings):
    # Read `.env` in UTF-8 and ignore unknown shell env keys cleanly
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: Literal["development", "test", "production"] = "development"  # Current runtime environment
    public_base_url: str = "http://127.0.0.1:8000"                         # Canonical API/portal origin

    database_url: str = "sqlite+aiosqlite:///./quickdb-dev.db"             # Defaults to SQLite only for quick local startup
    redis_url: str | None = None                                           # None -> in-memory fallback; required in production

    github_client_id: str | None = None                                    # GitHub OAuth app client ID
    github_client_secret: str | None = None                                # GitHub OAuth app secret
    google_client_id: str | None = None                                    # Google OAuth web client ID
    google_client_secret: str | None = None                                # Google OAuth web secret

    # Two distinct Ed25519 private keys (PEM with literal \n) so auth compromise cannot forge leases
    auth_signing_key: str | None = None
    auth_signing_key_id: str = "auth-dev"
    lease_signing_key: str | None = None
    lease_signing_key_id: str = "lease-dev"
    lease_next_public_key: str | None = None
    lease_next_key_id: str | None = None

    stripe_secret_key: str | None = None                                   # Stripe API key for Checkout & Customer Portal
    stripe_webhook_secret: str | None = None                               # Stripe HMAC webhook secret (`whsec_...`)

    access_token_ttl: int = Field(900, ge=60, le=3600)                     # 15m JWT lifetime (refreshed silently via refresh_token)
    refresh_token_ttl: int = Field(2_592_000, ge=3600)                     # 30d sliding session TTL
    session_absolute_ttl: int = Field(31_536_000, ge=86_400)               # 365d hard cap regardless of refreshes
    refresh_race_grace: int = Field(30, ge=0, le=120)                      # 30s grace before concurrent refresh triggers reuse kill
    lease_ttl: int = Field(120, ge=30, le=600)                             # 120s short lease -> going offline locks tabs quickly
    oauth_transaction_ttl: int = Field(300, ge=60, le=900)                 # 5m lifetime for PKCE OAuth handshake
    auth_code_ttl: int = Field(60, ge=10, le=300)                          # 60s one-time code returned via deep link
    trial_days: int = Field(90, ge=0, le=365)                              # Opt-in one-time Pro trial length (90 days)

    min_client_version: str = "1.2.26"                                     # Oldest extension version permitted
    redirect_schemes: str = DEFAULT_REDIRECT_SCHEMES                       # Comma-separated allowed editor URI schemes
    extension_id: str = "quickdb.quickdb"                                  # Exact authority expected in `<scheme>://quickdb.quickdb/auth`
    trusted_proxies: str = ""                                              # Comma-separated proxy IPs permitted for X-Forwarded-For

    rate_limit_auth_per_minute: int = Field(30, ge=1)                      # Auth endpoint budget per IP/min
    rate_limit_lease_per_minute: int = Field(120, ge=1)                    # Heartbeat lease budget per session/min
    max_body_bytes: int = Field(64 * 1024, ge=1024)                        # 64 KiB max request body to defeat payload floods

    db_pool_size: int = Field(20, ge=1, le=200)                            # Persistent MySQL connections per worker
    db_max_overflow: int = Field(20, ge=0, le=200)                         # Extra burst connections allowed under spike load
    db_pool_recycle: int = Field(1800, ge=60)                              # Recycle MySQL sockets every 30m before wait_timeout drops them

    @field_validator("public_base_url")
    @classmethod
    def _strip_slash(cls, v: str) -> str:
        # Ensure URL joins like `{public_base_url}/v1/...` never produce double slashes
        return v.rstrip("/")

    @model_validator(mode="after")
    def _production_checks(self) -> "Settings":
        # Fail fast at boot in production if any security invariant is missing
        if self.app_env != "production":
            return self
        problems: list[str] = []
        if not self.auth_signing_key or not self.lease_signing_key:
            problems.append("AUTH_SIGNING_KEY and LEASE_SIGNING_KEY are required")
        elif self.auth_signing_key.strip() == self.lease_signing_key.strip():
            problems.append("AUTH_SIGNING_KEY and LEASE_SIGNING_KEY must be different keys")
        if self.auth_signing_key_id == self.lease_signing_key_id:
            problems.append("the auth and lease key ids must differ")
        if self.auth_signing_key_id.endswith("-dev") or self.lease_signing_key_id.endswith("-dev"):
            problems.append("set real key ids (not the -dev defaults)")
        if not self.public_base_url.startswith("https://"):
            problems.append("PUBLIC_BASE_URL must be https")
        if self.database_url.startswith("sqlite"):
            problems.append("DATABASE_URL must point at MySQL, not SQLite")
        if not self.redis_url:
            problems.append("REDIS_URL is required (rate limits and caches)")
        if not (self.github_client_id and self.github_client_secret) and not (
            self.google_client_id and self.google_client_secret
        ):
            problems.append("configure at least one sign-in provider (GitHub or Google)")
        if problems:
            raise ValueError("Unsafe production configuration: " + "; ".join(problems))
        return self

    @property
    def redirect_scheme_set(self) -> frozenset[str]:
        # Parsed immutable set used for O(1) scheme allow-list lookups
        return frozenset(s.strip().lower() for s in self.redirect_schemes.split(",") if s.strip())

    @property
    def trusted_proxy_set(self) -> frozenset[str]:
        # Only requests directly from these IPs may supply X-Forwarded-For
        return frozenset(s.strip() for s in self.trusted_proxies.split(",") if s.strip())

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    def provider_configured(self, provider: str) -> bool:
        # Check whether both client_id and client_secret exist for GitHub/Google
        if provider == "github":
            return bool(self.github_client_id and self.github_client_secret)
        if provider == "google":
            return bool(self.google_client_id and self.google_client_secret)
        return False

    def callback_url(self, provider: str) -> str:
        # Canonical redirect_uri registered inside GitHub/Google developer consoles
        return f"{self.public_base_url}/v1/auth/callback/{provider}"


@lru_cache
def get_settings() -> Settings:
    # Single cached Settings object shared across app lifespan & CLI scripts
    return Settings()


def b64url(data: bytes) -> str:
    # Unpadded URL-safe base64 required by RFC 7636 (PKCE) and RFC 7515 (JWS/JWT)
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")
```

### 2.2 `backend/app/core/database.py`

```python
"""Async SQLAlchemy 2 database engine and session factory."""

from __future__ import annotations

from datetime import UTC, datetime   # Timezone-aware UTC source
from typing import Any

from sqlalchemy import event         # Used to enable foreign_keys PRAGMA when using SQLite
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine


def utcnow() -> datetime:
    # Strip tzinfo after reading UTC so timestamps fit uniformly in MySQL DATETIME(6) and SQLite
    return datetime.now(UTC).replace(tzinfo=None)


def make_engine(
    url: str,
    *,
    pool_size: int = 20,
    max_overflow: int = 20,
    pool_recycle: int = 1800,
) -> AsyncEngine:
    if url.startswith("sqlite"):
        # SQLite needs FK enforcement enabled per connection (disabled by default in SQLite)
        engine = create_async_engine(url, future=True)

        @event.listens_for(engine.sync_engine, "connect")
        def _sqlite_fk(dbapi_conn: Any, _record: Any) -> None:
            cur = dbapi_conn.cursor()
            cur.execute("PRAGMA foreign_keys=ON")  # Match MySQL ON DELETE CASCADE behavior in tests
            cur.close()

        return engine

    # Production MySQL async pool: pre-ping validates sockets before checkout; recycle avoids stale TCP closes
    return create_async_engine(
        url,
        future=True,
        pool_pre_ping=True,
        pool_size=pool_size,
        max_overflow=max_overflow,
        pool_recycle=pool_recycle,
    )


class Database:
    engine: AsyncEngine
    sessionmaker: async_sessionmaker[AsyncSession]

    def __init__(
        self,
        url: str,
        *,
        pool_size: int = 20,
        max_overflow: int = 20,
        pool_recycle: int = 1800,
    ) -> None:
        self.engine = make_engine(
            url,
            pool_size=pool_size,
            max_overflow=max_overflow,
            pool_recycle=pool_recycle,
        )
        # expire_on_commit=False keeps ORM attributes readable after `await db.commit()`
        self.sessionmaker = async_sessionmaker(self.engine, expire_on_commit=False, class_=AsyncSession)

    async def dispose(self) -> None:
        # Cleanly close all pooled connections during app shutdown lifespan
        await self.engine.dispose()
```

### 2.3 `backend/app/core/cache.py` (Redis Rate Limiter + Response Cache)

```python
"""Redis rate limiting and high-traffic read caching with in-process fallback."""

from __future__ import annotations

import json                          # Serialize cached plans JSON safely in Redis
import logging
import time                          # Monotonic clock prevents NTP clock-jump issues in TTL math
from typing import Any, Protocol     # Structural interface satisfied by MemoryCounter & RedisCounter

log = logging.getLogger("quickdb.cache")


class Counter(Protocol):
    # Any cache/limiter backend must implement these async operations
    async def hit(self, key: str, window_seconds: int) -> int: ...
    async def get_json(self, key: str) -> Any | None: ...
    async def set_json(self, key: str, value: Any, ttl_seconds: int) -> None: ...
    async def ping(self) -> bool: ...
    async def close(self) -> None: ...


class MemoryCounter:
    """Fixed-window counters + bounded TTL cache for tests/dev/fallback."""

    def __init__(self) -> None:
        self._windows: dict[str, tuple[float, int]] = {}  # key -> (window_start_monotonic, hit_count)
        self._cache: dict[str, tuple[float, str]] = {}    # key -> (expires_monotonic, json_str)

    async def hit(self, key: str, window_seconds: int) -> int:
        now = time.monotonic()
        start, count = self._windows.get(key, (now, 0))
        if now - start >= window_seconds:                 # Reset counter when fixed window rolls over
            start, count = now, 0
        count += 1
        self._windows[key] = (start, count)
        if len(self._windows) > 50_000:                   # Evict stale buckets to cap RAM under attack
            cutoff = now - window_seconds
            self._windows = {k: v for k, v in self._windows.items() if v[0] >= cutoff}
        return count

    async def get_json(self, key: str) -> Any | None:
        entry = self._cache.get(key)
        if entry is None:
            return None
        exp, raw = entry
        if time.monotonic() >= exp:                       # Expired cache entry -> evict and treat as miss
            self._cache.pop(key, None)
            return None
        return json.loads(raw)

    async def set_json(self, key: str, value: Any, ttl_seconds: int) -> None:
        self._cache[key] = (time.monotonic() + ttl_seconds, json.dumps(value))

    async def ping(self) -> bool:
        return True                                       # In-memory store is always healthy

    async def close(self) -> None:
        return None


class RedisCounter:
    """Distributed Redis rate limiter (atomic INCR + EXPIRE) and read-through cache."""

    def __init__(self, url: str) -> None:
        import redis.asyncio as redis

        # Short 1s socket timeouts ensure a Redis blip never hangs FastAPI requests
        self._redis = redis.from_url(
            url,
            socket_timeout=1.0,
            socket_connect_timeout=1.0,
            max_connections=100,
        )
        self._fallback = MemoryCounter()                  # Degrade gracefully if Redis temporarily fails

    async def hit(self, key: str, window_seconds: int) -> int:
        try:
            pipe = self._redis.pipeline()                 # Send INCR + EXPIRE NX in a single RTT
            pipe.incr(key)
            pipe.expire(key, window_seconds, nx=True)     # Only set expiry on the first hit of the window
            count, _ = await pipe.execute()
            return int(count)
        except Exception as exc:
            log.warning("Redis unavailable (%s); falling back to local counter", type(exc).__name__)
            return await self._fallback.hit(key, window_seconds)

    async def get_json(self, key: str) -> Any | None:
        try:
            raw = await self._redis.get(key)
            return json.loads(raw) if raw else None
        except Exception:
            return await self._fallback.get_json(key)

    async def set_json(self, key: str, value: Any, ttl_seconds: int) -> None:
        try:
            await self._redis.setex(key, ttl_seconds, json.dumps(value))  # Atomic value + TTL
        except Exception:
            await self._fallback.set_json(key, value, ttl_seconds)

    async def ping(self) -> bool:
        try:
            return bool(await self._redis.ping())
        except Exception:
            return False                                  # Surfaced by /readyz health check

    async def close(self) -> None:
        await self._redis.aclose()                        # Release Redis socket pool cleanly on shutdown
```

### 2.4 `backend/app/core/security.py`

```python
"""Ed25519 KeyRing, JWT access tokens, web portal cookies, PKCE S256 verification, and signed leases."""

from __future__ import annotations

import hashlib                       # SHA-256 hashing for PKCE verifier and DB token storage
import hmac                          # Constant-time string comparisons (defeats timing attacks)
import json                          # Canonical JSON serialization for signed lease headers/bodies
import logging
import re                            # Regex validation for RFC 7636 PKCE verifier/challenge syntax
import secrets                       # Cryptographically strong CSPRNG token generator
import time
from dataclasses import dataclass
from typing import Any

import jwt                           # PyJWT with EdDSA (Ed25519) & RS256 support
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

from .config import Settings, b64url

log = logging.getLogger("quickdb.security")
ACCESS_AUDIENCE = "quickdb-client"   # Prevents web cookies from verifying as client Bearer JWTs

_VERIFIER = re.compile(r"^[A-Za-z0-9\-._~]{43,128}$")  # RFC 7636 legal code_verifier characters
_CHALLENGE = re.compile(r"^[A-Za-z0-9_-]{43}$")        # Base64url(SHA-256) is always exactly 43 chars


def random_token(nbytes: int = 32) -> str:
    # Generates 256-bit (by default) URL-safe random secret
    return b64url(secrets.token_bytes(nbytes))


def sha256_hex(value: str) -> str:
    # Server only persists SHA-256 digests of refresh tokens, states, auth codes & install IDs
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def is_valid_challenge(value: object) -> bool:
    return isinstance(value, str) and bool(_CHALLENGE.match(value))


def pkce_matches(verifier: object, challenge: str) -> bool:
    # Compute base64url(sha256(verifier)) and compare in constant time against stored challenge
    if not isinstance(verifier, str) or not _VERIFIER.match(verifier):
        return False
    computed = b64url(hashlib.sha256(verifier.encode("ascii")).digest())
    return hmac.compare_digest(computed, challenge)


@dataclass(frozen=True)
class SigningKey:
    kid: str                         # Key ID stamped in JWS/JWT protected header
    private_key: Ed25519PrivateKey   # Signing key kept strictly server-side

    @property
    def public_key(self) -> Ed25519PublicKey:
        return self.private_key.public_key()

    def public_jwk(self) -> dict[str, str]:
        # Export raw 32-byte Ed25519 public coordinate as RFC 8037 OKP JWK
        raw = self.public_key.public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
        return {"kty": "OKP", "crv": "Ed25519", "x": b64url(raw), "kid": self.kid, "use": "sig", "alg": "EdDSA"}


def _load_private_key(pem: str | None, kid: str, purpose: str, settings: Settings) -> SigningKey:
    if pem:
        # Support single-line `.env` strings using literal `\n` escapes
        key = serialization.load_pem_private_key(pem.replace("\\n", "\n").encode("ascii"), password=None)
        if not isinstance(key, Ed25519PrivateKey):
            raise ValueError(f"{purpose} signing key must be an Ed25519 private key")
        return SigningKey(kid, key)
    if settings.is_production:
        raise ValueError(f"{purpose} signing key is required in production")
    log.warning("No %s signing key configured — using EPHEMERAL key (dev only).", purpose)
    return SigningKey(kid, Ed25519PrivateKey.generate())


def public_key_from_pem(pem: str) -> Ed25519PublicKey:
    key = serialization.load_pem_public_key(pem.replace("\\n", "\n").encode("ascii"))
    if not isinstance(key, Ed25519PublicKey):
        raise ValueError("lease public key must be Ed25519")
    return key


class KeyRing:
    # Holds independent Ed25519 keys for auth JWTs vs offline/online entitlement leases
    def __init__(self, settings: Settings) -> None:
        self.auth = _load_private_key(settings.auth_signing_key, settings.auth_signing_key_id, "auth", settings)
        self.lease = _load_private_key(settings.lease_signing_key, settings.lease_signing_key_id, "lease", settings)
        self.next_lease_public: tuple[str, Ed25519PublicKey] | None = None
        if settings.lease_next_public_key and settings.lease_next_key_id:
            self.next_lease_public = (settings.lease_next_key_id, public_key_from_pem(settings.lease_next_public_key))

    def lease_public_jwks(self) -> list[dict[str, str]]:
        # Returned by /v1/access/policy so clients recognize active & staged next lease keys
        keys = [self.lease.public_jwk()]
        if self.next_lease_public:
            kid, pub = self.next_lease_public
            raw = pub.public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
            keys.append({"kty": "OKP", "crv": "Ed25519", "x": b64url(raw), "kid": kid, "use": "sig", "alg": "EdDSA"})
        return keys


def issue_access_token(
    keys: KeyRing,
    settings: Settings,
    *,
    user_public_id: str,
    session_public_id: str,
    device_public_id: str,
) -> str:
    # Short-lived (15m) access JWT; client refreshes silently via /v1/auth/refresh before expiry
    now = int(time.time())
    claims = {
        "iss": settings.public_base_url,           # Token issuer URL
        "aud": ACCESS_AUDIENCE,                    # Bound strictly to API clients
        "sub": user_public_id,                     # Public UUID of user
        "sid": session_public_id,                  # Session UUID checked in MySQL on each call
        "did": device_public_id,                   # Device UUID binding token to specific install
        "iat": now,
        "nbf": now,
        "exp": now + settings.access_token_ttl,
        "jti": random_token(12),                   # Unique token ID for tracing
    }
    return jwt.encode(claims, keys.auth.private_key, algorithm="EdDSA", headers={"kid": keys.auth.kid, "typ": "at+jwt"})


class TokenError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code


def verify_access_token(keys: KeyRing, settings: Settings, token: str) -> dict[str, Any]:
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as exc:
        raise TokenError("invalid_token", "Malformed access token") from exc
    if header.get("alg") != "EdDSA" or header.get("kid") != keys.auth.kid:
        raise TokenError("invalid_token", "Unknown signing key")
    try:
        return jwt.decode(
            token,
            keys.auth.public_key,
            algorithms=["EdDSA"],
            audience=ACCESS_AUDIENCE,
            issuer=settings.public_base_url,
            leeway=30,                             # Allow 30s clock skew without rejecting valid tokens
            options={"require": ["exp", "iat", "sub", "sid", "did", "aud", "iss"]},
        )
    except jwt.ExpiredSignatureError as exc:
        # Triggers silent client refresh (NOT logout!)
        raise TokenError("token_expired", "Access token expired") from exc
    except jwt.PyJWTError as exc:
        raise TokenError("invalid_token", "Invalid access token") from exc


def _json_b64(obj: dict[str, Any]) -> str:
    return b64url(json.dumps(obj, separators=(",", ":"), ensure_ascii=True).encode("ascii"))


def sign_lease(keys: KeyRing, payload: dict[str, Any]) -> str:
    """JWS-compact lease signed with lease private key and verified offline in src/core/licensing/lease.ts."""
    header = _json_b64({"alg": "EdDSA", "typ": "qdb-lease", "kid": keys.lease.kid})
    body = _json_b64(payload)
    signature = keys.lease.private_key.sign(f"{header}.{body}".encode("ascii"))
    return f"{header}.{body}.{b64url(signature)}"


WEB_AUDIENCE = "quickdb-web"         # Distinct audience so web cookies cannot invoke /v1/* Bearer APIs
WEB_PKCE_AUDIENCE = "quickdb-web-pkce"  # Distinct audience for short-lived browser OAuth PKCE cookies


def issue_web_token(
    keys: KeyRing,
    settings: Settings,
    *,
    user_public_id: str,
    session_public_id: str,
    device_public_id: str,
    csrf_token: str,
    ttl_seconds: int = 86_400 * 7,
) -> str:
    """Signed HttpOnly cookie token for SSR web portal routes (distinct aud from IDE Bearer JWTs)."""
    now = int(time.time())
    claims = {
        "iss": settings.public_base_url,
        "aud": WEB_AUDIENCE,
        "sub": user_public_id,
        "sid": session_public_id,
        "did": device_public_id,
        "csrf": csrf_token,                        # Bound CSRF secret for SSR POST verification
        "iat": now,
        "exp": now + ttl_seconds,
    }
    return jwt.encode(claims, keys.auth.private_key, algorithm="EdDSA", headers={"kid": keys.auth.kid, "typ": "web+jwt"})


def verify_web_token(keys: KeyRing, settings: Settings, token: str) -> dict[str, Any]:
    try:
        header = jwt.get_unverified_header(token)
        if header.get("alg") != "EdDSA" or header.get("kid") != keys.auth.kid:
            raise TokenError("invalid_token", "Unknown signing key")
        return jwt.decode(
            token,
            keys.auth.public_key,
            algorithms=["EdDSA"],
            audience=WEB_AUDIENCE,
            issuer=settings.public_base_url,
            leeway=30,
            options={"require": ["exp", "iat", "sub", "sid", "did", "csrf", "aud", "iss"]},
        )
    except jwt.PyJWTError as exc:
        raise TokenError("invalid_token", "Invalid web session") from exc


def issue_web_pkce_token(
    keys: KeyRing,
    settings: Settings,
    *,
    verifier: str,
    state: str,
    install_id: str,
    next_path: str = "/account",
    ttl_seconds: int = 600,
) -> str:
    # Stores server-portal PKCE verifier in an HttpOnly signed cookie across OAuth redirect round-trip
    now = int(time.time())
    claims = {
        "iss": settings.public_base_url,
        "aud": WEB_PKCE_AUDIENCE,
        "verifier": verifier,
        "state": state,
        "install_id": install_id,
        "next": next_path,
        "iat": now,
        "exp": now + ttl_seconds,
    }
    return jwt.encode(claims, keys.auth.private_key, algorithm="EdDSA", headers={"kid": keys.auth.kid, "typ": "pkce+jwt"})


def verify_web_pkce_token(keys: KeyRing, settings: Settings, token: str) -> dict[str, Any]:
    try:
        header = jwt.get_unverified_header(token)
        if header.get("alg") != "EdDSA" or header.get("kid") != keys.auth.kid:
            raise TokenError("invalid_token", "Unknown signing key")
        return jwt.decode(
            token,
            keys.auth.public_key,
            algorithms=["EdDSA"],
            audience=WEB_PKCE_AUDIENCE,
            issuer=settings.public_base_url,
            leeway=15,
            options={"require": ["exp", "iat", "verifier", "state", "install_id", "next", "aud", "iss"]},
        )
    except jwt.PyJWTError as exc:
        raise TokenError("invalid_token", "Expired browser OAuth state") from exc
```

### 2.5 `backend/app/core/errors.py`, `middleware.py`, `redirects.py`, `audit.py`, `providers.py`

<details>
<summary>Expand full code for errors.py, middleware.py, redirects.py, audit.py, providers.py</summary>

```python
# ─── app/core/errors.py ─────────────────────────────────────────────────────
from __future__ import annotations

import logging
from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException


class ApiError(Exception):
    # Domain & transport exception converted cleanly into structured JSON `{code, message, request_id}`
    def __init__(self, status: int, code: str, message: str, headers: dict[str, str] | None = None) -> None:
        super().__init__(message)
        self.status = status                     # HTTP status code (e.g., 401, 403, 409, 429)
        self.code = code                         # Machine-readable error code matched by client SDK
        self.message = message                   # Human-readable UI message
        self.headers = headers or {}             # Optional extra headers (Retry-After, WWW-Authenticate)


def _body(request: Request, code: str, message: str) -> dict[str, str]:
    # Attach X-Request-Id so support logs correlate without exposing stack traces
    return {"code": code, "message": message, "request_id": getattr(request.state, "request_id", "")}


async def api_error_handler(request: Request, exc: ApiError) -> JSONResponse:
    return JSONResponse(_body(request, exc.code, exc.message), status_code=exc.status, headers=exc.headers)


async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    # Return ONLY invalid field paths — never echo submitted tokens/codes/passwords
    fields = sorted({".".join(str(p) for p in err.get("loc", ()) if p != "body") for err in exc.errors()})
    return JSONResponse(
        _body(request, "invalid_request", "Invalid or missing fields: " + ", ".join(f for f in fields if f)),
        status_code=422,
    )


async def http_error_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    code = {404: "not_found", 405: "method_not_allowed"}.get(exc.status_code, "http_error")
    return JSONResponse(_body(request, code, str(exc.detail)), status_code=exc.status_code)


async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
    # Log full exception server-side; return safe generic 500 JSON to caller
    logging.getLogger("quickdb").exception("Unhandled error (request %s)", getattr(request.state, "request_id", ""))
    return JSONResponse(_body(request, "server_error", "Something went wrong."), status_code=500)
```

```python
# ─── app/core/middleware.py ─────────────────────────────────────────────────
from __future__ import annotations

import ipaddress                                 # Validates forwarded IP strings before trusting them
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from starlette.types import ASGIApp

from .config import Settings, get_settings
from .security import random_token


def client_ip(request: Request, trusted_proxies: frozenset[str]) -> str:
    # Only trust X-Forwarded-For when direct TCP peer is an approved reverse proxy (e.g. Nginx)
    peer = request.client.host if request.client else ""
    if peer in trusted_proxies:
        forwarded = request.headers.get("x-forwarded-for", "")
        hops = [h.strip() for h in forwarded.split(",") if h.strip()]
        if hops:
            candidate = hops[-1]                 # Rightmost proxy-appended IP cannot be spoofed by client
            try:
                ipaddress.ip_address(candidate)
                return candidate
            except ValueError:
                pass
    return peer


class SecurityMiddleware(BaseHTTPMiddleware):
    _fallback_settings: Settings | None

    def __init__(self, app: ASGIApp, settings: Settings | None = None) -> None:
        super().__init__(app)
        self._fallback_settings = settings

    def _settings(self, request: Request) -> Settings:
        ctx_obj = getattr(request.app.state, "ctx", None)
        if ctx_obj is not None:
            return ctx_obj.settings
        return self._fallback_settings or get_settings()

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        settings = self._settings(request)
        request.state.request_id = random_token(9)                                 # Per-request trace ID
        request.state.client_ip = client_ip(request, settings.trusted_proxy_set)   # Real client IP for rate limits

        # Reject oversized JSON/form bodies before FastAPI buffers them into RAM
        length = request.headers.get("content-length")
        if length is not None:
            try:
                too_big = int(length) > settings.max_body_bytes
            except ValueError:
                too_big = True
            if too_big:
                return JSONResponse(
                    {"code": "payload_too_large", "message": "Request body too large.", "request_id": request.state.request_id},
                    status_code=413,
                )

        response = await call_next(request)
        headers = response.headers
        headers["X-Request-Id"] = request.state.request_id
        headers["X-Content-Type-Options"] = "nosniff"      # Prevent MIME-type sniffing
        headers["X-Frame-Options"] = "DENY"                # Block clickjacking iframes everywhere
        headers["Referrer-Policy"] = "no-referrer"         # Never leak OAuth query strings via Referer header
        content_type = headers.get("content-type", "")
        if "text/html" in content_type:
            # SSR HTML default CSP (callback route overrides with per-request script-src 'nonce-...')
            headers.setdefault(
                "Content-Security-Policy",
                "default-src 'none'; style-src 'self'; img-src 'self' https: data:; "
                "form-action 'self' https://github.com https://accounts.google.com https://checkout.stripe.com https://billing.stripe.com; "
                "base-uri 'none'; frame-ancestors 'none'",
            )
            headers.setdefault("Cache-Control", "no-store")
        else:
            headers.setdefault("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
        if request.url.path.startswith("/v1/"):
            # API responses carry tokens/leases and must never be cached by proxies
            headers["Cache-Control"] = "no-store"
            headers["Pragma"] = "no-cache"
        if settings.is_production:
            headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"  # 2-year HTTPS HSTS
        return response
```

```python
# ─── app/core/redirects.py ──────────────────────────────────────────────────
from __future__ import annotations

from urllib.parse import urlencode, urlsplit
from .config import Settings

MAX_REDIRECT_LENGTH = 500


def redirect_problem(uri: object, settings: Settings) -> str | None:
    """Reject open redirects: allow ONLY internal web callback, loopback IP, quickdb://, or editor scheme."""
    if not isinstance(uri, str) or not uri or len(uri) > MAX_REDIRECT_LENGTH:
        return "redirect_uri is missing or too long"
    if any(ch in uri for ch in "\r\n\t\\ ") or "%" in uri:  # Block CRLF header injection & encoded bypasses
        return "redirect_uri contains characters that are not allowed"
    if uri == f"{settings.public_base_url}/oauth/callback/web":
        return None                                        # Approved SSR web portal callback
    try:
        parts = urlsplit(uri)
        port = parts.port
    except ValueError:
        return "redirect_uri is not a valid URL"
    if parts.query or parts.fragment or parts.username or parts.password:
        return "redirect_uri may not carry a query, fragment or credentials"
    scheme = parts.scheme.lower()

    if scheme == "http":
        # Loopback HTTP callback only (127.0.0.1 + unprivileged ephemeral port)
        if parts.hostname != "127.0.0.1" or port is None or not (1024 <= port <= 65535):
            return "http redirects must be http://127.0.0.1:<port>/callback"
        if parts.path != "/callback":
            return "loopback redirect path must be /callback"
        return None

    if scheme == "quickdb":
        # Electron Desktop custom protocol deep link
        if parts.netloc != "auth" or parts.path not in ("/callback", ""):
            return "desktop redirect must be quickdb://auth/callback"
        return None

    if scheme in settings.redirect_scheme_set:
        # VS Code / Cursor / Windsurf extension URI handler
        if parts.netloc.lower() != settings.extension_id.lower() or port is not None:
            return "editor redirect must target the QuickDB extension"
        if parts.path != "/auth":
            return "editor redirect path must be /auth"
        return None

    return "redirect_uri scheme is not allowed"


def with_query(uri: str, params: dict[str, str]) -> str:
    return f"{uri}?{urlencode(params)}"
```

```python
# ─── app/core/audit.py ──────────────────────────────────────────────────────
from __future__ import annotations

import json
from typing import Any
from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit import AuditLog

# Strip sensitive fields before writing audit JSON to MySQL
_FORBIDDEN_KEYS = ("token", "code", "secret", "password", "verifier", "state", "nonce", "authorization")


def _clean(detail: dict[str, Any] | None) -> str | None:
    if not detail:
        return None
    safe = {k: v for k, v in detail.items() if not any(f in k.lower() for f in _FORBIDDEN_KEYS)}
    return json.dumps(safe, default=str)[:4000] if safe else None


def record(
    db: AsyncSession,
    event: str,
    *,
    request: Request | None = None,
    user_id: int | None = None,
    detail: dict[str, Any] | None = None,
) -> None:
    # Stage AuditLog row in current SQLAlchemy session (committed along with business transaction)
    ip = getattr(request.state, "client_ip", None) if request else None
    ua = request.headers.get("user-agent", "")[:255] if request else None
    db.add(AuditLog(user_id=user_id, event=event, ip=ip, user_agent=ua or None, detail=_clean(detail)))
```

```python
# ─── app/core/providers.py ──────────────────────────────────────────────────
from __future__ import annotations

import hmac
import logging
import time
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlencode

import httpx
import jwt

from .config import Settings

log = logging.getLogger("quickdb.providers")
PROVIDERS = ("github", "google")                           # Supported OAuth identity providers

GITHUB_AUTHORIZE = "https://github.com/login/oauth/authorize"
GITHUB_TOKEN = "https://github.com/login/oauth/access_token"
GITHUB_USER = "https://api.github.com/user"
GITHUB_EMAILS = "https://api.github.com/user/emails"

GOOGLE_AUTHORIZE = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN = "https://oauth2.googleapis.com/token"
GOOGLE_JWKS = "https://www.googleapis.com/oauth2/v3/certs"
GOOGLE_ISSUERS = ("https://accounts.google.com", "accounts.google.com")

HTTP_TIMEOUT = httpx.Timeout(10.0, connect=5.0)            # Bound outbound provider API waits


@dataclass(frozen=True)
class ProviderIdentity:
    provider: str                                          # "github" | "google"
    subject: str                                           # Immutable upstream user ID (NOT mutable email)
    email: str | None                                      # Verified email only (or None)
    name: str | None
    avatar_url: str | None


class ProviderError(Exception):
    """The provider refused, or answered with something untrusted."""


def authorize_url(settings: Settings, provider: str, provider_state: str, nonce: str) -> str:
    # Build upstream OAuth consent URL with server-generated state (+ OIDC nonce for Google)
    if provider == "github":
        return f"{GITHUB_AUTHORIZE}?" + urlencode(
            {
                "client_id": settings.github_client_id or "",
                "redirect_uri": settings.callback_url("github"),
                "scope": "read:user user:email",
                "state": provider_state,
                "allow_signup": "true",
            }
        )
    if provider == "google":
        return f"{GOOGLE_AUTHORIZE}?" + urlencode(
            {
                "client_id": settings.google_client_id or "",
                "redirect_uri": settings.callback_url("google"),
                "response_type": "code",
                "scope": "openid email profile",
                "state": provider_state,
                "nonce": nonce,                              # Prevents Google ID token replay
                "prompt": "select_account",                # Always let user pick Google account
            }
        )
    raise ValueError(f"unknown provider {provider}")


def _clip(value: Any, limit: int) -> str | None:
    return value[:limit] if isinstance(value, str) and value else None


async def github_identity(http: httpx.AsyncClient, settings: Settings, code: str) -> ProviderIdentity:
    try:
        # 1) Exchange server-side authorization code for GitHub OAuth access token
        res = await http.post(
            GITHUB_TOKEN,
            data={
                "client_id": settings.github_client_id,
                "client_secret": settings.github_client_secret,
                "code": code,
                "redirect_uri": settings.callback_url("github"),
            },
            headers={"Accept": "application/json"},
            timeout=HTTP_TIMEOUT,
        )
        token = res.json().get("access_token") if res.status_code == 200 else None
        if not isinstance(token, str) or not token:
            raise ProviderError("GitHub did not issue a token")
        headers = {
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        }
        # 2) Fetch immutable GitHub numeric user ID + profile
        user_res = await http.get(GITHUB_USER, headers=headers, timeout=HTTP_TIMEOUT)
        if user_res.status_code != 200:
            raise ProviderError("GitHub user lookup failed")
        user = user_res.json()
        uid = user.get("id")
        if not isinstance(uid, int) or isinstance(uid, bool) or uid <= 0:
            raise ProviderError("GitHub returned no user id")
        # 3) Fetch primary verified email ONLY (never trust unverified email entries)
        email = None
        emails_res = await http.get(GITHUB_EMAILS, headers=headers, timeout=HTTP_TIMEOUT)
        if emails_res.status_code == 200 and isinstance(emails_res.json(), list):
            for item in emails_res.json():
                if isinstance(item, dict) and item.get("primary") and item.get("verified"):
                    email = _clip(item.get("email"), 320)
                    break
    except (httpx.HTTPError, ValueError) as exc:
        raise ProviderError(f"GitHub request failed ({type(exc).__name__})") from exc
    return ProviderIdentity(
        provider="github",
        subject=str(uid),
        email=email,
        name=_clip(user.get("name") or user.get("login"), 200),
        avatar_url=_clip(user.get("avatar_url"), 500),
    )


class GoogleKeys:
    # In-process JWKS cache with 1h refresh & 60s stampede cooldown
    def __init__(self) -> None:
        self._keys: dict[str, Any] = {}
        self._fetched = 0.0

    async def key(self, http: httpx.AsyncClient, kid: str) -> Any:
        now = time.monotonic()
        if kid not in self._keys or now - self._fetched > 3600:
            if now - self._fetched > 60 or not self._keys:
                await self._refresh(http)
        found = self._keys.get(kid)
        if found is None:
            raise ProviderError("Google id_token signed with an unknown key")
        return found

    async def _refresh(self, http: httpx.AsyncClient) -> None:
        res = await http.get(GOOGLE_JWKS, timeout=HTTP_TIMEOUT)
        if res.status_code != 200:
            raise ProviderError("Could not load Google's signing keys")
        keys: dict[str, Any] = {}
        for jwk in res.json().get("keys", []):
            if isinstance(jwk, dict) and jwk.get("kty") == "RSA" and isinstance(jwk.get("kid"), str):
                keys[jwk["kid"]] = jwt.PyJWK(jwk, algorithm="RS256").key
        self._keys = keys
        self._fetched = time.monotonic()


async def google_identity(
    http: httpx.AsyncClient,
    settings: Settings,
    keys: GoogleKeys,
    code: str,
    expected_nonce: str,
) -> ProviderIdentity:
    try:
        # 1) Exchange authorization code for Google OIDC id_token
        res = await http.post(
            GOOGLE_TOKEN,
            data={
                "code": code,
                "client_id": settings.google_client_id,
                "client_secret": settings.google_client_secret,
                "redirect_uri": settings.callback_url("google"),
                "grant_type": "authorization_code",
            },
            headers={"Accept": "application/json"},
            timeout=HTTP_TIMEOUT,
        )
        id_token = res.json().get("id_token") if res.status_code == 200 else None
        if not isinstance(id_token, str) or not id_token:
            raise ProviderError("Google did not issue an id_token")
        header = jwt.get_unverified_header(id_token)
        if header.get("alg") != "RS256" or not isinstance(header.get("kid"), str):
            raise ProviderError("Unexpected id_token signature algorithm")
        # 2) Cryptographically verify RSA-256 signature against Google's live JWKS
        key = await keys.key(http, header["kid"])
        claims = jwt.decode(
            id_token,
            key,
            algorithms=["RS256"],
            audience=settings.google_client_id,
            issuer=list(GOOGLE_ISSUERS),
            leeway=60,
            options={"require": ["exp", "iat", "sub", "aud", "iss"]},
        )
    except (httpx.HTTPError, ValueError, jwt.PyJWTError) as exc:
        raise ProviderError(f"Google sign-in could not be verified ({type(exc).__name__})") from exc

    # 3) Verify OIDC nonce matches transaction and accept only verified emails
    nonce = claims.get("nonce")
    if not isinstance(nonce, str) or not hmac.compare_digest(nonce, expected_nonce):
        raise ProviderError("Google id_token nonce does not match this sign-in")
    sub = claims.get("sub")
    if not isinstance(sub, str) or not sub or len(sub) > 128:
        raise ProviderError("Google id_token has no subject")
    email = _clip(claims.get("email"), 320) if claims.get("email_verified") is True else None
    return ProviderIdentity(
        provider="google",
        subject=sub,
        email=email,
        name=_clip(claims.get("name"), 200),
        avatar_url=_clip(claims.get("picture"), 500),
    )
```

</details>

---

## Step 3 — Async Database Models & Alembic (`app/models/`, `alembic/`)

### 3.1 Async SQLAlchemy Models (`app/models/`)

All timestamps are naive UTC from `utcnow()`, stored in `DATETIME(6)` on MySQL (`UtcDateTime`) to preserve microsecond precision for refresh-token race detection. Internal `BIGINT` PKs never leave the server; public endpoints expose UUID `public_id`.

<details>
<summary>Expand SQLAlchemy models (base, user, oauth, session, entitlement, audit)</summary>

```python
# ─── app/models/base.py ─────────────────────────────────────────────────────
from __future__ import annotations

import uuid
from sqlalchemy import BigInteger, DateTime, Integer
from sqlalchemy.dialects import mysql
from sqlalchemy.orm import DeclarativeBase

# MySQL uses BIGINT autoincrement; SQLite test DB uses INTEGER so PRIMARY KEY AUTOINCREMENT works identically
BigIntPK = BigInteger().with_variant(Integer(), "sqlite")
# MySQL DATETIME(6) keeps microsecond precision needed for refresh_race_grace timing checks
UtcDateTime = DateTime().with_variant(mysql.DATETIME(fsp=6), "mysql")


def new_public_id() -> str:
    # External UUID exposed in tokens/APIs so internal sequential BIGINT PKs never leak
    return str(uuid.uuid4())


class Base(DeclarativeBase):
    # Shared ORM declarative registry discovered by Alembic env.py
    pass
```

```python
# ─── app/models/user.py ─────────────────────────────────────────────────────
from __future__ import annotations

from datetime import datetime
from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import utcnow
from .base import Base, BigIntPK, UtcDateTime, new_public_id


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)  # Internal auto-increment PK
    public_id: Mapped[str] = mapped_column(String(36), unique=True, default=new_public_id)  # Public UUID in JWT `sub`
    display_name: Mapped[str | None] = mapped_column(String(200))
    email: Mapped[str | None] = mapped_column(String(320), index=True)
    avatar_url: Mapped[str | None] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(String(16), default="active")   # active | suspended | deleted
    role: Mapped[str] = mapped_column(String(16), default="user")       # user | admin
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow, onupdate=utcnow)

    # One user may link both GitHub and Google identities safely
    identities: Mapped[list["UserIdentity"]] = relationship(back_populates="user", cascade="all, delete-orphan")


class UserIdentity(Base):
    __tablename__ = "user_identities"
    # Prevent one GitHub/Google account from being attached to multiple QuickDB users
    __table_args__ = (UniqueConstraint("provider", "provider_subject", name="uq_identity_provider_subject"),)

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    provider: Mapped[str] = mapped_column(String(16))                   # "github" | "google"
    provider_subject: Mapped[str] = mapped_column(String(128))          # Immutable upstream ID (GitHub user.id / Google sub)
    email: Mapped[str | None] = mapped_column(String(320))
    linked_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)

    user: Mapped[User] = relationship(back_populates="identities")
```

```python
# ─── app/models/oauth.py ────────────────────────────────────────────────────
from __future__ import annotations

from datetime import datetime
from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import utcnow
from .base import Base, BigIntPK, UtcDateTime


class OAuthTransaction(Base):
    """Short-lived server state tying browser OAuth redirect back to original client PKCE challenge."""

    __tablename__ = "oauth_transactions"

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    provider_state_hash: Mapped[str] = mapped_column(String(64), unique=True)  # SHA-256 of state sent to Google/GitHub
    client_state: Mapped[str] = mapped_column(String(256))                     # Opaque CSRF state echoed back to VS Code/Desktop
    provider: Mapped[str] = mapped_column(String(16))                          # "github" | "google"
    code_challenge: Mapped[str] = mapped_column(String(128))                   # PKCE S256 challenge verified on /v1/auth/token
    nonce: Mapped[str] = mapped_column(String(64))                             # OIDC nonce verified inside Google id_token
    redirect_uri: Mapped[str] = mapped_column(String(500))                     # Exact validated callback URI
    device_install_hash: Mapped[str] = mapped_column(String(64))               # Binds transaction to starting device install_id
    client_kind: Mapped[str] = mapped_column(String(32))                       # vscode | cursor | quickdb | web
    client_version: Mapped[str] = mapped_column(String(32))
    link_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))  # Non-null when linking 2nd provider
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(UtcDateTime, index=True)
    used_at: Mapped[datetime | None] = mapped_column(UtcDateTime)              # Single-use guard claimed atomically


class AuthCode(Base):
    """Single-use 60s code handed back to VS Code/Desktop via deep link and swapped for tokens."""

    __tablename__ = "auth_codes"

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    code_hash: Mapped[str] = mapped_column(String(64), unique=True)            # SHA-256 of one-time code
    transaction_id: Mapped[int] = mapped_column(ForeignKey("oauth_transactions.id", ondelete="CASCADE"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(UtcDateTime, index=True)
    used_at: Mapped[datetime | None] = mapped_column(UtcDateTime)              # Atomically stamped when exchanged
    session_id: Mapped[int | None] = mapped_column(ForeignKey("user_sessions.id", ondelete="SET NULL"))  # Revoked if code is replayed
```

```python
# ─── app/models/session.py ──────────────────────────────────────────────────
from __future__ import annotations

from datetime import datetime
from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import utcnow
from .base import Base, BigIntPK, UtcDateTime, new_public_id


class Device(Base):
    """Distinct client installation; used for active-device limits and reinstall resets."""

    __tablename__ = "devices"
    __table_args__ = (UniqueConstraint("user_id", "install_hash", name="uq_device_user_install"),)

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    public_id: Mapped[str] = mapped_column(String(36), unique=True, default=new_public_id)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    install_hash: Mapped[str] = mapped_column(String(64))                      # SHA-256(install_id); cleared on extension reinstall
    name: Mapped[str | None] = mapped_column(String(120))                      # Hostname / browser label shown in SSR /account
    os: Mapped[str | None] = mapped_column(String(40))
    editor: Mapped[str | None] = mapped_column(String(40))
    client_version: Mapped[str | None] = mapped_column(String(32))
    first_seen: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)
    last_seen: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)


class UserSession(Base):
    """Long-lived login session checked on every Bearer / web-cookie request and refresh."""

    __tablename__ = "user_sessions"

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    public_id: Mapped[str] = mapped_column(String(36), unique=True, default=new_public_id)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    device_id: Mapped[int] = mapped_column(ForeignKey("devices.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)
    last_used_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(UtcDateTime, index=True)      # 30d sliding expiry extended on refresh
    absolute_expires_at: Mapped[datetime] = mapped_column(UtcDateTime)         # 365d hard ceiling
    revoked_at: Mapped[datetime | None] = mapped_column(UtcDateTime)           # Non-null -> immediate sign-out on next check
    revoke_reason: Mapped[str | None] = mapped_column(String(40))              # logout | reinstall | refresh_reuse | revoked_by_user

    device: Mapped[Device] = relationship()


class RefreshToken(Base):
    """Rotating opaque refresh tokens with atomic `rotated_at` reuse detection."""

    __tablename__ = "refresh_tokens"

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("user_sessions.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)           # Only SHA-256 digest stored server-side
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)
    rotated_at: Mapped[datetime | None] = mapped_column(UtcDateTime)           # Set atomically on first successful /v1/auth/refresh
```

```python
# ─── app/models/entitlement.py ──────────────────────────────────────────────
from __future__ import annotations

from datetime import datetime
from sqlalchemy import Boolean, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import utcnow
from .base import Base, BigIntPK, UtcDateTime, new_public_id


class Plan(Base):
    __tablename__ = "plans"

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(16), unique=True)                 # "free" | "pro" | "team"
    name: Mapped[str] = mapped_column(String(60))
    status: Mapped[str] = mapped_column(String(16), default="active")          # active | archived
    sort: Mapped[int] = mapped_column(Integer, default=0)                      # Higher sort wins if user has multiple grants


class Feature(Base):
    __tablename__ = "features"

    code: Mapped[str] = mapped_column(String(48), primary_key=True)            # Feature key synced from catalog.json
    name: Mapped[str] = mapped_column(String(120))
    category: Mapped[str] = mapped_column(String(40))
    tier: Mapped[str] = mapped_column(String(8))                               # "free" | "pro"


class PlanFeature(Base):
    __tablename__ = "plan_features"
    __table_args__ = (UniqueConstraint("plan_id", "feature_code", name="uq_plan_feature"),)

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    plan_id: Mapped[int] = mapped_column(ForeignKey("plans.id", ondelete="CASCADE"))
    feature_code: Mapped[str] = mapped_column(ForeignKey("features.code", ondelete="CASCADE"))
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)


class PlanLimit(Base):
    __tablename__ = "plan_limits"
    __table_args__ = (UniqueConstraint("plan_id", "limit_code", name="uq_plan_limit"),)

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    plan_id: Mapped[int] = mapped_column(ForeignKey("plans.id", ondelete="CASCADE"))
    limit_code: Mapped[str] = mapped_column(String(48))                        # e.g. "active_devices" (2 free / 5 pro)
    value: Mapped[int] = mapped_column(Integer)


class BillingPackage(Base):
    """Purchasable billing package (e.g. Pro Monthly $12/mo, Pro Yearly $99/yr) managed by admins."""

    __tablename__ = "billing_packages"

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(32), unique=True)                 # pro-monthly | pro-yearly | team-yearly
    plan_id: Mapped[int] = mapped_column(ForeignKey("plans.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(80))                              # Display title shown on /plans & /billing
    interval: Mapped[str] = mapped_column(String(16))                          # "month" | "year"
    interval_count: Mapped[int] = mapped_column(Integer, default=1)
    price_cents: Mapped[int] = mapped_column(Integer)                          # Stored in integer minor units (1200 = $12.00)
    currency: Mapped[str] = mapped_column(String(8), default="USD")
    provider_price_id: Mapped[str | None] = mapped_column(String(128))         # Optional Stripe Price ID (`price_...`)
    badge: Mapped[str | None] = mapped_column(String(40))                      # e.g. "Save 31%" or "Most Popular"
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)             # Admin can toggle package visibility cleanly
    sort: Mapped[int] = mapped_column(Integer, default=0)


class Trial(Base):
    """One 90-day Pro trial per account AND per device (opt-in only, NOT automatic)."""

    __tablename__ = "trials"

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)            # 1 trial per account
    device_install_hash: Mapped[str | None] = mapped_column(String(64), unique=True)                        # 1 trial per machine install
    plan_code: Mapped[str] = mapped_column(String(16))                         # "pro"
    started_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)
    ends_at: Mapped[datetime] = mapped_column(UtcDateTime)                     # Auto-expires back to Free once utcnow() >= ends_at


class Subscription(Base):
    __tablename__ = "subscriptions"

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    plan_id: Mapped[int] = mapped_column(ForeignKey("plans.id"))
    package_id: Mapped[int | None] = mapped_column(ForeignKey("billing_packages.id", ondelete="SET NULL"))  # Current billing package
    status: Mapped[str] = mapped_column(String(24))                            # active | trialing | past_due | canceled
    provider: Mapped[str | None] = mapped_column(String(24))                   # stripe | manual
    provider_customer_id: Mapped[str | None] = mapped_column(String(128), index=True)   # Needed for Stripe Customer Portal
    provider_subscription_id: Mapped[str | None] = mapped_column(String(128), unique=True)
    current_period_end: Mapped[datetime | None] = mapped_column(UtcDateTime)   # Next renewal date (or end if canceled)
    grace_until: Mapped[datetime | None] = mapped_column(UtcDateTime)
    cancel_at_period_end: Mapped[bool] = mapped_column(Boolean, default=False) # True -> canceled auto-renew, Pro stays until period end
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow, onupdate=utcnow)


class PaymentTransaction(Base):
    """Immutable billing & invoice ledger (initial purchase, auto-renewal, switch, manual admin grant)."""

    __tablename__ = "payment_transactions"

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    public_id: Mapped[str] = mapped_column(String(36), unique=True, default=new_public_id)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    subscription_id: Mapped[int | None] = mapped_column(ForeignKey("subscriptions.id", ondelete="SET NULL"))
    package_id: Mapped[int | None] = mapped_column(ForeignKey("billing_packages.id", ondelete="SET NULL"))
    kind: Mapped[str] = mapped_column(String(24))                              # initial | renewal | upgrade | manual_grant
    provider: Mapped[str] = mapped_column(String(24))                          # stripe | manual
    provider_payment_id: Mapped[str | None] = mapped_column(String(128), unique=True)  # Webhook idempotency key
    amount_cents: Mapped[int] = mapped_column(Integer)
    currency: Mapped[str] = mapped_column(String(8), default="USD")
    status: Mapped[str] = mapped_column(String(24), index=True)                # pending | paid | failed | refunded
    description: Mapped[str | None] = mapped_column(String(200))
    receipt_url: Mapped[str | None] = mapped_column(String(500))
    paid_at: Mapped[datetime | None] = mapped_column(UtcDateTime)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow, index=True)
```

```python
# ─── app/models/audit.py & app/models/__init__.py ───────────────────────────
from __future__ import annotations

from datetime import datetime
from sqlalchemy import ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import utcnow
from .base import Base, BigIntPK, UtcDateTime


class AuditLog(Base):
    __tablename__ = "audit_logs"
    __table_args__ = (Index("ix_audit_user_created", "user_id", "created_at"),)

    id: Mapped[int] = mapped_column(BigIntPK, primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))  # Keep log even if user deleted
    event: Mapped[str] = mapped_column(String(48), index=True)                 # sign_in | logout | reinstall | trial_activated | ...
    ip: Mapped[str | None] = mapped_column(String(45))                         # IPv4 or IPv6 address
    user_agent: Mapped[str | None] = mapped_column(String(255))
    detail: Mapped[str | None] = mapped_column(Text)                           # Redacted JSON metadata
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow, index=True)
```

</details>

### 3.2 Alembic Configuration & Migration (`alembic.ini`, `alembic/env.py`, `alembic/versions/20261125_0001_initial_schema.py`)

<details>
<summary>Expand alembic.ini, alembic/env.py, and initial migration</summary>

```ini
# ─── backend/alembic.ini ────────────────────────────────────────────────────
[alembic]
# Directory containing env.py & versions/
script_location = alembic
# Allows `from app...` when running alembic CLI
prepend_sys_path = .
# Date-sorted migration filenames
file_template = %%(year)d%%(month).2d%%(day).2d_%%(rev)s_%%(slug)s

[loggers]
keys = root,sqlalchemy,alembic

[handlers]
keys = console

[formatters]
keys = generic

[logger_root]
level = WARN
handlers = console

[logger_sqlalchemy]
# Set to INFO only when debugging SQL DDL
level = WARN
handlers =
qualname = sqlalchemy.engine

[logger_alembic]
level = INFO
handlers =
qualname = alembic

[handler_console]
class = StreamHandler
args = (sys.stderr,)
level = NOTSET
formatter = generic

[formatter_generic]
format = %(levelname)-5.5s [%(name)s] %(message)s
```

```python
# ─── backend/alembic/env.py ─────────────────────────────────────────────────
from __future__ import annotations

import asyncio
from logging.config import fileConfig

from alembic import context
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import create_async_engine

from app.core.config import get_settings
from app.models import Base                          # Registers all SQLAlchemy tables on Base.metadata

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    # Emits SQL script without connecting to a live DB (`alembic upgrade head --sql`)
    context.configure(url=get_settings().database_url, target_metadata=target_metadata, literal_binds=True, compare_type=True)
    with context.begin_transaction():
        context.run_migrations()


def _run(connection: Connection) -> None:
    # Synchronous migration runner called inside AsyncConnection.run_sync()
    context.configure(connection=connection, target_metadata=target_metadata, compare_type=True)
    with context.begin_transaction():
        context.run_migrations()


async def run_migrations_online() -> None:
    # Connects via asyncmy/aiosqlite and applies schema diffs atomically
    engine = create_async_engine(get_settings().database_url)
    async with engine.connect() as connection:
        await connection.run_sync(_run)
    await engine.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    asyncio.run(run_migrations_online())
```

```bash
# Auto-generate initial schema migration against MySQL once models are saved:
alembic revision --autogenerate -m "initial schema"
# Apply all pending migrations to the configured DATABASE_URL:
alembic upgrade head
```

</details>

---

## Step 4 — Repositories & Domain Services (`app/domain/`)

### 4.1 Opt-in 90-Day Pro Trial Rule (`EntitlementService`)

Notice how **auto-trial is disabled** during sign-up (`AuthService.exchange_code` does **not** call `activate_trial`), and `EntitlementService.activate_trial(...)` enforces:

1. User is not already on an active paid `pro`/`team` subscription.
2. User account (`user_id`) has **never** used a trial before (`Trial` row does not exist for `user_id`).
3. Current device (`device.install_hash`) has **never** used a trial for any account (`Trial` row does not exist for `device_install_hash`).
4. Atomic nested transaction insert catches race-condition `IntegrityError` -> returns `409 trial_already_used`.

```python
# ─── app/domain/entitlements/repository.py ──────────────────────────────────
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entitlement import BillingPackage, Feature, Plan, PlanFeature, PlanLimit, Subscription, Trial


class EntitlementRepository:
    """Pure persistence layer for plans, features, subscriptions, and 90-day opt-in trials."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db                                      # AsyncSession injected via FastAPI DbSession Depends

    async def get_plan_by_code(self, code: str) -> Plan | None:
        # Look up a single plan row ("free" | "pro") by unique string code
        return (await self._db.execute(select(Plan).where(Plan.code == code))).scalar_one_or_none()

    async def list_active_plans(self) -> list[Plan]:
        # Fetch active plans ordered by sort column (Free first, Pro second)
        return list((await self._db.execute(select(Plan).where(Plan.status == "active").order_by(Plan.sort))).scalars())

    async def list_plan_features(self, plan_id: int) -> list[str]:
        # Return enabled feature codes mapped to a plan
        return list(
            (
                await self._db.execute(
                    select(PlanFeature.feature_code).where(PlanFeature.plan_id == plan_id, PlanFeature.enabled.is_(True))
                )
            ).scalars()
        )

    async def list_plan_feature_rows(self, plan_id: int) -> list[PlanFeature]:
        return list((await self._db.execute(select(PlanFeature).where(PlanFeature.plan_id == plan_id))).scalars())

    async def get_plan_limits(self, plan_id: int) -> dict[str, int]:
        # Map limit names (e.g. "active_devices") -> integer cap for this plan
        rows = (await self._db.execute(select(PlanLimit).where(PlanLimit.plan_id == plan_id))).scalars()
        return {r.limit_code: r.value for r in rows}

    async def list_plan_limit_rows(self, plan_id: int) -> list[PlanLimit]:
        return list((await self._db.execute(select(PlanLimit).where(PlanLimit.plan_id == plan_id))).scalars())

    async def get_user_subscriptions(self, user_id: int) -> list[tuple[Subscription, Plan]]:
        # Eagerly join Plan alongside user Subscription rows to avoid N+1 queries
        res = await self._db.execute(
            select(Subscription, Plan).join(Plan, Subscription.plan_id == Plan.id).where(Subscription.user_id == user_id)
        )
        return list(res.all())  # type: ignore[arg-type]

    async def get_trial_by_user(self, user_id: int) -> Trial | None:
        # Used to enforce 1 lifetime trial per QuickDB account
        return (await self._db.execute(select(Trial).where(Trial.user_id == user_id))).scalar_one_or_none()

    async def get_trial_by_install_hash(self, install_hash: str) -> Trial | None:
        # Used to enforce 1 lifetime trial per machine/installation hash
        return (await self._db.execute(select(Trial).where(Trial.device_install_hash == install_hash))).scalar_one_or_none()

    async def create_trial_nested(self, trial: Trial) -> bool:
        # SAVEPOINT isolates DB UNIQUE(user_id)/UNIQUE(device_install_hash) race condition
        try:
            async with self._db.begin_nested():
                self._db.add(trial)
            return True                                    # Trial inserted cleanly
        except IntegrityError:
            return False                                   # Lost concurrent race -> cleanly map to HTTP 409

    async def list_all_features(self) -> list[Feature]:
        return list((await self._db.execute(select(Feature))).scalars())

    async def list_all_plans(self) -> list[Plan]:
        # Includes inactive/archived plans for Admin UI
        return list((await self._db.execute(select(Plan).order_by(Plan.sort))).scalars())

    async def get_package_by_code(self, code: str) -> BillingPackage | None:
        return (await self._db.execute(select(BillingPackage).where(BillingPackage.code == code))).scalar_one_or_none()

    def add(self, obj: Feature | Plan | PlanFeature | PlanLimit | BillingPackage | Subscription) -> None:
        self._db.add(obj)

    async def flush(self) -> None:
        await self._db.flush()

    async def commit(self) -> None:
        await self._db.commit()
```

```python
# ─── app/domain/entitlements/service.py ─────────────────────────────────────
from __future__ import annotations

import json
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import audit
from app.core.database import utcnow
from app.core.errors import ApiError
from app.models.entitlement import BillingPackage, Feature, Plan, PlanFeature, PlanLimit, Subscription, Trial
from app.models.user import User

from .repository import EntitlementRepository

CATALOG_PATH = Path(__file__).resolve().parents[2] / "catalog.json"  # Single source of truth for plan features
_GRANTING = {"active", "trialing"}


@dataclass
class Entitlements:
    plan: str                                              # Effective plan: "free" | "pro"
    status: str                                            # "free" | "trialing" | "active" | ...
    features: list[str] = field(default_factory=list)      # Sorted feature IDs stamped into lease
    limits: dict[str, int] = field(default_factory=dict)   # Plan caps stamped into lease
    trial_ends_at: datetime | None = None                  # Non-null while 90-day trial is running
    trial_eligible: bool = False                           # True only when user + device never used trial


def load_catalog() -> dict[str, Any]:
    return json.loads(CATALOG_PATH.read_text(encoding="utf-8"))


def _grants(sub: Subscription, now: datetime) -> bool:
    # Active/trialing grant Pro unless a fixed `current_period_end` deadline has elapsed
    if sub.status in _GRANTING:
        return sub.current_period_end is None or now < sub.current_period_end
    if sub.status == "past_due":
        return sub.grace_until is not None and now < sub.grace_until
    if sub.status == "canceled":
        return sub.current_period_end is not None and now < sub.current_period_end
    return False


class EntitlementService:
    """Computes effective plan (Free -> Opt-in 90d Trial -> Paid Pro) & seeds catalog."""

    def __init__(self, repo: EntitlementRepository, db: AsyncSession) -> None:
        self._repo = repo
        self._db = db

    async def _plan_by_code(self, code: str) -> Plan:
        plan = await self._repo.get_plan_by_code(code)
        if plan is None:
            raise RuntimeError(f"plan {code!r} missing — run python -m app.manage seed")
        return plan

    async def is_trial_eligible(self, user_id: int, device_install_hash: str | None) -> bool:
        # Both account and device must never have claimed a 90-day trial
        if await self._repo.get_trial_by_user(user_id) is not None:
            return False
        if device_install_hash and await self._repo.get_trial_by_install_hash(device_install_hash) is not None:
            return False
        return True

    async def effective(
        self,
        user: User,
        *,
        device_install_hash: str | None = None,
        now: datetime | None = None,
    ) -> Entitlements:
        now = now or utcnow()
        plan_code, status, trial_end = "free", "free", None  # Everyone starts on Free by default

        subs = await self._repo.get_user_subscriptions(user.id)
        granting = [(s, p) for s, p in subs if _grants(s, now)]
        if granting:
            # Paid subscription takes precedence over free & trial
            sub, plan = max(granting, key=lambda sp: sp[1].sort)
            plan_code, status = plan.code, sub.status
        else:
            # Otherwise check if user opted into 90-day trial AND it has not expired in server UTC
            trial = await self._repo.get_trial_by_user(user.id)
            if trial is not None and now < trial.ends_at:
                plan_code, status, trial_end = trial.plan_code, "trialing", trial.ends_at

        plan = await self._plan_by_code(plan_code)
        features = await self._repo.list_plan_features(plan.id)
        limits = await self._repo.get_plan_limits(plan.id)
        eligible = (
            plan_code == "free"
            and await self.is_trial_eligible(user.id, device_install_hash)
        )
        return Entitlements(
            plan=plan_code,
            status=status,
            features=sorted(features),
            limits=limits,
            trial_ends_at=trial_end,
            trial_eligible=eligible,
        )

    async def activate_trial(
        self,
        user: User,
        install_hash: str,
        days: int,
        request: Request | None = None,
    ) -> Trial:
        """Explicit user opt-in for the 90-day one-time Pro trial (never triggered on sign-up)."""
        if days <= 0:
            raise ApiError(403, "trial_unavailable", "Pro trial is not currently available.")

        now = utcnow()
        subs = await self._repo.get_user_subscriptions(user.id)
        if any(_grants(s, now) for s, _ in subs):
            raise ApiError(409, "already_subscribed", "You already have an active paid subscription.")

        if await self._repo.get_trial_by_user(user.id) is not None:
            raise ApiError(409, "trial_already_used", "This account has already used its one-time 90-day Pro trial.")
        if await self._repo.get_trial_by_install_hash(install_hash) is not None:
            raise ApiError(409, "trial_device_used", "This device has already used its one-time 90-day Pro trial.")

        trial = Trial(
            user_id=user.id,
            device_install_hash=install_hash,
            plan_code="pro",
            started_at=now,
            ends_at=now + timedelta(days=days),
        )
        # Nested savepoint guarantees parallel double-clicks cannot grant two trials
        if not await self._repo.create_trial_nested(trial):
            raise ApiError(409, "trial_already_used", "This trial has already been activated.")

        audit.record(self._db, "trial_activated", request=request, user_id=user.id, detail={"days": days})
        await self._repo.commit()
        return trial

    async def list_public_plans(self) -> list[dict[str, Any]]:
        # Formats catalog + live DB features for `/v1/plans` JSON and SSR `/plans` page
        catalog = load_catalog()
        names = {f["id"]: f["name"] for f in catalog["features"]}
        out: list[dict[str, Any]] = []
        for plan in await self._repo.list_active_plans():
            features = await self._repo.list_plan_features(plan.id)
            limits = await self._repo.get_plan_limits(plan.id)
            out.append(
                {
                    "code": plan.code,
                    "name": plan.name,
                    "features": [{"id": f, "name": names.get(f, f)} for f in sorted(features)],
                    "limits": limits,
                }
            )
        return out

    async def seed_catalog(self) -> None:
        # Idempotently syncs `catalog.json` features, plans, toggles & limits into MySQL
        catalog = load_catalog()
        features = {f["id"]: f for f in catalog["features"]}
        existing = {f.code: f for f in await self._repo.list_all_features()}
        for code, f in features.items():
            row = existing.get(code)
            if row is None:
                self._repo.add(Feature(code=code, name=f["name"], category=f["category"], tier=f["tier"]))
            else:
                row.name, row.category, row.tier = f["name"], f["category"], f["tier"]
        await self._repo.flush()

        for p in catalog["plans"]:
            plan = await self._repo.get_plan_by_code(p["code"])
            if plan is None:
                plan = Plan(code=p["code"], name=p["name"], sort=p["sort"])
                self._repo.add(plan)
                await self._repo.flush()
            else:
                plan.name, plan.sort = p["name"], p["sort"]
            wanted = {code for code, f in features.items() if f["tier"] in p["tiers"]}
            rows = {r.feature_code: r for r in await self._repo.list_plan_feature_rows(plan.id)}
            for code in wanted:
                if code in rows:
                    rows[code].enabled = True
                else:
                    self._repo.add(PlanFeature(plan_id=plan.id, feature_code=code, enabled=True))
            for code, row in rows.items():
                if code not in wanted:
                    row.enabled = False
            limits = {r.limit_code: r for r in await self._repo.list_plan_limit_rows(plan.id)}
            for code, value in p["limits"].items():
                if code in limits:
                    limits[code].value = int(value)
                else:
                    self._repo.add(PlanLimit(plan_id=plan.id, limit_code=code, value=int(value)))

        # Seed purchasable billing packages (e.g. pro-monthly, pro-yearly) defined in catalog.json
        for idx, pkg in enumerate(catalog.get("packages", [])):
            target_plan = await self._repo.get_plan_by_code(pkg["plan_code"])
            if target_plan is None:
                continue
            row = await self._repo.get_package_by_code(pkg["code"])
            if row is None:
                self._repo.add(
                    BillingPackage(
                        code=pkg["code"],
                        plan_id=target_plan.id,
                        name=pkg["name"],
                        interval=pkg["interval"],
                        interval_count=int(pkg.get("interval_count", 1)),
                        price_cents=int(pkg["price_cents"]),
                        currency=pkg.get("currency", "USD"),
                        provider_price_id=pkg.get("provider_price_id"),
                        badge=pkg.get("badge"),
                        is_active=bool(pkg.get("is_active", True)),
                        sort=int(pkg.get("sort", idx * 10)),
                    )
                )
            else:
                row.plan_id, row.name = target_plan.id, pkg["name"]
                row.price_cents, row.badge = int(pkg["price_cents"]), pkg.get("badge")
        await self._repo.commit()
```

### 4.2 Users, Sessions & Auth Repositories and Services

<details>
<summary>Expand UserRepository/UserService, SessionRepository/SessionService, AuthRepository/AuthService</summary>

```python
# ─── app/domain/users/repository.py ─────────────────────────────────────────
from __future__ import annotations

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.user import User, UserIdentity


class UserRepository:
    """Data-access layer for User and linked OAuth UserIdentity rows."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db                                      # AsyncSession injected via DbSession Depends

    async def get_by_id(self, user_id: int) -> User | None:
        return await self._db.get(User, user_id)

    async def get_by_email(self, email: str) -> User | None:
        # Case-insensitive email lookup used by CLI `make-admin` and support queries
        return (await self._db.execute(select(User).where(func.lower(User.email) == email.strip().lower()))).scalar_one_or_none()

    async def search(self, query: str = "", limit: int = 50) -> list[User]:
        # Safe parameterized search for Admin Portal user & subscription management
        stmt = select(User).order_by(User.created_at.desc()).limit(limit)
        clean = query.strip()
        if clean:
            escaped = clean.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
            pattern = f"%{escaped}%"
            stmt = (
                select(User)
                .where(or_(User.email.ilike(pattern, escape="\\"), User.display_name.ilike(pattern, escape="\\"), User.public_id.ilike(pattern, escape="\\")))
                .order_by(User.created_at.desc())
                .limit(limit)
            )
        return list((await self._db.execute(stmt)).scalars())

    async def get_identity(self, provider: str, provider_subject: str) -> UserIdentity | None:
        # Lookup by immutable (provider, provider_subject) — never email — to prevent account takeover
        return (
            await self._db.execute(
                select(UserIdentity).where(
                    UserIdentity.provider == provider,
                    UserIdentity.provider_subject == provider_subject,
                )
            )
        ).scalar_one_or_none()

    async def list_identities(self, user_id: int) -> list[UserIdentity]:
        return list((await self._db.execute(select(UserIdentity).where(UserIdentity.user_id == user_id))).scalars())

    def add(self, obj: User | UserIdentity) -> None:
        self._db.add(obj)

    async def delete_identity(self, identity: UserIdentity) -> None:
        await self._db.delete(identity)

    async def get_by_public_id(self, public_id: str) -> User | None:
        return (await self._db.execute(select(User).where(User.public_id == public_id))).scalar_one_or_none()

    async def flush(self) -> None:
        # Sends INSERT/UPDATE to DB to obtain auto-increment PK without committing yet
        await self._db.flush()

    async def commit(self) -> None:
        await self._db.commit()
```

```python
# ─── app/domain/users/service.py ────────────────────────────────────────────
from __future__ import annotations

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import audit
from app.core.errors import ApiError
from app.core.providers import ProviderIdentity
from app.models.user import User, UserIdentity
from .repository import UserRepository


def ensure_usable(user: User) -> None:
    # Shared guard rejecting suspended or soft-deleted accounts uniformly
    if user.status == "suspended":
        raise ApiError(403, "suspended", "This account is suspended. Contact support to restore access.")
    if user.status != "active":
        raise ApiError(403, "account_closed", "This account is closed.")


class UserService:
    """Handles GitHub/Google sign-up, repeat sign-in profile sync, and safe linking/unlinking."""

    def __init__(self, repo: UserRepository, db: AsyncSession) -> None:
        self._repo = repo
        self._db = db

    async def get_by_id(self, user_id: int) -> User | None:
        return await self._repo.get_by_id(user_id)

    async def list_identities(self, user_id: int) -> list[UserIdentity]:
        return await self._repo.list_identities(user_id)

    async def resolve_identity(
        self,
        identity: ProviderIdentity,
        *,
        link_user_id: int | None,
        request: Request | None,
    ) -> User:
        existing = await self._repo.get_identity(identity.provider, identity.subject)

        if link_user_id is not None:
            # Explicit linking flow: attach 2nd OAuth provider (e.g. GitHub + Google) to signed-in user
            user = await self._repo.get_by_id(link_user_id)
            if user is None:
                raise ApiError(401, "session_revoked", "The account you were linking from no longer exists.")
            ensure_usable(user)
            if existing is not None and existing.user_id != user.id:
                audit.record(self._db, "identity_link_refused", request=request, user_id=user.id, detail={"provider": identity.provider})
                raise ApiError(
                    409,
                    "identity_in_use",
                    f"This {identity.provider.title()} account is already linked to a different QuickDB account.",
                )
            if existing is None:
                self._repo.add(UserIdentity(user_id=user.id, provider=identity.provider, provider_subject=identity.subject, email=identity.email))
                audit.record(self._db, "identity_linked", request=request, user_id=user.id, detail={"provider": identity.provider})
            return user

        if existing is not None:
            # Returning user: refresh mutable profile fields without allowing email-based hijacks
            user = await self._repo.get_by_id(existing.user_id)
            assert user is not None
            ensure_usable(user)
            if identity.name:
                user.display_name = identity.name
            if identity.avatar_url:
                user.avatar_url = identity.avatar_url
            if identity.email:
                existing.email = identity.email
                if not user.email:
                    user.email = identity.email
            return user

        # Brand-new user: create User + first UserIdentity (plan remains Free; trial is opt-in)
        user = User(display_name=identity.name, email=identity.email, avatar_url=identity.avatar_url)
        self._repo.add(user)
        await self._repo.flush()                            # Populates user.id for child UserIdentity FK
        self._repo.add(UserIdentity(user_id=user.id, provider=identity.provider, provider_subject=identity.subject, email=identity.email))
        audit.record(self._db, "account_created", request=request, user_id=user.id, detail={"provider": identity.provider})
        return user

    async def unlink(self, user: User, provider: str, request: Request | None) -> None:
        # Remove GitHub or Google link ONLY while at least one login method still remains
        identities = await self._repo.list_identities(user.id)
        target = [i for i in identities if i.provider == provider]
        if not target:
            raise ApiError(404, "not_linked", f"No {provider.title()} account is linked.")
        if len(identities) - len(target) < 1:
            raise ApiError(409, "last_identity", "Link another sign-in method before removing this one.")
        for identity in target:
            await self._repo.delete_identity(identity)
        audit.record(self._db, "identity_unlinked", request=request, user_id=user.id, detail={"provider": provider})
        await self._repo.commit()                           # Persisted inside service so routers stay thin
```

```python
# ─── app/domain/sessions/repository.py ──────────────────────────────────────
from __future__ import annotations

from datetime import datetime
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.session import Device, RefreshToken, UserSession


class SessionRepository:
    """Data-access layer for Device, UserSession, and atomic RefreshToken rotation."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_device_by_id(self, device_id: int) -> Device | None:
        return await self._db.get(Device, device_id)

    async def get_device_by_install_hash(self, user_id: int, install_hash: str) -> Device | None:
        return (
            await self._db.execute(select(Device).where(Device.user_id == user_id, Device.install_hash == install_hash))
        ).scalar_one_or_none()

    async def get_session_by_id(self, session_id: int) -> UserSession | None:
        return await self._db.get(UserSession, session_id)

    async def get_session_by_public_id(self, public_id: str) -> UserSession | None:
        return (await self._db.execute(select(UserSession).where(UserSession.public_id == public_id))).scalar_one_or_none()

    async def active_device_count(self, user_id: int, now: datetime, *, excluding_device: int | None = None) -> int:
        # Count distinct devices holding unrevoked, non-expired sessions (for Free=2 / Pro=5 cap)
        q = select(func.count(func.distinct(UserSession.device_id))).where(
            UserSession.user_id == user_id,
            UserSession.revoked_at.is_(None),
            UserSession.expires_at > now,
            UserSession.absolute_expires_at > now,
        )
        if excluding_device is not None:
            q = q.where(UserSession.device_id != excluding_device)
        return int((await self._db.execute(q)).scalar_one())

    async def list_user_sessions(self, user_id: int) -> list[tuple[UserSession, Device]]:
        res = await self._db.execute(
            select(UserSession, Device)
            .join(Device, UserSession.device_id == Device.id)
            .where(UserSession.user_id == user_id)
            .order_by(UserSession.last_used_at.desc())
        )
        return list(res.all())  # type: ignore[arg-type]

    async def revoke_user_sessions(
        self,
        user_id: int,
        reason: str,
        now: datetime,
        *,
        keep_session_id: int | None = None,
    ) -> int:
        # Bulk-revoke active sessions (used by /logout-all and /logout-others)
        q = update(UserSession).where(UserSession.user_id == user_id, UserSession.revoked_at.is_(None))
        if keep_session_id is not None:
            q = q.where(UserSession.id != keep_session_id)
        result = await self._db.execute(q.values(revoked_at=now, revoke_reason=reason[:40]))
        return int(result.rowcount or 0)

    async def get_refresh_token_by_hash(self, token_hash: str) -> RefreshToken | None:
        return (await self._db.execute(select(RefreshToken).where(RefreshToken.token_hash == token_hash))).scalar_one_or_none()

    async def claim_refresh_token(self, token_id: int, now: datetime) -> bool:
        # Atomic compare-and-set: only ONE worker/request may mark rotated_at from NULL -> now
        claimed = await self._db.execute(
            update(RefreshToken).where(RefreshToken.id == token_id, RefreshToken.rotated_at.is_(None)).values(rotated_at=now)
        )
        return (claimed.rowcount or 0) == 1

    def add(self, obj: Device | UserSession | RefreshToken) -> None:
        self._db.add(obj)

    async def flush(self) -> None:
        await self._db.flush()

    async def commit(self) -> None:
        await self._db.commit()
```

```python
# ─── app/domain/sessions/service.py ─────────────────────────────────────────
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import audit
from app.core.config import Settings
from app.core.database import utcnow
from app.core.errors import ApiError
from app.core.security import random_token, sha256_hex
from app.domain.users.repository import UserRepository
from app.models.session import Device, RefreshToken, UserSession
from app.models.user import User

from .repository import SessionRepository


@dataclass
class DeviceInfo:
    install_id: str                                        # Per-install secret wiped on uninstall/reinstall
    name: str | None = None
    os: str | None = None
    editor: str | None = None
    version: str | None = None


def session_is_active(s: UserSession, now: datetime) -> bool:
    return s.revoked_at is None and now < s.expires_at and now < s.absolute_expires_at


class SessionService:
    """Manages per-install devices, sliding sessions, token rotation & reuse detection."""

    def __init__(self, sessions: SessionRepository, users: UserRepository, settings: Settings, db: AsyncSession) -> None:
        self._sessions = sessions
        self._users = users
        self._settings = settings
        self._db = db

    async def get_session_by_id(self, session_id: int) -> UserSession | None:
        return await self._sessions.get_session_by_id(session_id)

    async def get_device_by_id(self, device_id: int) -> Device | None:
        return await self._sessions.get_device_by_id(device_id)

    async def upsert_device(self, user: User, info: DeviceInfo) -> Device:
        # Register or refresh device metadata keyed by (user_id, sha256(install_id))
        install_hash = sha256_hex(info.install_id)
        device = await self._sessions.get_device_by_install_hash(user.id, install_hash)
        now = utcnow()
        if device is None:
            device = Device(user_id=user.id, install_hash=install_hash, first_seen=now)
            self._sessions.add(device)
        device.name, device.os, device.editor, device.client_version = info.name, info.os, info.editor, info.version
        device.last_seen = now
        await self._sessions.flush()
        return device

    async def create_session(
        self,
        user: User,
        device: Device,
        *,
        device_limit: int,
        request: Request | None,
    ) -> tuple[UserSession, str]:
        now = utcnow()
        # Reject sign-in only if OTHER devices already hit the user's plan device cap
        others = await self._sessions.active_device_count(user.id, now, excluding_device=device.id)
        if others >= device_limit:
            audit.record(self._db, "device_limit", request=request, user_id=user.id, detail={"limit": device_limit})
            raise ApiError(
                403,
                "device_limit",
                f"Your plan allows {device_limit} active device{'s' if device_limit != 1 else ''}. Sign out of one to continue.",
            )
        session = UserSession(
            user_id=user.id,
            device_id=device.id,
            created_at=now,
            last_used_at=now,
            expires_at=now + timedelta(seconds=self._settings.refresh_token_ttl),      # 30d sliding
            absolute_expires_at=now + timedelta(seconds=self._settings.session_absolute_ttl),  # 365d max
        )
        self._sessions.add(session)
        await self._sessions.flush()
        refresh = random_token(32)                         # Raw secret returned once to client
        self._sessions.add(RefreshToken(session_id=session.id, token_hash=sha256_hex(refresh), created_at=now))
        return session, refresh

    async def revoke_session(self, session: UserSession, reason: str) -> None:
        if session.revoked_at is None:
            session.revoked_at = utcnow()
            session.revoke_reason = reason[:40]

    async def revoke_user_sessions(self, user_id: int, reason: str, *, keep_session_id: int | None = None) -> int:
        return await self._sessions.revoke_user_sessions(user_id, reason, utcnow(), keep_session_id=keep_session_id)

    async def rotate_refresh_token(self, token: str, device_public_id: str, request: Request | None) -> tuple[UserSession, str]:
        # Rotates refresh token WITHOUT interrupting active users when 15m access JWT expires
        now = utcnow()
        row = await self._sessions.get_refresh_token_by_hash(sha256_hex(token))
        if row is None:
            raise ApiError(401, "invalid_token", "Unknown refresh token. Sign in again.")
        session = await self._sessions.get_session_by_id(row.session_id)
        assert session is not None
        device = await self._sessions.get_device_by_id(session.device_id)
        user = await self._users.get_by_id(session.user_id)
        assert device is not None and user is not None

        if session.revoked_at is not None:
            raise ApiError(401, "session_revoked", "This session was signed out.")
        if not (now < session.expires_at and now < session.absolute_expires_at):
            raise ApiError(401, "session_expired", "This session expired. Sign in again.")
        if user.status == "suspended":
            raise ApiError(403, "suspended", "This account is suspended.")
        if user.status != "active":
            raise ApiError(403, "account_closed", "This account is closed.")
        if device.public_id != device_public_id:
            # Refresh token presented from wrong device_id -> likely stolen; revoke session immediately
            await self.revoke_session(session, "refresh_wrong_device")
            audit.record(self._db, "refresh_wrong_device", request=request, user_id=user.id)
            await self._sessions.commit()
            raise ApiError(401, "session_revoked", "This session was signed out for security reasons.")

        if row.rotated_at is not None:
            # If two VS Code windows raced within 30s, return 409 so client re-reads SecretStorage without logout!
            if (now - row.rotated_at).total_seconds() <= self._settings.refresh_race_grace:
                raise ApiError(409, "refresh_raced", "This session was refreshed moments ago. Read the stored token again.")
            # Replay AFTER grace window -> token theft suspected; revoke session cleanly
            await self.revoke_session(session, "refresh_reuse")
            audit.record(self._db, "refresh_reuse_detected", request=request, user_id=user.id)
            await self._sessions.commit()
            raise ApiError(401, "session_revoked", "This session was signed out for security reasons.")

        if not await self._sessions.claim_refresh_token(row.id, now):
            raise ApiError(409, "refresh_raced", "This session was refreshed moments ago. Read the stored token again.")

        fresh = random_token(32)                           # Mint brand-new successor refresh token
        self._sessions.add(RefreshToken(session_id=session.id, token_hash=sha256_hex(fresh), created_at=now))
        session.last_used_at = now
        session.expires_at = min(now + timedelta(seconds=self._settings.refresh_token_ttl), session.absolute_expires_at)
        device.last_seen = now
        return session, fresh

    async def list_active_sessions(self, user_id: int, current_session_id: int) -> list[dict[str, Any]]:
        now = utcnow()
        rows = await self._sessions.list_user_sessions(user_id)
        return [
            {
                "id": s.public_id,
                "current": s.id == current_session_id,
                "active": session_is_active(s, now),
                "device": {"id": d.public_id, "name": d.name, "os": d.os, "editor": d.editor, "version": d.client_version},
                "created_at": s.created_at.isoformat() + "Z",
                "last_used_at": s.last_used_at.isoformat() + "Z",
            }
            for s, d in rows
            if session_is_active(s, now)
        ]

    async def revoke_by_public_id(self, session_id: str, user_id: int, request: Request | None) -> None:
        target = await self._sessions.get_session_by_public_id(session_id)
        if target is None or target.user_id != user_id:
            raise ApiError(404, "not_found", "No such session.")
        await self.revoke_session(target, "revoked_by_user")
        audit.record(self._db, "session_revoked", request=request, user_id=user_id)
        await self._sessions.commit()

    async def revoke_by_refresh_token(
        self,
        refresh_token: str,
        device_public_id: str,
        reason: str,
        request: Request | None,
    ) -> None:
        """Idempotently revoke a session using its refresh token (works even if access JWT expired or client reinstalled)."""
        row = await self._sessions.get_refresh_token_by_hash(sha256_hex(refresh_token))
        if row is None:
            return                                         # Return 204 silently so attackers cannot probe token hashes
        session = await self._sessions.get_session_by_id(row.session_id)
        if session is None:
            return
        device = await self._sessions.get_device_by_id(session.device_id)
        if device is None or device.public_id != device_public_id:
            return
        if session.revoked_at is None:
            await self.revoke_session(session, reason)
            audit.record(self._db, reason, request=request, user_id=session.user_id)
            await self._sessions.commit()

    async def record_lease_heartbeat(self, device: Device, client_version: str) -> None:
        # Persist active client heartbeat inside service so access router never touches `db` directly
        device.last_seen = utcnow()
        device.client_version = client_version
        await self._sessions.commit()
```

```python
# ─── app/domain/auth/repository.py ──────────────────────────────────────────
from __future__ import annotations

from datetime import datetime
from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.oauth import AuthCode, OAuthTransaction


class AuthRepository:
    """Data-access layer for single-use PKCE OAuth transactions and 60s exchange codes."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def cleanup_expired_transactions(self, before: datetime) -> None:
        # Prune stale abandoned sign-in rows (>24h old) opportunistically
        await self._db.execute(delete(OAuthTransaction).where(OAuthTransaction.expires_at < before))

    def add_transaction(self, txn: OAuthTransaction) -> None:
        self._db.add(txn)

    async def get_transaction_by_state_hash(self, state_hash: str) -> OAuthTransaction | None:
        return (
            await self._db.execute(select(OAuthTransaction).where(OAuthTransaction.provider_state_hash == state_hash))
        ).scalar_one_or_none()

    async def get_transaction_by_id(self, transaction_id: int) -> OAuthTransaction | None:
        return await self._db.get(OAuthTransaction, transaction_id)

    async def claim_transaction(self, transaction_id: int, now: datetime) -> bool:
        # Atomic compare-and-set prevents double callback replay in concurrent browser tabs
        res = await self._db.execute(
            update(OAuthTransaction).where(OAuthTransaction.id == transaction_id, OAuthTransaction.used_at.is_(None)).values(used_at=now)
        )
        return (res.rowcount or 0) == 1

    def add_auth_code(self, auth_code: AuthCode) -> None:
        self._db.add(auth_code)

    async def get_auth_code_by_hash(self, code_hash: str) -> AuthCode | None:
        return (await self._db.execute(select(AuthCode).where(AuthCode.code_hash == code_hash))).scalar_one_or_none()

    async def claim_auth_code(self, code_id: int, now: datetime) -> bool:
        # Atomic single-use claim on one-time auth_code
        res = await self._db.execute(
            update(AuthCode).where(AuthCode.id == code_id, AuthCode.used_at.is_(None)).values(used_at=now)
        )
        return (res.rowcount or 0) == 1

    async def commit(self) -> None:
        await self._db.commit()
```

```python
# ─── app/domain/auth/service.py ─────────────────────────────────────────────
from __future__ import annotations

from dataclasses import dataclass
from datetime import timedelta
from typing import Any

import httpx
from fastapi import Request

from app.api.v1.schemas.auth import RefreshRequest, RevokeRequest, TokenRequest, TokenResponse, TransactionRequest, TransactionResponse
from app.core import audit
from app.core.config import Settings
from app.core.database import utcnow
from app.core.errors import ApiError
from app.core.providers import PROVIDERS, GoogleKeys, ProviderError, authorize_url, github_identity, google_identity
from app.core.redirects import redirect_problem, with_query
from app.core.security import KeyRing, is_valid_challenge, issue_access_token, pkce_matches, random_token, sha256_hex
from app.domain.entitlements.service import EntitlementService
from app.domain.sessions.service import DeviceInfo, SessionService
from app.domain.users.service import UserService, ensure_usable
from app.models.oauth import AuthCode, OAuthTransaction
from app.models.session import Device
from app.models.user import User, UserIdentity
from sqlalchemy.ext.asyncio import AsyncSession

from .repository import AuthRepository


@dataclass(frozen=True)
class CallbackOutcome:
    """Pure domain result returned by AuthService so routers/templates handle presentation."""

    ok: bool
    is_web_portal: bool = False                            # True -> 303 redirect to /oauth/callback/web; False -> IDE deep-link bridge
    deep_link: str | None = None                           # Target URI containing code/error + original client state
    error_code: str | None = None
    error_message: str | None = None


def user_view(user: User, identities: list[UserIdentity] | None = None) -> dict[str, Any]:
    # Serializes safe public fields of User + optionally linked OAuth accounts
    view: dict[str, Any] = {
        "id": user.public_id,
        "name": user.display_name,
        "email": user.email,
        "avatar_url": user.avatar_url,
    }
    if identities is not None:
        view["identities"] = [
            {"provider": i.provider, "email": i.email, "linked_at": i.linked_at.isoformat() + "Z"}
            for i in identities
        ]
    return view


class AuthService:
    """Orchestrates PKCE OAuth start, callback verification, token issuance/rotation, and logout."""

    def __init__(
        self,
        *,
        auth_repo: AuthRepository,
        user_service: UserService,
        session_service: SessionService,
        entitlement_service: EntitlementService,
        settings: Settings,
        keys: KeyRing,
        http: httpx.AsyncClient,
        google_keys: GoogleKeys,
        db: AsyncSession,
    ) -> None:
        self._auth = auth_repo
        self._users = user_service
        self._sessions = session_service
        self._entitlements = entitlement_service
        self._settings = settings
        self._keys = keys
        self._http = http
        self._google_keys = google_keys
        self._db = db

    async def start_transaction(self, body: TransactionRequest, link_user_id: int | None) -> TransactionResponse:
        # 1) Reject disabled providers, invalid PKCE S256 challenges, and disallowed redirect URIs
        if not self._settings.provider_configured(body.provider):
            raise ApiError(400, "provider_unavailable", f"Sign-in with {body.provider.title()} isn't available.")
        if not is_valid_challenge(body.code_challenge):
            raise ApiError(400, "invalid_request", "code_challenge must be an S256 challenge (base64url, 43 characters).")
        problem = redirect_problem(body.redirect_uri, self._settings)
        if problem:
            raise ApiError(400, "invalid_redirect_uri", problem)

        now = utcnow()
        await self._auth.cleanup_expired_transactions(now - timedelta(days=1))
        provider_state, nonce = random_token(32), random_token(24)  # Separate state & Google OIDC nonce
        # 2) Store SHA-256(provider_state) + device install_id + S256 challenge for later verification
        self._auth.add_transaction(
            OAuthTransaction(
                provider_state_hash=sha256_hex(provider_state),
                client_state=body.state,
                provider=body.provider,
                code_challenge=body.code_challenge,
                nonce=nonce,
                redirect_uri=body.redirect_uri,
                device_install_hash=sha256_hex(body.install_id),
                client_kind=body.client.kind,
                client_version=body.client.version,
                link_user_id=link_user_id,
                created_at=now,
                expires_at=now + timedelta(seconds=self._settings.oauth_transaction_ttl),
            )
        )
        await self._auth.commit()
        return TransactionResponse(
            authorization_url=authorize_url(self._settings, body.provider, provider_state, nonce),
            expires_in=self._settings.oauth_transaction_ttl,
        )

    async def handle_callback(
        self,
        provider: str,
        *,
        code: str | None,
        state: str | None,
        error: str | None,
        request: Request,
    ) -> CallbackOutcome:
        # 1) Look up and atomically claim transaction (single-use prevents callback replay)
        if provider not in PROVIDERS or not state:
            return CallbackOutcome(ok=False, error_code="expired_transaction", error_message="This sign-in link has expired.")
        now = utcnow()
        txn = await self._auth.get_transaction_by_state_hash(sha256_hex(state))
        if txn is None or txn.provider != provider or txn.used_at is not None or now >= txn.expires_at:
            return CallbackOutcome(ok=False, error_code="expired_transaction", error_message="This sign-in link has expired.")

        claimed = await self._auth.claim_transaction(txn.id, now)
        await self._auth.commit()
        if not claimed:
            return CallbackOutcome(ok=False, error_code="expired_transaction", error_message="This sign-in link has already been used.")

        is_web_portal = txn.redirect_uri == f"{self._settings.public_base_url}/oauth/callback/web"

        def fail(err_code: str, msg: str) -> CallbackOutcome:
            return CallbackOutcome(
                ok=False,
                is_web_portal=is_web_portal,
                deep_link=with_query(txn.redirect_uri, {"error": err_code, "state": txn.client_state}),
                error_code=err_code,
                error_message=msg,
            )

        if error or not code:
            return fail("access_denied", "Sign-in was cancelled at the identity provider.")
        try:
            # 2) Exchange upstream authorization code on backend (client_secret stays hidden)
            if provider == "github":
                identity = await github_identity(self._http, self._settings, code)
            else:
                identity = await google_identity(self._http, self._settings, self._google_keys, code, txn.nonce)
        except ProviderError as exc:
            audit.record(self._db, "sign_in_failed", request=request, detail={"provider": provider, "reason": str(exc)[:200]})
            await self._auth.commit()
            return fail("provider_error", "Could not verify identity with provider. Try again.")

        try:
            # 3) Create or load QuickDB User by (provider, subject)
            user = await self._users.resolve_identity(identity, link_user_id=txn.link_user_id, request=request)
        except ApiError as exc:
            await self._auth.commit()
            return fail(exc.code, exc.message)

        # 4) Issue short-lived 60s code to send back to VS Code / Desktop (or web portal callback)
        app_code = random_token(32)
        self._auth.add_auth_code(
            AuthCode(
                code_hash=sha256_hex(app_code),
                transaction_id=txn.id,
                user_id=user.id,
                created_at=now,
                expires_at=now + timedelta(seconds=self._settings.auth_code_ttl),
            )
        )
        audit.record(
            self._db,
            "identity_verified",
            request=request,
            user_id=user.id,
            detail={"provider": provider, "link": txn.link_user_id is not None},
        )
        await self._auth.commit()
        return CallbackOutcome(
            ok=True,
            is_web_portal=is_web_portal,
            deep_link=with_query(txn.redirect_uri, {"code": app_code, "state": txn.client_state}),
        )

    async def exchange_code(self, body: TokenRequest, request: Request) -> TokenResponse:
        # 1) Lookup and atomically claim one-time 60s auth code; revoke whole session if replayed
        now = utcnow()
        row = await self._auth.get_auth_code_by_hash(sha256_hex(body.code))
        if row is None:
            raise ApiError(400, "invalid_grant", "This sign-in code is not valid. Start signing in again.")
        if row.used_at is not None:
            if row.session_id is not None:
                prior = await self._sessions.get_session_by_id(row.session_id)
                if prior is not None:
                    await self._sessions.revoke_session(prior, "code_reuse")
            audit.record(self._db, "auth_code_reuse", request=request, user_id=row.user_id)
            await self._auth.commit()
            raise ApiError(400, "invalid_grant", "This sign-in code was already used. Start signing in again.")
        if now >= row.expires_at:
            raise ApiError(400, "invalid_grant", "This sign-in code expired. Start signing in again.")
        txn = await self._auth.get_transaction_by_id(row.transaction_id)
        assert txn is not None

        if not await self._auth.claim_auth_code(row.id, now):
            await self._auth.commit()
            raise ApiError(400, "invalid_grant", "This sign-in code was already used. Start signing in again.")
        await self._auth.commit()

        # 2) Verify PKCE S256 code_verifier + device install_id match the originating request
        if not pkce_matches(body.code_verifier, txn.code_challenge):
            audit.record(self._db, "pkce_mismatch", request=request, user_id=row.user_id)
            await self._auth.commit()
            raise ApiError(400, "invalid_grant", "PKCE verification failed. Start signing in again.")
        if sha256_hex(body.device.install_id) != txn.device_install_hash:
            audit.record(self._db, "device_mismatch", request=request, user_id=row.user_id)
            await self._auth.commit()
            raise ApiError(400, "invalid_grant", "This code was issued to a different device.")

        user = await self._users.get_by_id(row.user_id)
        assert user is not None
        ensure_usable(user)
        # 3) Upsert Device & create UserSession + RefreshToken under user's plan limit (Free=2, Pro=5)
        device = await self._sessions.upsert_device(
            user,
            DeviceInfo(body.device.install_id, body.device.name, body.device.os, body.device.editor, body.device.version),
        )
        # User starts on Free by default — 90-day trial is opt-in via POST /v1/trials/activate
        ent = await self._entitlements.effective(user, device_install_hash=device.install_hash)
        session, refresh = await self._sessions.create_session(
            user, device, device_limit=int(ent.limits.get("active_devices", 2)), request=request
        )
        row.session_id = session.id
        audit.record(self._db, "sign_in", request=request, user_id=user.id, detail={"provider": txn.provider, "client": txn.client_kind})
        await self._auth.commit()
        return TokenResponse(
            access_token=issue_access_token(
                self._keys,
                self._settings,
                user_public_id=user.public_id,
                session_public_id=session.public_id,
                device_public_id=device.public_id,
            ),
            refresh_token=refresh,
            expires_in=self._settings.access_token_ttl,
            session_id=session.public_id,
            device_id=device.public_id,
            user=user_view(user),
        )

    async def refresh(self, body: RefreshRequest, request: Request) -> TokenResponse:
        # Rotate refresh token and issue fresh 15m JWT (keeps client logged in transparently)
        session, fresh = await self._sessions.rotate_refresh_token(body.refresh_token, body.device_id, request)
        user = await self._users.get_by_id(session.user_id)
        device = await self._sessions.get_device_by_id(session.device_id)
        assert user is not None and device is not None
        await self._auth.commit()
        return TokenResponse(
            access_token=issue_access_token(
                self._keys,
                self._settings,
                user_public_id=user.public_id,
                session_public_id=session.public_id,
                device_public_id=device.public_id,
            ),
            refresh_token=fresh,
            expires_in=self._settings.access_token_ttl,
            session_id=session.public_id,
            device_id=device.public_id,
            user=user_view(user),
        )

    async def logout(self, session_id: int, user_id: int, request: Request) -> None:
        # Revoke current session row so both access & refresh tokens stop working immediately
        session = await self._sessions.get_session_by_id(session_id)
        assert session is not None
        await self._sessions.revoke_session(session, "logout")
        audit.record(self._db, "logout", request=request, user_id=user_id)
        await self._auth.commit()

    async def revoke(self, body: RevokeRequest, request: Request) -> None:
        # Unauthenticated-by-JWT revocation via refresh_token (handles expired-JWT logout & reinstall reset)
        await self._sessions.revoke_by_refresh_token(body.refresh_token, body.device_id, body.reason, request)

    async def logout_all(self, user_id: int, request: Request) -> None:
        await self._sessions.revoke_user_sessions(user_id, "logout_all")
        audit.record(self._db, "logout_all", request=request, user_id=user_id)
        await self._auth.commit()

    async def logout_others(self, user_id: int, keep_session_id: int, request: Request) -> None:
        await self._sessions.revoke_user_sessions(user_id, "logout_others", keep_session_id=keep_session_id)
        audit.record(self._db, "logout_others", request=request, user_id=user_id)
        await self._auth.commit()

    async def me(self, user: User, device: Device) -> dict[str, Any]:
        # Returns user identity, current plan/trial eligibility, and authoritative server UTC clock
        identities = await self._users.list_identities(user.id)
        ent = await self._entitlements.effective(user, device_install_hash=device.install_hash)
        return {
            "user": user_view(user, identities),
            "plan": ent.plan,
            "status": ent.status,
            "trial_eligible": ent.trial_eligible,
            "trial_ends_at": ent.trial_ends_at.isoformat() + "Z" if ent.trial_ends_at else None,
            "server_time": utcnow().isoformat() + "Z",
        }
```

</details>

### 4.3 Billing, Packages, Renewals & Admin Plan Management (`app/domain/billing/`, `app/domain/admin/`)

<details>
<summary>Expand BillingRepository, BillingService (Checkout, Renew, Cancel/Resume, Webhooks), and AdminService</summary>

```python
# ─── app/domain/billing/repository.py ───────────────────────────────────────
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entitlement import BillingPackage, PaymentTransaction, Plan, Subscription
from app.models.user import User


class BillingRepository:
    """Persistence layer for purchasable packages, user subscriptions, and payment invoices."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db                                      # AsyncSession injected via DbSession Depends

    async def list_packages(self, *, active_only: bool = True) -> list[tuple[BillingPackage, Plan]]:
        # Joins Plan so UI always gets package pricing alongside its underlying plan code ("pro", "team")
        stmt = select(BillingPackage, Plan).join(Plan, BillingPackage.plan_id == Plan.id).order_by(BillingPackage.sort)
        if active_only:
            stmt = stmt.where(BillingPackage.is_active.is_(True), Plan.status == "active")
        return list((await self._db.execute(stmt)).all())  # type: ignore[arg-type]

    async def get_package_by_code(self, code: str) -> BillingPackage | None:
        return (await self._db.execute(select(BillingPackage).where(BillingPackage.code == code))).scalar_one_or_none()

    async def get_package_by_id(self, package_id: int) -> BillingPackage | None:
        return await self._db.get(BillingPackage, package_id)

    async def get_latest_subscription(self, user_id: int) -> Subscription | None:
        # Most recent subscription row (active, canceled-until-period-end, or past_due)
        return (
            await self._db.execute(
                select(Subscription).where(Subscription.user_id == user_id).order_by(Subscription.updated_at.desc(), Subscription.id.desc()).limit(1)
            )
        ).scalar_one_or_none()

    async def get_subscription_by_id(self, subscription_id: int) -> Subscription | None:
        return await self._db.get(Subscription, subscription_id)

    async def get_subscription_by_provider_id(self, provider_sub_id: str) -> Subscription | None:
        return (
            await self._db.execute(select(Subscription).where(Subscription.provider_subscription_id == provider_sub_id))
        ).scalar_one_or_none()

    async def get_payment_by_public_id(self, public_id: str) -> PaymentTransaction | None:
        return (
            await self._db.execute(select(PaymentTransaction).where(PaymentTransaction.public_id == public_id))
        ).scalar_one_or_none()

    async def get_payment_by_provider_id(self, provider_payment_id: str) -> PaymentTransaction | None:
        return (
            await self._db.execute(select(PaymentTransaction).where(PaymentTransaction.provider_payment_id == provider_payment_id))
        ).scalar_one_or_none()

    async def list_user_payments(self, user_id: int, limit: int = 25) -> list[PaymentTransaction]:
        # Recent bills/invoices shown on logged-in user's /billing page & /v1/billing/summary
        return list(
            (
                await self._db.execute(
                    select(PaymentTransaction)
                    .where(PaymentTransaction.user_id == user_id)
                    .order_by(PaymentTransaction.created_at.desc(), PaymentTransaction.id.desc())
                    .limit(limit)
                )
            ).scalars()
        )

    async def list_recent_payments(self, limit: int = 50) -> list[tuple[PaymentTransaction, User]]:
        # Admin revenue/payment ledger joined with user email
        res = await self._db.execute(
            select(PaymentTransaction, User)
            .join(User, PaymentTransaction.user_id == User.id)
            .order_by(PaymentTransaction.created_at.desc(), PaymentTransaction.id.desc())
            .limit(limit)
        )
        return list(res.all())  # type: ignore[arg-type]

    def add(self, obj: BillingPackage | Subscription | PaymentTransaction) -> None:
        self._db.add(obj)

    async def flush(self) -> None:
        await self._db.flush()

    async def commit(self) -> None:
        await self._db.commit()
```

```python
# ─── app/domain/billing/service.py ──────────────────────────────────────────
from __future__ import annotations

import hashlib
import hmac
import json
import time
from datetime import datetime, timedelta
from typing import Any

import httpx
from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import audit
from app.core.config import Settings
from app.core.database import utcnow
from app.core.errors import ApiError
from app.domain.entitlements.repository import EntitlementRepository
from app.domain.entitlements.service import EntitlementService
from app.domain.users.repository import UserRepository
from app.models.entitlement import BillingPackage, PaymentTransaction, Subscription
from app.models.user import User

from .repository import BillingRepository


def _package_days(pkg: BillingPackage) -> int:
    # Converts package interval into period days used when extending/granting access
    base = 365 if pkg.interval == "year" else 30
    return base * max(1, pkg.interval_count)


def verify_stripe_signature(raw_body: bytes, sig_header: str, secret: str) -> None:
    """Verifies Stripe `Stripe-Signature: t=...,v1=...` HMAC-SHA256 in constant time."""
    parts: dict[str, list[str]] = {}
    for item in sig_header.split(","):
        k, _, v = item.strip().partition("=")
        if k and v:
            parts.setdefault(k, []).append(v)
    ts_list, v1_list = parts.get("t"), parts.get("v1")
    if not ts_list or not v1_list or not ts_list[0].isdigit():
        raise ApiError(400, "invalid_signature", "Missing webhook timestamp or signature.")
    ts = int(ts_list[0])
    if abs(int(time.time()) - ts) > 300:                    # Reject replayed webhooks older than 5 minutes
        raise ApiError(400, "invalid_signature", "Webhook signature timestamp expired.")
    signed_payload = f"{ts}.".encode("ascii") + raw_body
    expected = hmac.new(secret.encode("utf-8"), signed_payload, hashlib.sha256).hexdigest()
    if not any(hmac.compare_digest(expected, cand) for cand in v1_list):
        raise ApiError(400, "invalid_signature", "Invalid webhook signature.")


class BillingService:
    """Handles user package selection, Stripe checkout, renewals, cancel/resume, and invoices."""

    def __init__(
        self,
        *,
        repo: BillingRepository,
        entitlements: EntitlementService,
        entitlement_repo: EntitlementRepository,
        users: UserRepository,
        settings: Settings,
        http: httpx.AsyncClient,
        db: AsyncSession,
    ) -> None:
        self._repo = repo
        self._entitlements = entitlements
        self._entitlement_repo = entitlement_repo
        self._users = users
        self._settings = settings
        self._http = http
        self._db = db

    async def list_packages(self) -> list[dict[str, Any]]:
        rows = await self._repo.list_packages(active_only=True)
        return [
            {
                "code": pkg.code,
                "plan_code": plan.code,
                "plan_name": plan.name,
                "name": pkg.name,
                "interval": pkg.interval,
                "interval_count": pkg.interval_count,
                "price_cents": pkg.price_cents,
                "price_display": f"${pkg.price_cents / 100:.2f}",
                "currency": pkg.currency,
                "badge": pkg.badge,
            }
            for pkg, plan in rows
        ]

    async def billing_summary(self, user: User, *, device_install_hash: str | None = None) -> dict[str, Any]:
        # Combines live entitlement, current subscription/package, payment bills & renewal controls
        ent = await self._entitlements.effective(user, device_install_hash=device_install_hash)
        sub = await self._repo.get_latest_subscription(user.id)
        pkg = await self._repo.get_package_by_id(sub.package_id) if sub and sub.package_id else None
        payments = await self._repo.list_user_payments(user.id)
        packages = await self.list_packages()

        sub_view: dict[str, Any] | None = None
        if sub is not None:
            sub_view = {
                "id": sub.id,
                "status": sub.status,
                "provider": sub.provider,
                "package_code": pkg.code if pkg else None,
                "package_name": pkg.name if pkg else None,
                "cancel_at_period_end": sub.cancel_at_period_end,
                "current_period_end": sub.current_period_end.isoformat() + "Z" if sub.current_period_end else None,
                "has_portal": bool(sub.provider == "stripe" and sub.provider_customer_id and self._settings.stripe_secret_key),
            }

        return {
            "plan": ent.plan,
            "status": ent.status,
            "trial_eligible": ent.trial_eligible,
            "trial_ends_at": ent.trial_ends_at.isoformat() + "Z" if ent.trial_ends_at else None,
            "subscription": sub_view,
            "packages": packages,
            "payments": [
                {
                    "id": p.public_id,
                    "kind": p.kind,
                    "provider": p.provider,
                    "amount_cents": p.amount_cents,
                    "amount_display": f"${p.amount_cents / 100:.2f}",
                    "currency": p.currency,
                    "status": p.status,
                    "description": p.description,
                    "receipt_url": p.receipt_url,
                    "paid_at": p.paid_at.isoformat() + "Z" if p.paid_at else None,
                    "created_at": p.created_at.isoformat() + "Z",
                }
                for p in payments
            ],
        }

    async def start_checkout(self, user: User, package_code: str, request: Request | None = None) -> str:
        # Starts paid Checkout (or local dev confirmation flow when Stripe isn't configured)
        pkg = await self._repo.get_package_by_code(package_code)
        if pkg is None or not pkg.is_active:
            raise ApiError(404, "package_not_found", "Selected billing package is unavailable.")

        existing_sub = await self._repo.get_latest_subscription(user.id)
        kind = "initial" if existing_sub is None else ("switch" if existing_sub.package_id != pkg.id else "renewal")
        tx = PaymentTransaction(
            user_id=user.id,
            subscription_id=existing_sub.id if existing_sub else None,
            package_id=pkg.id,
            kind=kind,
            provider="stripe" if self._settings.stripe_secret_key else "manual",
            amount_cents=pkg.price_cents,
            currency=pkg.currency,
            status="pending",
            description=f"QuickDB {pkg.name} ({kind})",
        )
        self._repo.add(tx)
        await self._repo.flush()

        if self._settings.stripe_secret_key:
            # Create real Stripe Checkout Session via REST API (no extra SDK dependency needed)
            form: dict[str, str] = {
                "mode": "subscription",
                "client_reference_id": user.public_id,
                "success_url": f"{self._settings.public_base_url}/billing?msg=payment_success",
                "cancel_url": f"{self._settings.public_base_url}/billing?error=checkout_canceled",
                "metadata[tx_public_id]": tx.public_id,
                "metadata[package_code]": pkg.code,
                "subscription_data[metadata][user_public_id]": user.public_id,
                "subscription_data[metadata][package_code]": pkg.code,
                "line_items[0][quantity]": "1",
            }
            if user.email:
                form["customer_email"] = user.email
            if pkg.provider_price_id:
                form["line_items[0][price]"] = pkg.provider_price_id
            else:
                # Dynamic price definition when admin configured price_cents without pre-creating Stripe Price ID
                form["line_items[0][price_data][currency]"] = pkg.currency.lower()
                form["line_items[0][price_data][unit_amount]"] = str(pkg.price_cents)
                form["line_items[0][price_data][product_data][name]"] = f"QuickDB {pkg.name}"
                form["line_items[0][price_data][recurring][interval]"] = pkg.interval
                form["line_items[0][price_data][recurring][interval_count]"] = str(pkg.interval_count)

            res = await self._http.post(
                "https://api.stripe.com/v1/checkout/sessions",
                data=form,
                headers={"Authorization": f"Bearer {self._settings.stripe_secret_key}"},
                timeout=10.0,
            )
            if res.status_code >= 400 or not res.json().get("url"):
                raise ApiError(502, "payment_gateway_error", "Could not initialize payment checkout. Try again.")
            audit.record(self._db, "checkout_started", request=request, user_id=user.id, detail={"package": pkg.code, "kind": kind})
            await self._repo.commit()
            return str(res.json()["url"])

        if self._settings.is_production:
            raise ApiError(503, "billing_not_configured", "Payment provider is not configured in production.")

        # Local dev fallback lets developers verify purchase/renewal/invoice UI end-to-end
        audit.record(self._db, "checkout_dev_started", request=request, user_id=user.id, detail={"package": pkg.code})
        await self._repo.commit()
        return f"/billing/dev-complete?tx={tx.public_id}"

    async def complete_dev_checkout(self, user: User, tx_public_id: str, request: Request | None = None) -> None:
        # Marks pending dev transaction paid and activates/renews Subscription (blocked in production!)
        if self._settings.is_production or self._settings.stripe_secret_key:
            raise ApiError(403, "forbidden", "Direct dev checkout completion is disabled when Stripe or production is enabled.")
        tx = await self._repo.get_payment_by_public_id(tx_public_id)
        if tx is None or tx.user_id != user.id or tx.status != "pending" or tx.package_id is None:
            raise ApiError(404, "not_found", "Pending checkout transaction not found.")
        pkg = await self._repo.get_package_by_id(tx.package_id)
        if pkg is None:
            raise ApiError(404, "package_not_found", "Package no longer exists.")

        sub = await self._apply_paid_package(user.id, pkg, provider="manual", customer_id=None, provider_sub_id=None, period_end=None)
        tx.subscription_id = sub.id
        tx.status = "paid"
        tx.paid_at = utcnow()
        audit.record(self._db, "dev_payment_paid", request=request, user_id=user.id, detail={"package": pkg.code})
        await self._repo.commit()

    async def _apply_paid_package(
        self,
        user_id: int,
        pkg: BillingPackage,
        *,
        provider: str,
        customer_id: str | None,
        provider_sub_id: str | None,
        period_end: datetime | None,
    ) -> Subscription:
        now = utcnow()
        sub = (await self._repo.get_subscription_by_provider_id(provider_sub_id)) if provider_sub_id else None
        if sub is None:
            sub = await self._repo.get_latest_subscription(user_id)
        # Stack renewal days onto existing future expiry when renewing early; otherwise start from `now`
        base = sub.current_period_end if (sub and sub.current_period_end and sub.current_period_end > now) else now
        new_end = period_end or (base + timedelta(days=_package_days(pkg)))

        if sub is None:
            sub = Subscription(user_id=user_id, plan_id=pkg.plan_id, package_id=pkg.id, status="active", provider=provider)
            self._repo.add(sub)
        sub.plan_id = pkg.plan_id
        sub.package_id = pkg.id
        sub.status = "active"
        sub.provider = provider
        if customer_id:
            sub.provider_customer_id = customer_id
        if provider_sub_id:
            sub.provider_subscription_id = provider_sub_id
        sub.current_period_end = new_end
        sub.cancel_at_period_end = False
        await self._repo.flush()
        return sub

    async def set_auto_renew(self, user: User, *, cancel_at_period_end: bool, request: Request | None = None) -> None:
        # Cancel stops auto-renewal while keeping paid Pro active through `current_period_end`; Resume re-enables it
        sub = await self._repo.get_latest_subscription(user.id)
        if sub is None or sub.status not in ("active", "trialing"):
            raise ApiError(404, "no_subscription", "No active subscription to update.")
        if sub.provider == "stripe" and sub.provider_subscription_id and self._settings.stripe_secret_key:
            res = await self._http.post(
                f"https://api.stripe.com/v1/subscriptions/{sub.provider_subscription_id}",
                data={"cancel_at_period_end": "true" if cancel_at_period_end else "false"},
                headers={"Authorization": f"Bearer {self._settings.stripe_secret_key}"},
                timeout=10.0,
            )
            if res.status_code >= 400:
                raise ApiError(502, "payment_gateway_error", "Could not update renewal setting with Stripe.")
        sub.cancel_at_period_end = cancel_at_period_end
        audit.record(self._db, "subscription_cancel_toggled", request=request, user_id=user.id, detail={"cancel_at_period_end": cancel_at_period_end})
        await self._repo.commit()

    async def create_portal_url(self, user: User) -> str:
        # Launches Stripe-hosted billing portal so customer can update cards & download PDF receipts
        sub = await self._repo.get_latest_subscription(user.id)
        if not sub or not sub.provider_customer_id or not self._settings.stripe_secret_key:
            raise ApiError(400, "portal_unavailable", "Stripe customer portal is unavailable for this subscription.")
        res = await self._http.post(
            "https://api.stripe.com/v1/billing_portal/sessions",
            data={"customer": sub.provider_customer_id, "return_url": f"{self._settings.public_base_url}/billing"},
            headers={"Authorization": f"Bearer {self._settings.stripe_secret_key}"},
            timeout=10.0,
        )
        if res.status_code >= 400 or not res.json().get("url"):
            raise ApiError(502, "payment_gateway_error", "Could not open Stripe customer portal.")
        return str(res.json()["url"])

    async def handle_stripe_webhook(self, raw_body: bytes, sig_header: str, request: Request | None = None) -> None:
        # Cryptographically verify Stripe webhook HMAC & apply payment/renewal idempotently
        if not self._settings.stripe_webhook_secret:
            raise ApiError(503, "webhook_unconfigured", "Stripe webhook secret not configured.")
        verify_stripe_signature(raw_body, sig_header, self._settings.stripe_webhook_secret)
        event = json.loads(raw_body.decode("utf-8"))
        event_id = str(event.get("id", ""))
        if await self._repo.get_payment_by_provider_id(event_id) is not None:
            return                                         # Already processed -> idempotent 200 OK

        etype = event.get("type")
        obj = event.get("data", {}).get("object", {})
        meta = obj.get("metadata") or {}

        if etype == "checkout.session.completed":
            tx = await self._repo.get_payment_by_public_id(str(meta.get("tx_public_id", "")))
            pkg = await self._repo.get_package_by_code(str(meta.get("package_code", "")))
            user_id = tx.user_id if tx else None
            if user_id and pkg:
                sub = await self._apply_paid_package(
                    user_id,
                    pkg,
                    provider="stripe",
                    customer_id=obj.get("customer"),
                    provider_sub_id=obj.get("subscription"),
                    period_end=None,
                )
                if tx is not None:
                    tx.subscription_id = sub.id
                    tx.provider_payment_id = event_id
                    tx.status = "paid"
                    tx.paid_at = utcnow()
                audit.record(self._db, "stripe_checkout_paid", request=request, user_id=user_id, detail={"package": pkg.code})
                await self._repo.commit()
        elif etype in ("invoice.payment_succeeded", "invoice.payment_failed"):
            sub_id = obj.get("subscription")
            sub = (await self._repo.get_subscription_by_provider_id(str(sub_id))) if sub_id else None
            if sub is not None:
                paid = etype == "invoice.payment_succeeded"
                sub.status = "active" if paid else "past_due"
                pkg = await self._repo.get_package_by_id(sub.package_id) if sub.package_id else None
                if paid and pkg is not None:
                    sub.current_period_end = utcnow() + timedelta(days=_package_days(pkg))
                self._repo.add(
                    PaymentTransaction(
                        user_id=sub.user_id,
                        subscription_id=sub.id,
                        package_id=sub.package_id,
                        kind="renewal",
                        provider="stripe",
                        provider_payment_id=event_id,
                        amount_cents=int(obj.get("amount_paid" if paid else "amount_due", 0)),
                        currency=str(obj.get("currency", "usd")).upper(),
                        status="paid" if paid else "failed",
                        description=f"Subscription renewal ({pkg.name if pkg else 'Pro'})",
                        receipt_url=obj.get("hosted_invoice_url"),
                        paid_at=utcnow() if paid else None,
                    )
                )
                audit.record(self._db, f"stripe_{etype}", request=request, user_id=sub.user_id)
                await self._repo.commit()
        elif etype == "customer.subscription.deleted":
            sub = await self._repo.get_subscription_by_provider_id(str(obj.get("id", "")))
            if sub is not None:
                sub.status = "canceled"
                sub.current_period_end = utcnow()
                audit.record(self._db, "stripe_subscription_deleted", request=request, user_id=sub.user_id)
                await self._repo.commit()
```

```python
# ─── app/domain/admin/service.py ────────────────────────────────────────────
from __future__ import annotations

from datetime import timedelta
from typing import Any

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import audit
from app.core.cache import Counter
from app.core.database import utcnow
from app.core.errors import ApiError
from app.domain.billing.repository import BillingRepository
from app.domain.entitlements.repository import EntitlementRepository
from app.domain.entitlements.service import EntitlementService
from app.domain.users.repository import UserRepository
from app.models.entitlement import BillingPackage, PaymentTransaction, Plan, PlanFeature, PlanLimit, Subscription
from app.models.user import User


class AdminService:
    """RBAC-protected service enabling admins to manage plans, packages, grants, and billing logs."""

    def __init__(
        self,
        *,
        entitlements_repo: EntitlementRepository,
        entitlements_service: EntitlementService,
        billing_repo: BillingRepository,
        users_repo: UserRepository,
        counter: Counter,
        db: AsyncSession,
    ) -> None:
        self._ent_repo = entitlements_repo
        self._ent_service = entitlements_service
        self._billing = billing_repo
        self._users = users_repo
        self._counter = counter
        self._db = db

    async def dashboard_catalog(self) -> dict[str, Any]:
        # Returns all plans, available features, device limits, and purchasable billing packages
        plans = await self._ent_repo.list_all_plans()
        all_features = await self._ent_repo.list_all_features()
        plan_views: list[dict[str, Any]] = []
        for p in plans:
            enabled = set(await self._ent_repo.list_plan_features(p.id))
            limits = await self._ent_repo.get_plan_limits(p.id)
            plan_views.append(
                {
                    "id": p.id,
                    "code": p.code,
                    "name": p.name,
                    "status": p.status,
                    "sort": p.sort,
                    "limits": limits,
                    "enabled_features": sorted(enabled),
                }
            )
        packages = [
            {
                "id": pkg.id,
                "code": pkg.code,
                "plan_code": plan.code,
                "name": pkg.name,
                "interval": pkg.interval,
                "interval_count": pkg.interval_count,
                "price_cents": pkg.price_cents,
                "currency": pkg.currency,
                "provider_price_id": pkg.provider_price_id,
                "badge": pkg.badge,
                "is_active": pkg.is_active,
                "sort": pkg.sort,
            }
            for pkg, plan in await self._billing.list_packages(active_only=False)
        ]
        return {
            "plans": plan_views,
            "all_features": sorted(all_features, key=lambda f: (f.tier, f.category, f.code)),
            "packages": packages,
        }

    async def save_plan(
        self,
        admin_user: User,
        *,
        code: str,
        name: str,
        status: str,
        sort: int,
        active_devices: int,
        enabled_features: list[str] | None,
        request: Request | None,
    ) -> Plan:
        # Admin creates or edits a Plan tier + active_devices limit + feature checklist
        plan = await self._ent_repo.get_plan_by_code(code.strip().lower())
        if plan is None:
            plan = Plan(code=code.strip().lower(), name=name.strip(), status=status, sort=sort)
            self._ent_repo.add(plan)
            await self._ent_repo.flush()
        else:
            plan.name, plan.status, plan.sort = name.strip(), status, sort

        limits = {r.limit_code: r for r in await self._ent_repo.list_plan_limit_rows(plan.id)}
        if "active_devices" in limits:
            limits["active_devices"].value = active_devices
        else:
            self._ent_repo.add(PlanLimit(plan_id=plan.id, limit_code="active_devices", value=active_devices))

        if enabled_features is not None:
            wanted = set(enabled_features)
            rows = {r.feature_code: r for r in await self._ent_repo.list_plan_feature_rows(plan.id)}
            valid_codes = {f.code for f in await self._ent_repo.list_all_features()}
            for fcode in wanted & valid_codes:
                if fcode in rows:
                    rows[fcode].enabled = True
                else:
                    self._ent_repo.add(PlanFeature(plan_id=plan.id, feature_code=fcode, enabled=True))
            for fcode, row in rows.items():
                if fcode not in wanted:
                    row.enabled = False

        audit.record(self._db, "admin_plan_saved", request=request, user_id=admin_user.id, detail={"plan": plan.code})
        await self._ent_repo.commit()
        # Overwrite Redis cache with None (1s TTL) so /v1/plans rebuilds immediately
        await self._counter.set_json("cache:v1:plans", None, 1)
        return plan

    async def save_package(
        self,
        admin_user: User,
        *,
        code: str,
        plan_code: str,
        name: str,
        interval: str,
        interval_count: int,
        price_cents: int,
        currency: str,
        provider_price_id: str | None,
        badge: str | None,
        is_active: bool,
        sort: int,
        request: Request | None,
    ) -> BillingPackage:
        # Admin creates/updates a monthly/yearly package (price, Stripe Price ID, visibility badge)
        plan = await self._ent_repo.get_plan_by_code(plan_code)
        if plan is None:
            raise ApiError(404, "plan_not_found", f"Plan {plan_code!r} does not exist.")
        pkg = await self._billing.get_package_by_code(code.strip().lower())
        if pkg is None:
            pkg = BillingPackage(
                code=code.strip().lower(),
                plan_id=plan.id,
                name=name.strip(),
                interval=interval,
                interval_count=interval_count,
                price_cents=price_cents,
                currency=currency.upper(),
                provider_price_id=provider_price_id or None,
                badge=badge or None,
                is_active=is_active,
                sort=sort,
            )
            self._billing.add(pkg)
        else:
            pkg.plan_id = plan.id
            pkg.name = name.strip()
            pkg.interval = interval
            pkg.interval_count = interval_count
            pkg.price_cents = price_cents
            pkg.currency = currency.upper()
            pkg.provider_price_id = provider_price_id or None
            pkg.badge = badge or None
            pkg.is_active = is_active
            pkg.sort = sort
        audit.record(self._db, "admin_package_saved", request=request, user_id=admin_user.id, detail={"package": pkg.code})
        await self._billing.commit()
        return pkg

    async def list_users_overview(self, query: str = "") -> list[dict[str, Any]]:
        users = await self._users.search(query, limit=50)
        out: list[dict[str, Any]] = []
        for u in users:
            ent = await self._ent_service.effective(u)
            sub = await self._billing.get_latest_subscription(u.id)
            out.append(
                {
                    "id": u.public_id,
                    "email": u.email,
                    "name": u.display_name,
                    "role": u.role,
                    "status": u.status,
                    "effective_plan": ent.plan,
                    "effective_status": ent.status,
                    "subscription_id": sub.id if sub else None,
                    "subscription_end": sub.current_period_end.isoformat() + "Z" if sub and sub.current_period_end else None,
                }
            )
        return out

    async def grant_or_renew_user(
        self,
        admin_user: User,
        *,
        user_public_id: str,
        plan_code: str,
        days: int,
        request: Request | None,
    ) -> Subscription:
        # Admin manually grants or renews a user's plan for N days with full invoice/audit trail
        target = await self._users.get_by_public_id(user_public_id)
        if target is None:
            raise ApiError(404, "user_not_found", "Target user not found.")
        plan = await self._ent_repo.get_plan_by_code(plan_code)
        if plan is None:
            raise ApiError(404, "plan_not_found", "Target plan not found.")

        now = utcnow()
        sub = await self._billing.get_latest_subscription(target.id)
        base = sub.current_period_end if (sub and sub.current_period_end and sub.current_period_end > now) else now
        new_end = base + timedelta(days=days)
        if sub is None:
            sub = Subscription(user_id=target.id, plan_id=plan.id, status="active", provider="manual")
            self._billing.add(sub)
        sub.plan_id = plan.id
        sub.status = "active"
        sub.provider = "manual"
        sub.cancel_at_period_end = False
        sub.current_period_end = new_end
        await self._billing.flush()

        self._billing.add(
            PaymentTransaction(
                user_id=target.id,
                subscription_id=sub.id,
                kind="manual_grant",
                provider="manual",
                amount_cents=0,
                currency="USD",
                status="paid",
                description=f"Admin granted {plan.name} for {days}d by {admin_user.email or admin_user.public_id}",
                paid_at=now,
            )
        )
        audit.record(
            self._db,
            "admin_plan_granted",
            request=request,
            user_id=admin_user.id,
            detail={"target_user": target.public_id, "plan": plan.code, "days": days},
        )
        await self._billing.commit()
        return sub

    async def revoke_subscription(self, admin_user: User, subscription_id: int, request: Request | None) -> None:
        sub = await self._billing.get_subscription_by_id(subscription_id)
        if sub is None:
            raise ApiError(404, "not_found", "Subscription not found.")
        sub.status = "canceled"
        sub.current_period_end = utcnow()
        audit.record(self._db, "admin_subscription_revoked", request=request, user_id=admin_user.id, detail={"subscription_id": subscription_id})
        await self._billing.commit()

    async def recent_payments(self, limit: int = 40) -> list[dict[str, Any]]:
        return [
            {
                "id": p.public_id,
                "user_email": u.email or u.public_id,
                "kind": p.kind,
                "provider": p.provider,
                "amount_display": f"${p.amount_cents / 100:.2f}",
                "currency": p.currency,
                "status": p.status,
                "description": p.description,
                "created_at": p.created_at.isoformat() + "Z",
            }
            for p, u in await self._billing.list_recent_payments(limit=limit)
        ]
```

</details>

---

## Step 5 — DI Providers, Schemas, Routers, Browser Return Page, `main.py` & CLI

### 5.1 `backend/app/core/dependencies.py` (FastAPI `Depends`-Wise DI Hub)

Every layer resolves top-down strictly through FastAPI `Depends(...)`:
`AppContext` -> `DbSession` / `SettingsDep` / `TemplatesDep` -> `*RepoDep` -> `*ServiceDep` -> Auth / WebAuth / CSRF / Plan / RateLimit guards -> Routers.

```python
# ─── app/core/dependencies.py ───────────────────────────────────────────────
"""FastAPI dependency injection: context, DB session, repositories, services, auth, web SSR, CSRF, rate limits."""

from __future__ import annotations

import hmac
from collections.abc import AsyncIterator, Callable, Coroutine
from dataclasses import dataclass
from typing import Annotated, Any, Literal

import httpx
from fastapi import Depends, Form, Header, Request
from fastapi.templating import Jinja2Templates
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import Counter
from app.core.config import Settings
from app.core.database import Database, utcnow
from app.core.errors import ApiError
from app.core.providers import GoogleKeys
from app.core.security import KeyRing, TokenError, verify_access_token, verify_web_token
from app.domain.admin.service import AdminService
from app.domain.auth.repository import AuthRepository
from app.domain.auth.service import AuthService
from app.domain.billing.repository import BillingRepository
from app.domain.billing.service import BillingService
from app.domain.entitlements.repository import EntitlementRepository
from app.domain.entitlements.service import EntitlementService
from app.domain.sessions.repository import SessionRepository
from app.domain.sessions.service import SessionService, session_is_active
from app.domain.users.repository import UserRepository
from app.domain.users.service import UserService
from app.models.session import Device, UserSession
from app.models.user import User

WEB_SESSION_COOKIE = "qdb_web_session"
WEB_PKCE_COOKIE = "qdb_web_pkce"
CSRF_COOKIE = "qdb_csrf"


@dataclass
class AppContext:
    settings: Settings
    db: Database
    keys: KeyRing
    counter: Counter
    http: httpx.AsyncClient
    google_keys: GoogleKeys
    templates: Jinja2Templates


def get_app_context(request: Request) -> AppContext:
    return request.app.state.ctx


ContextDep = Annotated[AppContext, Depends(get_app_context)]


def get_settings_dep(context: ContextDep) -> Settings:
    return context.settings


def get_counter_dep(context: ContextDep) -> Counter:
    return context.counter


def get_templates_dep(context: ContextDep) -> Jinja2Templates:
    return context.templates


SettingsDep = Annotated[Settings, Depends(get_settings_dep)]
CounterDep = Annotated[Counter, Depends(get_counter_dep)]
TemplatesDep = Annotated[Jinja2Templates, Depends(get_templates_dep)]


async def db_session(context: ContextDep) -> AsyncIterator[AsyncSession]:
    async with context.db.sessionmaker() as session:
        yield session


DbSession = Annotated[AsyncSession, Depends(db_session)]


# ── Repositories (Depends on DbSession) ─────────────────────────────────────
def get_user_repository(db: DbSession) -> UserRepository:
    return UserRepository(db)


def get_session_repository(db: DbSession) -> SessionRepository:
    return SessionRepository(db)


def get_auth_repository(db: DbSession) -> AuthRepository:
    return AuthRepository(db)


def get_entitlement_repository(db: DbSession) -> EntitlementRepository:
    return EntitlementRepository(db)


def get_billing_repository(db: DbSession) -> BillingRepository:
    return BillingRepository(db)


UserRepoDep = Annotated[UserRepository, Depends(get_user_repository)]
SessionRepoDep = Annotated[SessionRepository, Depends(get_session_repository)]
AuthRepoDep = Annotated[AuthRepository, Depends(get_auth_repository)]
EntitlementRepoDep = Annotated[EntitlementRepository, Depends(get_entitlement_repository)]
BillingRepoDep = Annotated[BillingRepository, Depends(get_billing_repository)]


# ── Domain Services (Depends on Repositories) ───────────────────────────────
def get_user_service(repo: UserRepoDep, db: DbSession) -> UserService:
    return UserService(repo, db)


def get_session_service(sessions: SessionRepoDep, users: UserRepoDep, settings: SettingsDep, db: DbSession) -> SessionService:
    return SessionService(sessions, users, settings, db)


def get_entitlement_service(repo: EntitlementRepoDep, db: DbSession) -> EntitlementService:
    return EntitlementService(repo, db)


UserServiceDep = Annotated[UserService, Depends(get_user_service)]
SessionServiceDep = Annotated[SessionService, Depends(get_session_service)]
EntitlementServiceDep = Annotated[EntitlementService, Depends(get_entitlement_service)]


def get_auth_service(
    auth_repo: AuthRepoDep,
    user_service: UserServiceDep,
    session_service: SessionServiceDep,
    entitlement_service: EntitlementServiceDep,
    context: ContextDep,
    db: DbSession,
) -> AuthService:
    return AuthService(
        auth_repo=auth_repo,
        user_service=user_service,
        session_service=session_service,
        entitlement_service=entitlement_service,
        settings=context.settings,
        keys=context.keys,
        http=context.http,
        google_keys=context.google_keys,
        db=db,
    )


def get_billing_service(
    repo: BillingRepoDep,
    entitlements: EntitlementServiceDep,
    entitlement_repo: EntitlementRepoDep,
    users: UserRepoDep,
    context: ContextDep,
    db: DbSession,
) -> BillingService:
    return BillingService(
        repo=repo,
        entitlements=entitlements,
        entitlement_repo=entitlement_repo,
        users=users,
        settings=context.settings,
        http=context.http,
        db=db,
    )


def get_admin_service(
    entitlement_repo: EntitlementRepoDep,
    entitlement_service: EntitlementServiceDep,
    billing_repo: BillingRepoDep,
    users: UserRepoDep,
    counter: CounterDep,
    db: DbSession,
) -> AdminService:
    return AdminService(
        entitlements_repo=entitlement_repo,
        entitlements_service=entitlement_service,
        billing_repo=billing_repo,
        users_repo=users,
        counter=counter,
        db=db,
    )


AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]
BillingServiceDep = Annotated[BillingService, Depends(get_billing_service)]
AdminServiceDep = Annotated[AdminService, Depends(get_admin_service)]


# ── Auth & Web Session Guards (Depends on Repositories) ─────────────────────
@dataclass
class AuthContext:
    user: User
    session: UserSession
    device: Device


@dataclass
class WebAuthContext(AuthContext):
    csrf_token: str


async def _resolve_active_auth(
    claims: dict[str, Any],
    request: Request,
    sessions: SessionRepository,
    users: UserRepository,
) -> AuthContext:
    # Shared verification helper for both IDE Bearer JWTs and SSR HttpOnly web session cookies
    session = await sessions.get_session_by_public_id(str(claims["sid"]))
    if session is None:
        raise ApiError(401, "session_revoked", "This session was signed out.")
    user = await users.get_by_id(session.user_id)
    device = await sessions.get_device_by_id(session.device_id)
    # Cross-check JWT `sub` + `did` against DB rows so forged/mismatched claims always fail
    if user is None or device is None or user.public_id != claims["sub"] or device.public_id != claims["did"]:
        raise ApiError(401, "invalid_token", "Token does not match its session.")
    now = utcnow()
    if session.revoked_at is not None:
        raise ApiError(401, "session_revoked", "This session was signed out.")
    if not session_is_active(session, now):
        raise ApiError(401, "session_expired", "This session expired. Sign in again.")
    if user.status == "suspended":
        raise ApiError(403, "suspended", "This account is suspended. Contact support to restore access.")
    if user.status != "active":
        raise ApiError(403, "account_closed", "This account is closed.")
    request.state.user_id = user.id                         # Stash internal user_id for logging/auditing
    return AuthContext(user=user, session=session, device=device)


async def current_auth(
    request: Request,
    context: ContextDep,
    sessions: SessionRepoDep,
    users: UserRepoDep,
) -> AuthContext:
    # FastAPI Depends guard enforcing `Authorization: Bearer <access_jwt>` on `/v1/*` routes
    header = request.headers.get("authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise ApiError(401, "invalid_token", "Sign in to QuickDB.", headers={"WWW-Authenticate": "Bearer"})
    try:
        claims = verify_access_token(context.keys, context.settings, token.strip())
    except TokenError as exc:
        raise ApiError(401, exc.code, str(exc), headers={"WWW-Authenticate": "Bearer"}) from exc
    return await _resolve_active_auth(claims, request, sessions, users)


async def optional_web_auth(
    request: Request,
    context: ContextDep,
    sessions: SessionRepoDep,
    users: UserRepoDep,
) -> WebAuthContext | None:
    # FastAPI Depends resolving signed `qdb_web_session` cookie (returns None when logged out)
    cookie = request.cookies.get(WEB_SESSION_COOKIE)
    if not cookie:
        return None
    try:
        claims = verify_web_token(context.keys, context.settings, cookie)
        base = await _resolve_active_auth(claims, request, sessions, users)
    except (TokenError, ApiError):
        return None
    return WebAuthContext(
        user=base.user,
        session=base.session,
        device=base.device,
        csrf_token=str(claims["csrf"]),
    )


async def current_web_auth(web_auth: Annotated[WebAuthContext | None, Depends(optional_web_auth)]) -> WebAuthContext:
    # Strict SSR Depends guard rejecting anonymous web requests on protected portal routes
    if web_auth is None:
        raise ApiError(401, "web_login_required", "Please sign in via QuickDB web portal.")
    return web_auth


async def current_admin_auth(auth: Annotated[AuthContext, Depends(current_auth)]) -> AuthContext:
    # RBAC Depends guard for `/v1/admin/*` API endpoints
    if auth.user.role not in ("admin", "root"):
        raise ApiError(403, "admin_required", "Administrator privileges required.")
    return auth


async def current_web_admin_auth(web_auth: Annotated[WebAuthContext, Depends(current_web_auth)]) -> WebAuthContext:
    # RBAC Depends guard for `/admin/*` SSR pages (paired with VerifyCsrfDep on POSTs)
    if web_auth.user.role not in ("admin", "root"):
        raise ApiError(403, "admin_required", "Administrator privileges required.")
    return web_auth


CurrentAuth = Annotated[AuthContext, Depends(current_auth)]
OptionalWebAuth = Annotated[WebAuthContext | None, Depends(optional_web_auth)]
CurrentWebAuth = Annotated[WebAuthContext, Depends(current_web_auth)]
CurrentAdminAuth = Annotated[AuthContext, Depends(current_admin_auth)]
CurrentWebAdminAuth = Annotated[WebAuthContext, Depends(current_web_admin_auth)]


# ── CSRF, Rate Limit & Plan Guards (Depends Factories) ──────────────────────
async def verify_csrf(
    request: Request,
    csrf_token: Annotated[str | None, Form()] = None,
    x_csrf_token: Annotated[str | None, Header(alias="X-CSRF-Token")] = None,
) -> None:
    # Double-submit CSRF guard: compares HttpOnly `qdb_csrf` cookie against submitted form/header token
    cookie_csrf = request.cookies.get(CSRF_COOKIE)
    submitted = x_csrf_token or csrf_token
    if not cookie_csrf or not submitted or not hmac.compare_digest(cookie_csrf, submitted):
        raise ApiError(403, "csrf_failed", "Form security token missing or expired. Reload and try again.")


VerifyCsrfDep = Annotated[None, Depends(verify_csrf)]


async def enforce_rate(counter: Counter, bucket: str, subject: str, per_minute: int) -> None:
    # Increments Redis sliding/fixed 60s bucket and raises HTTP 429 + Retry-After when exceeded
    count = await counter.hit(f"rate:{bucket}:{subject}", 60)
    if count > per_minute:
        raise ApiError(429, "rate_limited", "Too many requests. Try again in a minute.", headers={"Retry-After": "60"})


def ip_rate_limit(bucket: str, per_minute: int | None = None) -> Callable[..., Coroutine[Any, Any, None]]:
    # Parameterized Depends factory for pre-auth routes keyed by trusted client IP
    async def _limit(request: Request, context: ContextDep, counter: CounterDep) -> None:
        limit = per_minute if per_minute is not None else context.settings.rate_limit_auth_per_minute
        subject = str(getattr(request.state, "client_ip", None) or "unknown")
        await enforce_rate(counter, bucket, subject, limit)

    return _limit


def auth_scoped_rate_limit(
    bucket: str,
    per_minute: int | None = None,
    *,
    by: Literal["user", "session"] = "user",
) -> Callable[..., Coroutine[Any, Any, AuthContext]]:
    # Chained Depends factory: authenticates first via CurrentAuth, then rate-limits by user/session UUID
    async def _limit(auth: CurrentAuth, context: ContextDep, counter: CounterDep) -> AuthContext:
        limit = per_minute if per_minute is not None else context.settings.rate_limit_lease_per_minute
        subject = auth.user.public_id if by == "user" else auth.session.public_id
        await enforce_rate(counter, bucket, subject, limit)
        return auth

    return _limit


auth_rate_limit = ip_rate_limit("auth")                     # Reusable auth IP limiter
LeaseAuth = Annotated[AuthContext, Depends(auth_scoped_rate_limit("lease", by="session"))]
TrialAuth = Annotated[AuthContext, Depends(auth_scoped_rate_limit("trial", per_minute=10, by="user"))]


def require_plan(minimum: Literal["free", "pro"]) -> Callable[..., Coroutine[Any, Any, AuthContext]]:
    # Reusable Depends guard protecting server-side Pro endpoints via live EntitlementService
    async def _check(auth: CurrentAuth, entitlements: EntitlementServiceDep) -> AuthContext:
        if minimum == "pro":
            ent = await entitlements.effective(auth.user, device_install_hash=auth.device.install_hash)
            if ent.plan != "pro":
                raise ApiError(403, "pro_required", "Upgrade to Pro or activate your 90-day trial to access this feature.")
        return auth

    return _check


RequireProDep = Annotated[AuthContext, Depends(require_plan("pro"))]
```

### 5.2 Schemas & Routers (`app/api/v1/`)

<details>
<summary>Expand schemas (auth.py, access.py) and routers (auth.py, access.py)</summary>

```python
# ─── app/api/v1/schemas/auth.py ─────────────────────────────────────────────
from __future__ import annotations

from typing import Annotated, Any, Literal
from pydantic import BaseModel, Field

Provider = Literal["github", "google"]                      # Allowed OAuth providers
Opaque = Annotated[str, Field(min_length=16, max_length=128, pattern=r"^[A-Za-z0-9_-]+$")]
ShortText = Annotated[str, Field(max_length=120)]


class ClientInfo(BaseModel):
    kind: Annotated[str, Field(max_length=32, pattern=r"^[a-z0-9-]+$")] = "vscode"
    version: Annotated[str, Field(max_length=32, pattern=r"^[0-9A-Za-z.+-]+$")] = "0.0.0"


class TransactionRequest(BaseModel):
    # Client posts S256 challenge + deep-link redirect_uri before opening browser
    provider: Provider
    code_challenge: Annotated[str, Field(min_length=43, max_length=43)]
    code_challenge_method: Literal["S256"]
    state: Opaque
    redirect_uri: Annotated[str, Field(max_length=500)]
    install_id: Opaque                                     # Stable per-install ID (wiped on uninstall/reinstall)
    client: ClientInfo = ClientInfo()


class TransactionResponse(BaseModel):
    authorization_url: str                                 # Google/GitHub consent URL opened in browser
    expires_in: int


class DeviceBody(BaseModel):
    install_id: Opaque
    name: ShortText | None = None
    os: Annotated[str, Field(max_length=40)] | None = None
    editor: Annotated[str, Field(max_length=40)] | None = None
    version: Annotated[str, Field(max_length=32)] | None = None


class TokenRequest(BaseModel):
    # Extension exchanges 60s code + PKCE verifier after browser callback returns
    code: Annotated[str, Field(min_length=20, max_length=128)]
    code_verifier: Annotated[str, Field(min_length=43, max_length=128)]
    device: DeviceBody


class TokenResponse(BaseModel):
    access_token: str                                      # Short-lived (15m) Ed25519 JWT
    refresh_token: str                                     # Long-lived opaque rotating secret
    token_type: Literal["Bearer"] = "Bearer"
    expires_in: int
    session_id: str                                        # Public session UUID
    device_id: str                                         # Public device UUID bound to refresh token
    user: dict[str, Any]


class RefreshRequest(BaseModel):
    refresh_token: Annotated[str, Field(min_length=20, max_length=128)]
    device_id: Annotated[str, Field(min_length=36, max_length=36)]


class RevokeRequest(BaseModel):
    # Used by explicit logout (if JWT expired) or uninstall/reinstall cleanup
    refresh_token: Annotated[str, Field(min_length=20, max_length=128)]
    device_id: Annotated[str, Field(min_length=36, max_length=36)]
    reason: Literal["logout", "reinstall"] = "logout"
```

```python
# ─── app/api/v1/schemas/access.py ───────────────────────────────────────────
from __future__ import annotations

from typing import Annotated
from pydantic import BaseModel, Field


class LeaseRequest(BaseModel):
    nonce: Annotated[str, Field(min_length=16, max_length=128, pattern=r"^[A-Za-z0-9_-]+$")]
    client_version: Annotated[str, Field(max_length=32, pattern=r"^[0-9A-Za-z.+-]+$")]


class LeaseResponse(BaseModel):
    lease: str                                             # Compact Ed25519 JWS checked offline/online by client
    expires_in: int                                        # Short TTL (120s) -> going offline locks tabs
    server_time: int


class TrialActivateResponse(BaseModel):
    plan: str                                              # "pro" once opted in
    status: str                                            # "trialing"
    trial_ends_at: str
    days: int                                              # 90 days
```

```python
# ─── app/api/v1/routers/auth.py ─────────────────────────────────────────────
from __future__ import annotations

from typing import Annotated, Any
from fastapi import APIRouter, Depends, Path, Query, Request
from fastapi.responses import HTMLResponse, RedirectResponse, Response

from app.api.v1.schemas.auth import (
    Provider,
    RefreshRequest,
    RevokeRequest,
    TokenRequest,
    TokenResponse,
    TransactionRequest,
    TransactionResponse,
)
from app.core.dependencies import (
    AuthServiceDep,
    CurrentAuth,
    SessionServiceDep,
    TemplatesDep,
    UserServiceDep,
    auth_rate_limit,
)
from app.core.security import random_token

router = APIRouter(prefix="/v1/auth", tags=["auth"])


@router.post("/transactions", response_model=TransactionResponse, dependencies=[Depends(auth_rate_limit)])
async def start_sign_in(body: TransactionRequest, auth_service: AuthServiceDep) -> TransactionResponse:
    # Step 1 of PKCE sign-in: mints Google/GitHub authorize URL without exposing client_secret
    return await auth_service.start_transaction(body, link_user_id=None)


@router.post("/link", response_model=TransactionResponse, dependencies=[Depends(auth_rate_limit)])
async def start_link(body: TransactionRequest, auth: CurrentAuth, auth_service: AuthServiceDep) -> TransactionResponse:
    # Step 1 of linking a 2nd OAuth provider (requires active Bearer session)
    return await auth_service.start_transaction(body, link_user_id=auth.user.id)


@router.get("/callback/{provider}", include_in_schema=False, response_model=None, dependencies=[Depends(auth_rate_limit)])
async def provider_callback(
    provider: str,
    request: Request,
    auth_service: AuthServiceDep,
    templates: TemplatesDep,
    code: Annotated[str | None, Query(max_length=2048)] = None,
    state: Annotated[str | None, Query(max_length=256)] = None,
    error: Annotated[str | None, Query(max_length=256)] = None,
) -> Response:
    # Step 2: OAuth provider sends user here; AuthService returns pure CallbackOutcome DTO
    outcome = await auth_service.handle_callback(provider, code=code, state=state, error=error, request=request)
    if outcome.deep_link is None:
        # Expired or already-consumed state -> render Jinja2 SSR error view
        return templates.TemplateResponse(
            request=request,
            name="auth/error.html",
            context={"title": "Sign-in expired", "message": outcome.error_message or "This sign-in link has expired."},
            status_code=400,
        )
    if outcome.is_web_portal:
        # Web portal sign-in redirects directly in browser to /oauth/callback/web
        return RedirectResponse(url=outcome.deep_link, status_code=303)

    # Extension / Desktop flow: render SSR bridge HTML that triggers deep link & closes browser tab
    nonce = random_token(16)
    resp: HTMLResponse = templates.TemplateResponse(
        request=request,
        name="auth/callback.html",
        context={
            "title": "Sign-in failed" if not outcome.ok else "Signed in to QuickDB",
            "deep_link": outcome.deep_link,
            "is_error": not outcome.ok,
            "error_message": outcome.error_message,
            "nonce": nonce,
        },
        status_code=200,
    )
    resp.headers["Content-Security-Policy"] = (
        f"default-src 'none'; style-src 'self'; script-src 'nonce-{nonce}'; base-uri 'none'; frame-ancestors 'none'"
    )
    resp.headers["Cache-Control"] = "no-store"
    return resp


@router.post("/token", response_model=TokenResponse, dependencies=[Depends(auth_rate_limit)])
async def exchange_code(body: TokenRequest, request: Request, auth_service: AuthServiceDep) -> TokenResponse:
    # Step 3: IDE swaps 60s code + PKCE verifier for access_token, refresh_token & device_id
    return await auth_service.exchange_code(body, request)


@router.post("/refresh", response_model=TokenResponse, dependencies=[Depends(auth_rate_limit)])
async def refresh(body: RefreshRequest, request: Request, auth_service: AuthServiceDep) -> TokenResponse:
    # Rotates refresh_token silently when 15m JWT expires (keeps user signed in!)
    return await auth_service.refresh(body, request)


@router.post("/logout", status_code=204, response_model=None)
async def logout(request: Request, auth: CurrentAuth, auth_service: AuthServiceDep) -> None:
    # Explicit client sign-out revoking the current session immediately
    await auth_service.logout(auth.session.id, auth.user.id, request)


@router.post("/revoke", status_code=204, response_model=None, dependencies=[Depends(auth_rate_limit)])
async def revoke(body: RevokeRequest, request: Request, auth_service: AuthServiceDep) -> None:
    # Revokes session using refresh_token during expired-JWT logout or uninstall/reinstall reset
    await auth_service.revoke(body, request)


@router.post("/logout-all", status_code=204, response_model=None)
async def logout_all(request: Request, auth: CurrentAuth, auth_service: AuthServiceDep) -> None:
    await auth_service.logout_all(auth.user.id, request)


@router.post("/logout-others", status_code=204, response_model=None)
async def logout_others(request: Request, auth: CurrentAuth, auth_service: AuthServiceDep) -> None:
    await auth_service.logout_others(auth.user.id, auth.session.id, request)


@router.get("/me")
async def me(auth: CurrentAuth, auth_service: AuthServiceDep) -> dict[str, Any]:
    return await auth_service.me(auth.user, auth.device)


@router.get("/sessions")
async def list_sessions(auth: CurrentAuth, session_service: SessionServiceDep) -> dict[str, list[dict[str, Any]]]:
    return {"sessions": await session_service.list_active_sessions(auth.user.id, auth.session.id)}


@router.delete("/sessions/{session_id}", status_code=204, response_model=None)
async def revoke_one(
    session_id: Annotated[str, Path(min_length=36, max_length=36)],
    request: Request,
    auth: CurrentAuth,
    session_service: SessionServiceDep,
) -> None:
    await session_service.revoke_by_public_id(session_id, auth.user.id, request)


@router.delete("/link/{provider}", status_code=204, response_model=None)
async def unlink_provider(
    provider: Provider,
    request: Request,
    auth: CurrentAuth,
    user_service: UserServiceDep,
) -> None:
    await user_service.unlink(auth.user, provider, request)
```

```python
# ─── app/api/v1/routers/access.py ───────────────────────────────────────────
from __future__ import annotations

import time
from typing import Any

from fastapi import APIRouter, Request

from app.api.v1.schemas.access import LeaseRequest, LeaseResponse, TrialActivateResponse
from app.core.dependencies import (
    ContextDep,
    CounterDep,
    CurrentAuth,
    EntitlementServiceDep,
    LeaseAuth,
    SessionServiceDep,
    SettingsDep,
    TrialAuth,
)
from app.core.errors import ApiError
from app.core.security import sign_lease

router = APIRouter(tags=["access"])
LEASE_POLICY_VERSION = 1


def version_tuple(v: str) -> tuple[int, ...]:
    # Parses semantic version string into comparable integer tuple, trimming trailing zeros
    out: list[int] = []
    for part in v.split("-")[0].split("."):
        try:
            out.append(int(part))
        except ValueError:
            out.append(0)
    while out and out[-1] == 0:
        out.pop()
    return tuple(out)


@router.post("/v1/access/lease", response_model=LeaseResponse)
async def issue_lease(
    body: LeaseRequest,
    auth: LeaseAuth,                                       # Depends authenticates + rate-limits by session
    context: ContextDep,
    settings: SettingsDep,
    entitlement_service: EntitlementServiceDep,
    session_service: SessionServiceDep,
) -> LeaseResponse:
    # Called every ~60s by client heartbeat; returns short-TTL Ed25519 lease
    if version_tuple(body.client_version) < version_tuple(settings.min_client_version):
        raise ApiError(426, "client_outdated", f"Update QuickDB to {settings.min_client_version} or later to continue.")

    ent = await entitlement_service.effective(auth.user, device_install_hash=auth.device.install_hash)
    now = int(time.time())
    payload = {
        "sub": auth.user.public_id,
        "sid": auth.session.public_id,
        "did": auth.device.public_id,
        "plan": ent.plan,                                  # "free" or "pro"
        "status": ent.status,                              # "free" | "trialing" | "active"
        "features": ent.features,                          # Enabled feature keys from MySQL/catalog
        "limits": ent.limits,
        "pv": LEASE_POLICY_VERSION,
        "minv": settings.min_client_version,
        "nonce": body.nonce,                               # Client challenge preventing replay
        "iat": now,
        "exp": now + settings.lease_ttl,
    }
    await session_service.record_lease_heartbeat(auth.device, body.client_version)
    return LeaseResponse(
        lease=sign_lease(context.keys, payload),
        expires_in=settings.lease_ttl,
        server_time=now,
    )


@router.post("/v1/trials/activate", response_model=TrialActivateResponse)
async def activate_trial(
    request: Request,
    auth: TrialAuth,                                       # Depends authenticates + rate-limits by user (10/min)
    settings: SettingsDep,
    entitlement_service: EntitlementServiceDep,
) -> TrialActivateResponse:
    """Explicit opt-in for the 90-day one-time Pro trial (per account & per device)."""
    trial = await entitlement_service.activate_trial(
        auth.user,
        auth.device.install_hash,
        settings.trial_days,
        request,
    )
    return TrialActivateResponse(
        plan=trial.plan_code,
        status="trialing",
        trial_ends_at=trial.ends_at.isoformat() + "Z",
        days=settings.trial_days,
    )


@router.get("/v1/access/policy")
async def policy(context: ContextDep, settings: SettingsDep) -> dict[str, Any]:
    # Public policy endpoint exposing lease JWKS, TTLs, min client version & configured providers
    return {
        "min_client_version": settings.min_client_version,
        "lease_ttl": settings.lease_ttl,
        "heartbeat_interval": 60,
        "lease_keys": context.keys.lease_public_jwks(),
        "providers": [p for p in ("github", "google") if settings.provider_configured(p)],
    }


@router.get("/v1/plans")
async def plans(counter: CounterDep, entitlement_service: EntitlementServiceDep) -> dict[str, list[dict[str, Any]]]:
    # Read-through Redis cache (300s) spares MySQL from repeated plan catalog lookups under load
    cached = await counter.get_json("cache:v1:plans")
    if cached is not None:
        return {"plans": cached}
    data = await entitlement_service.list_public_plans()
    await counter.set_json("cache:v1:plans", data, 300)
    return {"plans": data}


@router.get("/v1/me/features")
async def my_features(auth: CurrentAuth, entitlement_service: EntitlementServiceDep) -> dict[str, Any]:
    # Returns user's live plan, Pro/Free features, device limits, and trial eligibility
    ent = await entitlement_service.effective(auth.user, device_install_hash=auth.device.install_hash)
    return {
        "plan": ent.plan,
        "status": ent.status,
        "trial_eligible": ent.trial_eligible,
        "features": ent.features,
        "limits": ent.limits,
        "trial_ends_at": ent.trial_ends_at.isoformat() + "Z" if ent.trial_ends_at else None,
    }
```

```python
# ─── app/api/v1/schemas/billing.py ──────────────────────────────────────────
from __future__ import annotations

from typing import Annotated
from pydantic import BaseModel, Field


class CheckoutRequest(BaseModel):
    # Package code chosen by user to buy, renew, or switch interval (e.g. "pro-monthly", "pro-yearly")
    package_code: Annotated[str, Field(min_length=2, max_length=32, pattern=r"^[a-z0-9-]+$")]


class CheckoutResponse(BaseModel):
    checkout_url: str                                      # Hosted Stripe Checkout URL (or /billing/dev-complete in local dev)
```

```python
# ─── app/api/v1/schemas/admin.py ────────────────────────────────────────────
from __future__ import annotations

from typing import Annotated, Literal
from pydantic import BaseModel, Field

CodeStr = Annotated[str, Field(min_length=2, max_length=32, pattern=r"^[a-z0-9-]+$")]


class AdminPlanUpsertRequest(BaseModel):
    code: CodeStr                                          # Plan code ("free", "pro", "team")
    name: Annotated[str, Field(min_length=2, max_length=60)]
    status: Literal["active", "archived"] = "active"
    sort: int = Field(10, ge=0, le=1000)
    active_devices: int = Field(2, ge=1, le=500)           # Concurrent devices permitted on this plan
    enabled_features: list[str] | None = None              # Optional full list of enabled feature codes


class AdminPackageUpsertRequest(BaseModel):
    code: CodeStr                                          # Package slug ("pro-monthly", "pro-yearly")
    plan_code: CodeStr                                     # Target plan unlocked ("pro", "team")
    name: Annotated[str, Field(min_length=2, max_length=80)]
    interval: Literal["month", "year"]
    interval_count: int = Field(1, ge=1, le=12)
    price_cents: int = Field(..., ge=0, le=10_000_000)     # Price in integer cents ($12.00 = 1200)
    currency: Annotated[str, Field(min_length=3, max_length=8)] = "USD"
    provider_price_id: Annotated[str, Field(max_length=128)] | None = None
    badge: Annotated[str, Field(max_length=40)] | None = None
    is_active: bool = True
    sort: int = Field(10, ge=0, le=1000)


class AdminGrantSubscriptionRequest(BaseModel):
    # Grants or extends a user's plan manually for N days (records audit & invoice trail)
    user_public_id: Annotated[str, Field(min_length=36, max_length=36)]
    plan_code: CodeStr
    days: int = Field(30, ge=1, le=3650)
```

```python
# ─── app/api/v1/routers/billing.py ──────────────────────────────────────────
from __future__ import annotations

from typing import Annotated, Any
from fastapi import APIRouter, Depends, Header, Request

from app.api.v1.schemas.billing import CheckoutRequest, CheckoutResponse
from app.core.dependencies import BillingServiceDep, CurrentAuth, auth_rate_limit, ip_rate_limit

router = APIRouter(prefix="/v1/billing", tags=["billing"])


@router.get("/packages")
async def list_packages(billing_service: BillingServiceDep) -> dict[str, list[dict[str, Any]]]:
    # Public pricing packages (Pro Monthly, Pro Yearly, etc.) managed by Admins
    return {"packages": await billing_service.list_packages()}


@router.get("/summary")
async def billing_summary(auth: CurrentAuth, billing_service: BillingServiceDep) -> dict[str, Any]:
    # Returns active subscription, renewal status, available packages & invoice/payment history
    return await billing_service.billing_summary(auth.user, device_install_hash=auth.device.install_hash)


@router.post("/checkout", response_model=CheckoutResponse, dependencies=[Depends(auth_rate_limit)])
async def create_checkout(body: CheckoutRequest, request: Request, auth: CurrentAuth, billing_service: BillingServiceDep) -> CheckoutResponse:
    # Initiates purchase, renewal, or package switch via Stripe Checkout (or dev test route)
    url = await billing_service.start_checkout(auth.user, body.package_code, request)
    return CheckoutResponse(checkout_url=url)


@router.post("/portal", response_model=CheckoutResponse, dependencies=[Depends(auth_rate_limit)])
async def open_portal(auth: CurrentAuth, billing_service: BillingServiceDep) -> CheckoutResponse:
    # Opens Stripe Customer Portal so user can update cards or download PDF invoices
    return CheckoutResponse(checkout_url=await billing_service.create_portal_url(auth.user))


@router.post("/cancel", status_code=204, response_model=None)
async def cancel_renewal(request: Request, auth: CurrentAuth, billing_service: BillingServiceDep) -> None:
    # Disables auto-renew while keeping Pro active until `current_period_end`
    await billing_service.set_auto_renew(auth.user, cancel_at_period_end=True, request=request)


@router.post("/resume", status_code=204, response_model=None)
async def resume_renewal(request: Request, auth: CurrentAuth, billing_service: BillingServiceDep) -> None:
    # Re-enables auto-renew on a canceled-but-still-active subscription
    await billing_service.set_auto_renew(auth.user, cancel_at_period_end=False, request=request)


@router.post("/webhooks/stripe", include_in_schema=False, dependencies=[Depends(ip_rate_limit("webhook", 240))])
async def stripe_webhook(
    request: Request,
    billing_service: BillingServiceDep,
    stripe_signature: Annotated[str, Header(alias="Stripe-Signature")] = "",
) -> dict[str, bool]:
    # Verifies Stripe HMAC signature & processes checkout/renewal/cancellation events idempotently
    raw_body = await request.body()
    await billing_service.handle_stripe_webhook(raw_body, stripe_signature, request)
    return {"received": True}
```

```python
# ─── app/api/v1/routers/admin.py ────────────────────────────────────────────
from __future__ import annotations

from typing import Annotated, Any
from fastapi import APIRouter, Path, Query, Request

from app.api.v1.schemas.admin import (
    AdminGrantSubscriptionRequest,
    AdminPackageUpsertRequest,
    AdminPlanUpsertRequest,
)
from app.core.dependencies import AdminServiceDep, CurrentAdminAuth

router = APIRouter(prefix="/v1/admin", tags=["admin"])


@router.get("/plans")
async def admin_catalog(_admin: CurrentAdminAuth, admin_service: AdminServiceDep) -> dict[str, Any]:
    # Requires user.role in ("admin", "root") via CurrentAdminAuth Depends
    data = await admin_service.dashboard_catalog()
    return {
        "plans": data["plans"],
        "packages": data["packages"],
        "features": [{"code": f.code, "name": f.name, "tier": f.tier, "category": f.category} for f in data["all_features"]],
    }


@router.post("/plans")
async def admin_save_plan(body: AdminPlanUpsertRequest, request: Request, admin: CurrentAdminAuth, admin_service: AdminServiceDep) -> dict[str, Any]:
    plan = await admin_service.save_plan(
        admin.user,
        code=body.code,
        name=body.name,
        status=body.status,
        sort=body.sort,
        active_devices=body.active_devices,
        enabled_features=body.enabled_features,
        request=request,
    )
    return {"code": plan.code, "name": plan.name, "status": plan.status}


@router.post("/packages")
async def admin_save_package(body: AdminPackageUpsertRequest, request: Request, admin: CurrentAdminAuth, admin_service: AdminServiceDep) -> dict[str, Any]:
    pkg = await admin_service.save_package(
        admin.user,
        code=body.code,
        plan_code=body.plan_code,
        name=body.name,
        interval=body.interval,
        interval_count=body.interval_count,
        price_cents=body.price_cents,
        currency=body.currency,
        provider_price_id=body.provider_price_id,
        badge=body.badge,
        is_active=body.is_active,
        sort=body.sort,
        request=request,
    )
    return {"code": pkg.code, "name": pkg.name, "price_cents": pkg.price_cents}


@router.get("/users")
async def admin_users(
    _admin: CurrentAdminAuth,
    admin_service: AdminServiceDep,
    q: Annotated[str, Query(max_length=120)] = "",
) -> dict[str, list[dict[str, Any]]]:
    return {"users": await admin_service.list_users_overview(q)}


@router.post("/subscriptions/grant")
async def admin_grant_subscription(body: AdminGrantSubscriptionRequest, request: Request, admin: CurrentAdminAuth, admin_service: AdminServiceDep) -> dict[str, Any]:
    sub = await admin_service.grant_or_renew_user(
        admin.user,
        user_public_id=body.user_public_id,
        plan_code=body.plan_code,
        days=body.days,
        request=request,
    )
    return {"subscription_id": sub.id, "status": sub.status, "current_period_end": sub.current_period_end.isoformat() + "Z" if sub.current_period_end else None}


@router.post("/subscriptions/{subscription_id}/revoke", status_code=204, response_model=None)
async def admin_revoke_subscription(
    subscription_id: Annotated[int, Path(ge=1)],
    request: Request,
    admin: CurrentAdminAuth,
    admin_service: AdminServiceDep,
) -> None:
    await admin_service.revoke_subscription(admin.user, subscription_id, request)


@router.get("/payments")
async def admin_payments(_admin: CurrentAdminAuth, admin_service: AdminServiceDep) -> dict[str, list[dict[str, Any]]]:
    return {"payments": await admin_service.recent_payments()}
```

</details>

### 5.3 Server-Side Rendered Web UI (`app/api/web/router.py`, `app/templates/`, `app/static/app.css`)

All HTML views render on the server via FastAPI `Jinja2Templates` (`TemplatesDep`) backed strictly by Repository -> Service `Depends(...)` injection — zero HTML strings inside domain services. Authenticated portal actions use `HttpOnly` Ed25519-signed cookies (`qdb_web_session`) paired with `VerifyCsrfDep` (`qdb_csrf` + hidden form field).

<details>
<summary>Expand SSR Web Router, Admin Portal Router, Jinja2 templates (login, callback, error, plans, account, billing, admin), and CSS</summary>

```python
# ─── app/api/web/router.py ──────────────────────────────────────────────────
from __future__ import annotations

import hashlib
from typing import Annotated, Any
from urllib.parse import quote

from fastapi import APIRouter, Depends, Form, Path, Query, Request, Response
from fastapi.responses import HTMLResponse, RedirectResponse

from app.api.v1.schemas.auth import (
    ClientInfo,
    DeviceBody,
    Provider,
    TokenRequest,
    TransactionRequest,
)
from app.core.config import Settings, b64url
from app.core.dependencies import (
    CSRF_COOKIE,
    WEB_PKCE_COOKIE,
    WEB_SESSION_COOKIE,
    AuthServiceDep,
    BillingServiceDep,
    ContextDep,
    CurrentWebAuth,
    EntitlementServiceDep,
    OptionalWebAuth,
    SessionServiceDep,
    SettingsDep,
    TemplatesDep,
    UserServiceDep,
    VerifyCsrfDep,
    auth_rate_limit,
    ip_rate_limit,
)
from app.core.errors import ApiError
from app.core.security import (
    TokenError,
    issue_web_pkce_token,
    issue_web_token,
    random_token,
    verify_web_pkce_token,
)

router = APIRouter(include_in_schema=False)             # Exclude SSR HTML pages from OpenAPI JSON docs


def _safe_next(next_path: str | None) -> str:
    # Allow ONLY local relative paths (prevents open-redirect after web login)
    if not next_path or not next_path.startswith("/") or next_path.startswith(("//", "/\\")):
        return "/account"
    return next_path


def _ensure_csrf(request: Request) -> str:
    # Reuse existing CSRF cookie token if present; otherwise mint fresh 192-bit token
    existing = request.cookies.get(CSRF_COOKIE)
    return existing if existing and len(existing) >= 16 else random_token(24)


def _set_csrf_cookie(response: Response, settings: Settings, token: str) -> None:
    # Paired with `<input type="hidden" name="csrf_token">` checked by VerifyCsrfDep on POST
    response.set_cookie(
        CSRF_COOKIE,
        token,
        httponly=True,
        secure=settings.is_production,
        samesite="lax",
        max_age=86_400,
        path="/",
    )


@router.get("/", dependencies=[Depends(ip_rate_limit("web", 120))])
async def home(web_auth: OptionalWebAuth) -> RedirectResponse:
    # Signed-in browser visits go straight to /account dashboard; visitors see /plans
    return RedirectResponse(url="/account" if web_auth else "/plans", status_code=303)


@router.get("/login", response_class=HTMLResponse, dependencies=[Depends(ip_rate_limit("web", 120))])
async def login_page(
    request: Request,
    templates: TemplatesDep,
    settings: SettingsDep,
    web_auth: OptionalWebAuth,
    next_path: Annotated[str | None, Query(alias="next", max_length=120)] = None,
    msg: Annotated[str | None, Query(max_length=64)] = None,
    error: Annotated[str | None, Query(max_length=128)] = None,
) -> Response:
    if web_auth is not None and not next_path:
        return RedirectResponse(url="/account", status_code=303)
    csrf_token = _ensure_csrf(request)
    providers = [p for p in ("github", "google") if settings.provider_configured(p)]
    resp = templates.TemplateResponse(
        request=request,
        name="auth/login.html",
        context={
            "title": "Sign in to QuickDB",
            "providers": providers,
            "csrf_token": csrf_token,
            "next_path": _safe_next(next_path),
            "msg": msg,
            "error": error,
            "web_auth": web_auth,
        },
    )
    _set_csrf_cookie(resp, settings, csrf_token)
    return resp


@router.post("/web/auth/{provider}", dependencies=[Depends(auth_rate_limit)])
async def start_web_oauth(
    provider: Provider,
    request: Request,
    context: ContextDep,
    settings: SettingsDep,
    auth_service: AuthServiceDep,
    web_auth: OptionalWebAuth,
    _csrf: VerifyCsrfDep,                                 # Blocks cross-site login/link CSRF
    next_path: Annotated[str, Form(max_length=120)] = "/account",
) -> RedirectResponse:
    # 1) Create per-login PKCE verifier/S256 challenge & bind to web callback URI
    verifier = random_token(32)
    challenge = b64url(hashlib.sha256(verifier.encode("ascii")).digest())
    client_state = random_token(24)
    install_id = random_token(24)
    redirect_uri = f"{settings.public_base_url}/oauth/callback/web"

    txn = await auth_service.start_transaction(
        TransactionRequest(
            provider=provider,
            code_challenge=challenge,
            code_challenge_method="S256",
            state=client_state,
            redirect_uri=redirect_uri,
            install_id=install_id,
            client=ClientInfo(kind="web", version="1.0.0"),
        ),
        link_user_id=web_auth.user.id if web_auth else None,  # Links 2nd provider if already signed in
    )
    # 2) Store verifier inside signed HttpOnly cookie across GitHub/Google redirect hop
    pkce_cookie = issue_web_pkce_token(
        context.keys,
        settings,
        verifier=verifier,
        state=client_state,
        install_id=install_id,
        next_path=_safe_next(next_path),
    )
    resp = RedirectResponse(url=txn.authorization_url, status_code=303)
    resp.set_cookie(
        WEB_PKCE_COOKIE,
        pkce_cookie,
        httponly=True,
        secure=settings.is_production,
        samesite="lax",
        max_age=600,
        path="/",
    )
    return resp


@router.get("/oauth/callback/web", dependencies=[Depends(auth_rate_limit)])
async def web_oauth_callback(
    request: Request,
    context: ContextDep,
    settings: SettingsDep,
    auth_service: AuthServiceDep,
    templates: TemplatesDep,
    code: Annotated[str | None, Query(max_length=128)] = None,
    state: Annotated[str | None, Query(max_length=128)] = None,
    error: Annotated[str | None, Query(max_length=64)] = None,
) -> Response:
    # 1) Read & verify signed `qdb_web_pkce` cookie + matching client `state`
    if error:
        return RedirectResponse(url=f"/login?error={quote(error)}", status_code=303)
    pkce_raw = request.cookies.get(WEB_PKCE_COOKIE)
    if not pkce_raw or not code or not state:
        return templates.TemplateResponse(
            request=request,
            name="auth/error.html",
            context={"title": "Sign-in expired", "message": "Browser OAuth state missing or expired."},
            status_code=400,
        )
    try:
        pkce = verify_web_pkce_token(context.keys, settings, pkce_raw)
    except TokenError:
        return templates.TemplateResponse(
            request=request,
            name="auth/error.html",
            context={"title": "Sign-in expired", "message": "Browser OAuth session expired. Try signing in again."},
            status_code=400,
        )
    if pkce["state"] != state:
        return templates.TemplateResponse(
            request=request,
            name="auth/error.html",
            context={"title": "Sign-in mismatch", "message": "State validation failed. Start sign-in again."},
            status_code=400,
        )

    # 2) Exchange 60s code + cookie verifier via AuthService (same PKCE boundary as VS Code)
    tok = await auth_service.exchange_code(
        TokenRequest(
            code=code,
            code_verifier=str(pkce["verifier"]),
            device=DeviceBody(
                install_id=str(pkce["install_id"]),
                name="QuickDB Web Portal",
                os="web",
                editor="browser",
                version="1.0.0",
            ),
        ),
        request,
    )
    # 3) Mint HttpOnly `qdb_web_session` cookie (aud="quickdb-web") & clear temp PKCE cookie
    csrf_token = random_token(24)
    web_jwt = issue_web_token(
        context.keys,
        settings,
        user_public_id=str(tok.user["id"]),
        session_public_id=tok.session_id,
        device_public_id=tok.device_id,
        csrf_token=csrf_token,
    )
    resp = RedirectResponse(url=_safe_next(str(pkce["next"])), status_code=303)
    resp.delete_cookie(WEB_PKCE_COOKIE, path="/")
    _set_csrf_cookie(resp, settings, csrf_token)
    resp.set_cookie(
        WEB_SESSION_COOKIE,
        web_jwt,
        httponly=True,
        secure=settings.is_production,
        samesite="lax",
        max_age=86_400 * 7,
        path="/",
    )
    return resp


@router.get("/plans", response_class=HTMLResponse, dependencies=[Depends(ip_rate_limit("web", 120))])
async def plans_page(
    request: Request,
    templates: TemplatesDep,
    settings: SettingsDep,
    entitlement_service: EntitlementServiceDep,
    billing_service: BillingServiceDep,
    web_auth: OptionalWebAuth,
) -> HTMLResponse:
    # SSR Plans page rendered live from MySQL plans, packages & user's opt-in trial eligibility
    csrf_token = _ensure_csrf(request)
    plans: list[dict[str, Any]] = await entitlement_service.list_public_plans()
    packages: list[dict[str, Any]] = await billing_service.list_packages()
    ent = (
        await entitlement_service.effective(web_auth.user, device_install_hash=web_auth.device.install_hash)
        if web_auth
        else None
    )
    resp = templates.TemplateResponse(
        request=request,
        name="plans/index.html",
        context={
            "title": "QuickDB Plans & Packages",
            "plans": plans,
            "packages": packages,
            "entitlement": ent,
            "web_auth": web_auth,
            "csrf_token": csrf_token,
            "trial_days": settings.trial_days,
        },
    )
    _set_csrf_cookie(resp, settings, csrf_token)
    return resp


@router.post("/plans/activate-trial", dependencies=[Depends(ip_rate_limit("trial", 10))])
async def web_activate_trial(
    request: Request,
    settings: SettingsDep,
    web_auth: CurrentWebAuth,
    entitlement_service: EntitlementServiceDep,
    _csrf: VerifyCsrfDep,
) -> RedirectResponse:
    # Opt-in 90-day trial trigger from SSR Plans / Account page (never auto-activated)
    try:
        await entitlement_service.activate_trial(
            web_auth.user,
            web_auth.device.install_hash,
            settings.trial_days,
            request,
        )
    except ApiError as exc:
        return RedirectResponse(url=f"/account?error={quote(exc.code)}", status_code=303)
    return RedirectResponse(url="/account?msg=trial_activated", status_code=303)


@router.get("/account", response_class=HTMLResponse, dependencies=[Depends(ip_rate_limit("web", 120))])
async def account_page(
    request: Request,
    templates: TemplatesDep,
    settings: SettingsDep,
    web_auth: OptionalWebAuth,
    user_service: UserServiceDep,
    session_service: SessionServiceDep,
    entitlement_service: EntitlementServiceDep,
    msg: Annotated[str | None, Query(max_length=64)] = None,
    error: Annotated[str | None, Query(max_length=64)] = None,
) -> Response:
    # Require browser login; load identities, plan/trial status & active IDE/desktop sessions via DI
    if web_auth is None:
        return RedirectResponse(url="/login?next=/account", status_code=303)

    identities = await user_service.list_identities(web_auth.user.id)
    linked_providers = {i.provider for i in identities}
    available_providers = [p for p in ("github", "google") if settings.provider_configured(p)]
    ent = await entitlement_service.effective(web_auth.user, device_install_hash=web_auth.device.install_hash)
    sessions = await session_service.list_active_sessions(web_auth.user.id, web_auth.session.id)

    csrf_token = _ensure_csrf(request)
    resp = templates.TemplateResponse(
        request=request,
        name="account/index.html",
        context={
            "title": "QuickDB Account",
            "web_auth": web_auth,
            "identities": identities,
            "linked_providers": linked_providers,
            "available_providers": available_providers,
            "entitlement": ent,
            "sessions": sessions,
            "trial_days": settings.trial_days,
            "csrf_token": csrf_token,
            "msg": msg,
            "error": error,
        },
    )
    _set_csrf_cookie(resp, settings, csrf_token)
    return resp


@router.post("/account/sessions/{session_id}/revoke", dependencies=[Depends(auth_rate_limit)])
async def web_revoke_session(
    session_id: Annotated[str, Path(min_length=36, max_length=36)],
    request: Request,
    web_auth: CurrentWebAuth,
    session_service: SessionServiceDep,
    _csrf: VerifyCsrfDep,
) -> RedirectResponse:
    # Remotely sign out a specific VS Code / Desktop session from the web dashboard
    await session_service.revoke_by_public_id(session_id, web_auth.user.id, request)
    return RedirectResponse(url="/account?msg=session_revoked", status_code=303)


@router.post("/account/providers/{provider}/unlink", dependencies=[Depends(auth_rate_limit)])
async def web_unlink_provider(
    provider: Provider,
    request: Request,
    web_auth: CurrentWebAuth,
    user_service: UserServiceDep,
    _csrf: VerifyCsrfDep,
) -> RedirectResponse:
    try:
        await user_service.unlink(web_auth.user, provider, request)
    except ApiError as exc:
        return RedirectResponse(url=f"/account?error={quote(exc.code)}", status_code=303)
    return RedirectResponse(url="/account?msg=provider_unlinked", status_code=303)


@router.post("/account/logout", dependencies=[Depends(auth_rate_limit)])
async def web_logout(
    request: Request,
    web_auth: CurrentWebAuth,
    auth_service: AuthServiceDep,
    _csrf: VerifyCsrfDep,
) -> RedirectResponse:
    # Revokes current browser session in MySQL and deletes HttpOnly cookie
    await auth_service.logout(web_auth.session.id, web_auth.user.id, request)
    resp = RedirectResponse(url="/login?msg=signed_out", status_code=303)
    resp.delete_cookie(WEB_SESSION_COOKIE, path="/")
    return resp


@router.post("/account/logout-all", dependencies=[Depends(auth_rate_limit)])
async def web_logout_all(
    request: Request,
    web_auth: CurrentWebAuth,
    auth_service: AuthServiceDep,
    _csrf: VerifyCsrfDep,
) -> RedirectResponse:
    # Revokes EVERY browser, VS Code & Desktop session across all devices
    await auth_service.logout_all(web_auth.user.id, request)
    resp = RedirectResponse(url="/login?msg=signed_out_all", status_code=303)
    resp.delete_cookie(WEB_SESSION_COOKIE, path="/")
    return resp


@router.get("/billing", response_class=HTMLResponse, dependencies=[Depends(ip_rate_limit("web", 120))])
async def billing_page(
    request: Request,
    templates: TemplatesDep,
    settings: SettingsDep,
    web_auth: OptionalWebAuth,
    billing_service: BillingServiceDep,
    msg: Annotated[str | None, Query(max_length=64)] = None,
    error: Annotated[str | None, Query(max_length=64)] = None,
) -> Response:
    # Logged-in billing dashboard: active subscription, packages, renewal controls & payment bills
    if web_auth is None:
        return RedirectResponse(url="/login?next=/billing", status_code=303)

    summary = await billing_service.billing_summary(
        web_auth.user,
        device_install_hash=web_auth.device.install_hash,
    )
    csrf_token = _ensure_csrf(request)
    resp = templates.TemplateResponse(
        request=request,
        name="billing/index.html",
        context={
            "title": "QuickDB Billing & Packages",
            "web_auth": web_auth,
            "summary": summary,
            "trial_days": settings.trial_days,
            "csrf_token": csrf_token,
            "msg": msg,
            "error": error,
        },
    )
    _set_csrf_cookie(resp, settings, csrf_token)
    return resp


@router.post("/billing/checkout", dependencies=[Depends(ip_rate_limit("billing", 30))])
async def web_billing_checkout(
    request: Request,
    web_auth: CurrentWebAuth,
    billing_service: BillingServiceDep,
    _csrf: VerifyCsrfDep,
    package_code: Annotated[str, Form(min_length=2, max_length=32)],
) -> RedirectResponse:
    # Starts Stripe Checkout (or local dev confirmation flow when Stripe isn't configured)
    try:
        checkout_url = await billing_service.start_checkout(web_auth.user, package_code, request)
    except ApiError as exc:
        return RedirectResponse(url=f"/billing?error={quote(exc.code)}", status_code=303)
    return RedirectResponse(url=checkout_url, status_code=303)


@router.post("/billing/portal", dependencies=[Depends(ip_rate_limit("billing", 30))])
async def web_billing_portal(
    web_auth: CurrentWebAuth,
    billing_service: BillingServiceDep,
    _csrf: VerifyCsrfDep,
) -> RedirectResponse:
    # Opens Stripe Customer Billing Portal for payment methods and downloadable invoices
    try:
        portal_url = await billing_service.create_portal_url(web_auth.user)
    except ApiError as exc:
        return RedirectResponse(url=f"/billing?error={quote(exc.code)}", status_code=303)
    return RedirectResponse(url=portal_url, status_code=303)


@router.post("/billing/cancel", dependencies=[Depends(ip_rate_limit("billing", 30))])
async def web_billing_cancel(
    request: Request,
    web_auth: CurrentWebAuth,
    billing_service: BillingServiceDep,
    _csrf: VerifyCsrfDep,
) -> RedirectResponse:
    # Disables auto-renew while keeping paid Pro active through the current period end
    try:
        await billing_service.set_auto_renew(web_auth.user, cancel_at_period_end=True, request=request)
    except ApiError as exc:
        return RedirectResponse(url=f"/billing?error={quote(exc.code)}", status_code=303)
    return RedirectResponse(url="/billing?msg=auto_renew_canceled", status_code=303)


@router.post("/billing/resume", dependencies=[Depends(ip_rate_limit("billing", 30))])
async def web_billing_resume(
    request: Request,
    web_auth: CurrentWebAuth,
    billing_service: BillingServiceDep,
    _csrf: VerifyCsrfDep,
) -> RedirectResponse:
    # Re-enables auto-renew before the current billing cycle expires
    try:
        await billing_service.set_auto_renew(web_auth.user, cancel_at_period_end=False, request=request)
    except ApiError as exc:
        return RedirectResponse(url=f"/billing?error={quote(exc.code)}", status_code=303)
    return RedirectResponse(url="/billing?msg=auto_renew_resumed", status_code=303)


@router.get("/billing/dev-complete", response_class=HTMLResponse, dependencies=[Depends(ip_rate_limit("billing", 30))])
async def web_billing_dev_confirm_page(
    request: Request,
    templates: TemplatesDep,
    settings: SettingsDep,
    web_auth: OptionalWebAuth,
    tx: Annotated[str, Query(min_length=36, max_length=36)],
) -> Response:
    # Non-production confirmation screen so GET requests never mutate subscription state
    if web_auth is None:
        return RedirectResponse(url="/login?next=/billing", status_code=303)
    if settings.is_production or settings.stripe_secret_key:
        raise ApiError(403, "forbidden", "Dev checkout confirmation is disabled when Stripe or production is active.")
    csrf_token = _ensure_csrf(request)
    resp = templates.TemplateResponse(
        request=request,
        name="billing/dev_confirm.html",
        context={
            "title": "Confirm Test Payment",
            "web_auth": web_auth,
            "tx_id": tx,
            "csrf_token": csrf_token,
        },
    )
    _set_csrf_cookie(resp, settings, csrf_token)
    return resp


@router.post("/billing/dev-complete", dependencies=[Depends(ip_rate_limit("billing", 30))])
async def web_billing_dev_complete(
    request: Request,
    web_auth: CurrentWebAuth,
    billing_service: BillingServiceDep,
    _csrf: VerifyCsrfDep,
    tx: Annotated[str, Form(min_length=36, max_length=36)],
) -> RedirectResponse:
    # Completes local test checkout transaction (CSRF-protected & blocked in production)
    try:
        await billing_service.complete_dev_checkout(web_auth.user, tx, request)
    except ApiError as exc:
        return RedirectResponse(url=f"/billing?error={quote(exc.code)}", status_code=303)
    return RedirectResponse(url="/billing?msg=payment_success", status_code=303)
```

```python
# ─── app/api/web/admin_router.py ────────────────────────────────────────────
from __future__ import annotations

from typing import Annotated
from urllib.parse import quote

from fastapi import APIRouter, Depends, Form, Path, Query, Request, Response
from fastapi.responses import HTMLResponse, RedirectResponse

from app.core.dependencies import (
    AdminServiceDep,
    CurrentWebAdminAuth,
    OptionalWebAuth,
    SettingsDep,
    TemplatesDep,
    VerifyCsrfDep,
    WebAuthContext,
    ip_rate_limit,
)
from app.core.errors import ApiError
from .router import _ensure_csrf, _set_csrf_cookie

router = APIRouter(prefix="/admin", include_in_schema=False, dependencies=[Depends(ip_rate_limit("admin", 120))])


def _require_web_admin_or_login(web_auth: WebAuthContext | None, next_path: str) -> RedirectResponse | None:
    # Redirect anonymous browser visits to /login; block non-admin authenticated users with HTTP 403
    if web_auth is None:
        return RedirectResponse(url=f"/login?next={quote(next_path)}", status_code=303)
    if web_auth.user.role not in ("admin", "root"):
        raise ApiError(403, "admin_required", "Administrator privileges required.")
    return None


@router.get("")
async def admin_home() -> RedirectResponse:
    # Default /admin landing route opens Plan & Package management console
    return RedirectResponse(url="/admin/plans", status_code=303)


@router.get("/plans", response_class=HTMLResponse)
async def admin_plans_page(
    request: Request,
    templates: TemplatesDep,
    settings: SettingsDep,
    web_auth: OptionalWebAuth,
    admin_service: AdminServiceDep,
    msg: Annotated[str | None, Query(max_length=64)] = None,
    error: Annotated[str | None, Query(max_length=64)] = None,
) -> Response:
    # SSR Admin console for editing plan device limits, feature checkboxes & pricing packages
    redirect = _require_web_admin_or_login(web_auth, "/admin/plans")
    if redirect is not None:
        return redirect

    catalog = await admin_service.dashboard_catalog()
    csrf_token = _ensure_csrf(request)
    resp = templates.TemplateResponse(
        request=request,
        name="admin/plans.html",
        context={
            "title": "Admin — Plans & Packages",
            "web_auth": web_auth,
            "plans": catalog["plans"],
            "packages": catalog["packages"],
            "all_features": catalog["all_features"],
            "csrf_token": csrf_token,
            "msg": msg,
            "error": error,
        },
    )
    _set_csrf_cookie(resp, settings, csrf_token)
    return resp


@router.post("/plans/save")
async def admin_save_plan_form(
    request: Request,
    web_auth: CurrentWebAdminAuth,                     # Enforces admin/root role via Depends(current_web_admin_auth)
    admin_service: AdminServiceDep,
    _csrf: VerifyCsrfDep,
    code: Annotated[str, Form(min_length=2, max_length=32)],
    name: Annotated[str, Form(min_length=2, max_length=64)],
    status: Annotated[str, Form(pattern="^(active|archived)$")] = "active",
    sort: Annotated[int, Form(ge=0, le=1000)] = 10,
    active_devices: Annotated[int, Form(ge=1, le=500)] = 5,
    update_features: Annotated[bool, Form()] = False,  # Distinguish checklist save from metadata-only plan creation
    enabled_features: Annotated[list[str] | None, Form()] = None,
) -> RedirectResponse:
    # Updates or creates a plan row, active_devices quota & 32-feature enablement flags
    try:
        await admin_service.save_plan(
            web_auth.user,
            code=code,
            name=name,
            status=status,
            sort=sort,
            active_devices=active_devices,
            enabled_features=(enabled_features or []) if update_features else None,
            request=request,
        )
    except ApiError as exc:
        return RedirectResponse(url=f"/admin/plans?error={quote(exc.code)}", status_code=303)
    return RedirectResponse(url="/admin/plans?msg=plan_saved", status_code=303)


@router.post("/packages/save")
async def admin_save_package_form(
    request: Request,
    web_auth: CurrentWebAdminAuth,                     # Enforces admin/root role via Depends(current_web_admin_auth)
    admin_service: AdminServiceDep,
    _csrf: VerifyCsrfDep,
    code: Annotated[str, Form(min_length=2, max_length=32)],
    plan_code: Annotated[str, Form(min_length=2, max_length=32)],
    name: Annotated[str, Form(min_length=2, max_length=64)],
    interval: Annotated[str, Form(pattern="^(month|year)$")] = "month",
    interval_count: Annotated[int, Form(ge=1, le=24)] = 1,
    price_cents: Annotated[int, Form(ge=0, le=10_000_000)] = 1200,
    currency: Annotated[str, Form(min_length=3, max_length=3)] = "USD",
    provider_price_id: Annotated[str | None, Form(max_length=128)] = None,
    badge: Annotated[str | None, Form(max_length=32)] = None,
    is_active: Annotated[bool, Form()] = False,        # HTML checkbox omits field when unchecked -> False
    sort: Annotated[int, Form(ge=0, le=1000)] = 10,
) -> RedirectResponse:
    # Creates or updates a purchasable billing package (pricing, interval, Stripe price ID)
    try:
        await admin_service.save_package(
            web_auth.user,
            code=code,
            plan_code=plan_code,
            name=name,
            interval=interval,
            interval_count=interval_count,
            price_cents=price_cents,
            currency=currency,
            provider_price_id=provider_price_id.strip() if provider_price_id and provider_price_id.strip() else None,
            badge=badge.strip() if badge and badge.strip() else None,
            is_active=is_active,
            sort=sort,
            request=request,
        )
    except ApiError as exc:
        return RedirectResponse(url=f"/admin/plans?error={quote(exc.code)}", status_code=303)
    return RedirectResponse(url="/admin/plans?msg=package_saved", status_code=303)


@router.get("/users", response_class=HTMLResponse)
async def admin_users_page(
    request: Request,
    templates: TemplatesDep,
    settings: SettingsDep,
    web_auth: OptionalWebAuth,
    admin_service: AdminServiceDep,
    q: Annotated[str, Query(max_length=120)] = "",
    msg: Annotated[str | None, Query(max_length=64)] = None,
    error: Annotated[str | None, Query(max_length=64)] = None,
) -> Response:
    # SSR Admin view for user search, manual plan grants/renewals, revocations & payment ledger
    redirect = _require_web_admin_or_login(web_auth, "/admin/users")
    if redirect is not None:
        return redirect

    users = await admin_service.list_users_overview(q)
    payments = await admin_service.recent_payments(limit=40)
    catalog = await admin_service.dashboard_catalog()
    csrf_token = _ensure_csrf(request)
    resp = templates.TemplateResponse(
        request=request,
        name="admin/users.html",
        context={
            "title": "Admin — Users & Billing Ledger",
            "web_auth": web_auth,
            "users": users,
            "payments": payments,
            "plans": catalog["plans"],
            "q": q,
            "csrf_token": csrf_token,
            "msg": msg,
            "error": error,
        },
    )
    _set_csrf_cookie(resp, settings, csrf_token)
    return resp


@router.post("/subscriptions/grant")
async def admin_grant_subscription_form(
    request: Request,
    web_auth: CurrentWebAdminAuth,
    admin_service: AdminServiceDep,
    _csrf: VerifyCsrfDep,
    user_public_id: Annotated[str, Form(min_length=36, max_length=36)],
    plan_code: Annotated[str, Form(min_length=2, max_length=32)],
    days: Annotated[int, Form(ge=1, le=3650)] = 30,
) -> RedirectResponse:
    # Grants or extends a user's subscription for N days and logs a $0 manual_grant ledger row
    try:
        await admin_service.grant_or_renew_user(
            web_auth.user,
            user_public_id=user_public_id,
            plan_code=plan_code,
            days=days,
            request=request,
        )
    except ApiError as exc:
        return RedirectResponse(url=f"/admin/users?error={quote(exc.code)}", status_code=303)
    return RedirectResponse(url="/admin/users?msg=subscription_granted", status_code=303)


@router.post("/subscriptions/{subscription_id}/revoke")
async def admin_revoke_subscription_form(
    subscription_id: Annotated[int, Path(ge=1)],
    request: Request,
    web_auth: CurrentWebAdminAuth,
    admin_service: AdminServiceDep,
    _csrf: VerifyCsrfDep,
) -> RedirectResponse:
    # Immediately ends a user's active subscription cleanly via AdminService
    try:
        await admin_service.revoke_subscription(web_auth.user, subscription_id, request)
    except ApiError as exc:
        return RedirectResponse(url=f"/admin/users?error={quote(exc.code)}", status_code=303)
    return RedirectResponse(url="/admin/users?msg=subscription_revoked", status_code=303)
```

```html
<!-- ─── app/templates/base.html ─────────────────────────────────────────────── -->
{# Shared Jinja2 base layout imported by login, error, plans, account, billing &
admin SSR pages #}
<!doctype html>
<html lang="en">
    <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <title>{{ title or "QuickDB" }}</title>
        <link rel="stylesheet" href="/static/app.css" />
        {# Self-hosted CSS matching CSP style-src 'self' #}
    </head>
    <body>
        <header class="topbar">
            <a class="brand" href="/">QuickDB</a>
            <nav class="nav">
                <a href="/plans">Plans</a>
                {% if web_auth %}
                <a href="/billing">Billing</a> {# User packages, renewals &
                payment history #} <a href="/account">Account</a> {# Shown when
                HttpOnly web cookie is valid #} {% if web_auth.user.role in
                ("admin", "root") %} <a href="/admin/plans">Admin</a> {# Shown
                strictly to admin/root accounts #} {% endif %} {% else %}
                <a href="/login">Sign In</a>
                {% endif %}
            </nav>
        </header>
        <main class="container">{% block content %}{% endblock %}</main>
    </body>
</html>
```

```html
<!-- ─── app/templates/auth/login.html ───────────────────────────────────────── -->
{% extends "base.html" %} {% block content %}
<section class="card narrow">
    <h1>Sign in to QuickDB</h1>
    <p class="muted">
        Connect Google or GitHub to access QuickDB in VS Code, Desktop, or the
        web portal.
    </p>
    {% if msg %}
    <div class="alert ok">{{ msg }}</div>
    {% endif %} {% if error %}
    <div class="alert err">Sign-in failed: {{ error }}</div>
    {% endif %}
    <div class="stack">
        {% for provider in providers %} {# POST form protected by CSRF cookie +
        hidden token starts PKCE flow #}
        <form method="post" action="/web/auth/{{ provider }}">
            <input type="hidden" name="csrf_token" value="{{ csrf_token }}" />
            <input type="hidden" name="next_path" value="{{ next_path }}" />
            <button type="submit" class="btn primary full">
                Continue with {{ provider | title }}
            </button>
        </form>
        {% endfor %}
    </div>
</section>
{% endblock %}
```

```html
<!-- ─── app/templates/auth/callback.html ────────────────────────────────────── -->
{# Rendered after GitHub/Google finishes OAuth for VS Code or Electron Desktop #}
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>{{ title }}</title>
  <link rel="stylesheet" href="/static/app.css">
</head>
<body class="center-screen">
  <div class="card narrow center">
    <h1>{{ title }}</h1>
    <p class="muted">
      {% if is_error %}
        {{ error_message or "Something went wrong. Return to QuickDB to see details." }}
      {% else %}
        Returning to QuickDB… You can close this tab if it doesn't close automatically.
      {% endif %}
    </p>
    {# Fallback manual click button in case OS prompts before opening URI scheme #}
    <a id="open" class="btn primary" href="{{ deep_link }}">Open QuickDB</a>
  </div>
  {# Nonce matches Content-Security-Policy; `tojson` escapes quotes and `</` against XSS #}
  <script nonce="{{ nonce }}">
    window.location.href = {{ deep_link | tojson }};
    setTimeout(function () { try { window.close(); } catch (_e) {} }, 400);
  </script>
</body>
</html>
```

```html
<!-- ─── app/templates/auth/error.html ───────────────────────────────────────── -->
{% extends "base.html" %} {% block content %}
<section class="card narrow center">
    <h1>{{ title or "Sign-in link expired" }}</h1>
    <p class="muted">{{ message }}</p>
    <a class="btn primary" href="/login">Back to Sign In</a>
</section>
{% endblock %}
```

```html
<!-- ─── app/templates/plans/index.html ──────────────────────────────────────── -->
{% extends "base.html" %} {% block content %}
<h1>QuickDB Plans &amp; Packages</h1>
<p class="muted">
    Accounts start on Free. Eligible users may opt in once to a {{ trial_days
    }}-day Pro trial or subscribe directly below.
</p>
<div class="grid-2">
    {% for plan in plans %}
    <div class="card">
        <h2>{{ plan.name }}</h2>
        <p class="muted">
            Active devices: {{ plan.limits.get("active_devices", 2) }}
        </p>
        <ul>
            {# Render human-readable feature name from
            `EntitlementService.list_public_plans()` #} {% for feat in
            plan.features %}
            <li>{{ feat.name }}</li>
            {% endfor %}
        </ul>
        {% if plan.code == "pro" and web_auth and entitlement and
        entitlement.trial_eligible %} {# Shown ONLY when user has not used their
        one-time 90-day trial yet #}
        <form method="post" action="/plans/activate-trial">
            <input type="hidden" name="csrf_token" value="{{ csrf_token }}" />
            <button type="submit" class="btn primary">
                Activate {{ trial_days }}-Day Pro Trial (One-Time)
            </button>
        </form>
        {% elif not web_auth %}
        <a class="btn" href="/login?next=/plans">Sign in to manage plan</a>
        {% endif %}
    </div>
    {% endfor %}
</div>

{% if packages %}
<h2 class="mt-1">Packages &amp; Pricing</h2>
<div class="grid-2">
    {% for pkg in packages %}
    <div class="card">
        <div class="row-between">
            <h3>{{ pkg.name }}</h3>
            {% if pkg.badge %}<span class="badge">{{ pkg.badge }}</span>{% endif
            %}
        </div>
        <p class="price">
            {{ pkg.price_display }}
            <span class="muted">/ {{ pkg.interval }}</span>
        </p>
        {% if web_auth %}
        <form method="post" action="/billing/checkout">
            <input type="hidden" name="csrf_token" value="{{ csrf_token }}" />
            <input type="hidden" name="package_code" value="{{ pkg.code }}" />
            <button type="submit" class="btn primary full">
                Subscribe / Renew
            </button>
        </form>
        {% else %}
        <a class="btn primary full center" href="/login?next=/billing"
            >Sign in to subscribe</a
        >
        {% endif %}
    </div>
    {% endfor %}
</div>
{% endif %} {% endblock %}
```

```html
<!-- ─── app/templates/account/index.html ────────────────────────────────────── -->
{% extends "base.html" %} {% block content %} {% if msg %}
<div class="alert ok">{{ msg }}</div>
{% endif %} {% if error %}
<div class="alert err">{{ error }}</div>
{% endif %}

<section class="card">
    <div class="row-between">
        <div>
            <h1>{{ web_auth.user.display_name or web_auth.user.email }}</h1>
            <p class="muted">
                {{ web_auth.user.email }} — Current plan:
                <strong>{{ entitlement.plan | upper }}</strong> ({{
                entitlement.status }})
            </p>
            {% if entitlement.trial_ends_at %}
            <p class="muted">
                Pro trial ends at {{ entitlement.trial_ends_at.isoformat() }}Z
            </p>
            {% endif %}
        </div>
        <div class="row">
            <a class="btn" href="/billing">Bills, Packages &amp; Renew</a>
            {% if web_auth.user.role in ("admin", "root") %}
            <a class="btn" href="/admin/plans">Admin Portal</a>
            {% endif %}
            <form method="post" action="/account/logout">
                <input
                    type="hidden"
                    name="csrf_token"
                    value="{{ csrf_token }}"
                />
                <button type="submit" class="btn">Sign Out</button>
            </form>
        </div>
    </div>

    {% if entitlement.plan == "free" and entitlement.trial_eligible %} {#
    Explicit opt-in button (accounts default to Free until clicked) #}
    <form method="post" action="/plans/activate-trial" class="mt-1">
        <input type="hidden" name="csrf_token" value="{{ csrf_token }}" />
        <button type="submit" class="btn primary">
            Activate {{ trial_days }}-Day Free Pro Trial (One-Time)
        </button>
    </form>
    {% endif %}
</section>

<section class="card mt-1">
    <h2>Connected OAuth Accounts</h2>
    <div class="stack">
        {% for ident in identities %}
        <div class="row-between">
            <span
                ><strong>{{ ident.provider | title }}</strong> — {{ ident.email
                or "verified" }}</span
            >
            {% if identities | length > 1 %}
            <form
                method="post"
                action="/account/providers/{{ ident.provider }}/unlink"
            >
                <input
                    type="hidden"
                    name="csrf_token"
                    value="{{ csrf_token }}"
                />
                <button type="submit" class="btn danger">Unlink</button>
            </form>
            {% endif %}
        </div>
        {% endfor %} {% for p in available_providers if p not in
        linked_providers %}
        <form method="post" action="/web/auth/{{ p }}">
            <input type="hidden" name="csrf_token" value="{{ csrf_token }}" />
            <button type="submit" class="btn">Link {{ p | title }}</button>
        </form>
        {% endfor %}
    </div>
</section>

<section class="card mt-1">
    <div class="row-between">
        <h2>Active Devices &amp; Sessions</h2>
        <form method="post" action="/account/logout-all">
            <input type="hidden" name="csrf_token" value="{{ csrf_token }}" />
            <button type="submit" class="btn danger">
                Sign Out All Devices
            </button>
        </form>
    </div>
    {% for s in sessions %}
    <div class="row-between mt-1">
        <span
            >{{ s.device.name or "QuickDB Client" }} ({{ s.device.editor or
            "unknown" }} / {{ s.device.os or "-" }}) {% if s.current
            %}<strong>[Current]</strong>{% endif %}</span
        >
        <form method="post" action="/account/sessions/{{ s.id }}/revoke">
            <input type="hidden" name="csrf_token" value="{{ csrf_token }}" />
            <button type="submit" class="btn danger">Revoke</button>
        </form>
    </div>
    {% endfor %}
</section>
{% endblock %}
```

```html
<!-- ─── app/templates/billing/index.html ────────────────────────────────────── -->
{% extends "base.html" %} {% block content %}
<h1>Billing, Packages &amp; Renewals</h1>
{% if msg %}
<div class="alert ok">{{ msg }}</div>
{% endif %} {% if error %}
<div class="alert err">{{ error }}</div>
{% endif %}

<section class="card">
    <div class="row-between">
        <div>
            <h2>Current Subscription</h2>
            <p class="muted">
                Plan: <strong>{{ summary.plan | upper }}</strong> — Status:
                <span class="badge">{{ summary.status }}</span>
            </p>
            {% if summary.trial_ends_at %}
            <p class="muted">
                One-time Pro trial ends at {{ summary.trial_ends_at }}
            </p>
            {% endif %} {% if summary.subscription %}
            <p class="muted">
                Package:
                <strong
                    >{{ summary.subscription.package_name or "Custom / Admin
                    Grant" }}</strong
                >
                ({{ summary.subscription.provider }}) {% if
                summary.subscription.current_period_end %} — Valid through
                <strong>{{ summary.subscription.current_period_end }}</strong>
                {% endif %}
            </p>
            {% endif %}
        </div>
        <div class="row">
            {% if summary.subscription and summary.subscription.status in
            ("active", "trialing") %} {% if
            summary.subscription.cancel_at_period_end %}
            <form method="post" action="/billing/resume">
                <input
                    type="hidden"
                    name="csrf_token"
                    value="{{ csrf_token }}"
                />
                <button type="submit" class="btn primary">
                    Resume Auto-Renew
                </button>
            </form>
            {% else %}
            <form method="post" action="/billing/cancel">
                <input
                    type="hidden"
                    name="csrf_token"
                    value="{{ csrf_token }}"
                />
                <button type="submit" class="btn danger">
                    Cancel Auto-Renew
                </button>
            </form>
            {% endif %} {% endif %} {% if summary.subscription and
            summary.subscription.has_portal %}
            <form method="post" action="/billing/portal">
                <input
                    type="hidden"
                    name="csrf_token"
                    value="{{ csrf_token }}"
                />
                <button type="submit" class="btn">
                    Cards &amp; Stripe Invoices
                </button>
            </form>
            {% endif %}
        </div>
    </div>
    {% if summary.plan == "free" and summary.trial_eligible %}
    <form method="post" action="/plans/activate-trial" class="mt-1">
        <input type="hidden" name="csrf_token" value="{{ csrf_token }}" />
        <button type="submit" class="btn primary">
            Activate {{ trial_days }}-Day Free Pro Trial (One-Time)
        </button>
    </form>
    {% endif %}
</section>

<section class="mt-1">
    <h2>Upgrade, Switch Package, or Renew Early</h2>
    <p class="muted">
        Early renewals stack remaining days cleanly onto your current expiration
        date.
    </p>
    <div class="grid-2">
        {% for pkg in summary.packages %}
        <div class="card">
            <div class="row-between">
                <h3>{{ pkg.name }}</h3>
                {% if pkg.badge %}<span class="badge">{{ pkg.badge }}</span>{%
                endif %}
            </div>
            <p class="price">
                {{ pkg.price_display }}
                <span class="muted">/ {{ pkg.interval }}</span>
            </p>
            <form method="post" action="/billing/checkout">
                <input
                    type="hidden"
                    name="csrf_token"
                    value="{{ csrf_token }}"
                />
                <input
                    type="hidden"
                    name="package_code"
                    value="{{ pkg.code }}"
                />
                <button type="submit" class="btn primary full">
                    {% if summary.subscription and
                    summary.subscription.package_code == pkg.code %}Renew {{
                    pkg.name }}{% else %}Choose {{ pkg.name }}{% endif %}
                </button>
            </form>
        </div>
        {% endfor %}
    </div>
</section>

<section class="card mt-1">
    <h2>Bills &amp; Payment History</h2>
    {% if summary.payments %}
    <table class="table">
        <thead>
            <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Receipt</th>
            </tr>
        </thead>
        <tbody>
            {% for p in summary.payments %}
            <tr>
                <td>{{ p.created_at }}</td>
                <td>{{ p.description }}</td>
                <td>{{ p.kind }}</td>
                <td>{{ p.amount_display }} {{ p.currency }}</td>
                <td><span class="badge">{{ p.status }}</span></td>
                <td>
                    {% if p.receipt_url %}
                    <a
                        class="btn"
                        href="{{ p.receipt_url }}"
                        target="_blank"
                        rel="noopener"
                        >Invoice</a
                    >
                    {% elif p.status == "pending" and p.provider == "manual" %}
                    <a
                        class="btn primary"
                        href="/billing/dev-complete?tx={{ p.id }}"
                        >Complete</a
                    >
                    {% else %} — {% endif %}
                </td>
            </tr>
            {% endfor %}
        </tbody>
    </table>
    {% else %}
    <p class="muted">No invoices or payment transactions yet.</p>
    {% endif %}
</section>
{% endblock %}
```

```html
<!-- ─── app/templates/billing/dev_confirm.html ──────────────────────────────── -->
{# Local dev confirmation page (non-production only) protecting checkout against
GET CSRF #} {% extends "base.html" %} {% block content %}
<section class="card narrow">
    <h1>Confirm Test Payment</h1>
    <p class="muted">
        Stripe keys are not configured, so dev mode lets you complete
        transaction <code>{{ tx_id }}</code> manually.
    </p>
    <div class="row mt-1">
        <form method="post" action="/billing/dev-complete">
            <input type="hidden" name="csrf_token" value="{{ csrf_token }}" />
            <input type="hidden" name="tx" value="{{ tx_id }}" />
            <button type="submit" class="btn primary">
                Mark Paid &amp; Activate Plan
            </button>
        </form>
        <a class="btn" href="/billing">Cancel</a>
    </div>
</section>
{% endblock %}
```

```html
<!-- ─── app/templates/admin/plans.html ──────────────────────────────────────── -->
{% extends "base.html" %} {% block content %}
<div class="row-between">
    <h1>Admin — Plans &amp; Packages</h1>
    <div class="row">
        <a class="btn primary" href="/admin/plans">Plans &amp; Packages</a>
        <a class="btn" href="/admin/users">Users, Renewals &amp; Ledger</a>
    </div>
</div>
{% if msg %}
<div class="alert ok">{{ msg }}</div>
{% endif %} {% if error %}
<div class="alert err">{{ error }}</div>
{% endif %}

<section class="card mt-1">
    <h2>Create or Quick-Update Plan</h2>
    <form method="post" action="/admin/plans/save" class="grid-form">
        <input type="hidden" name="csrf_token" value="{{ csrf_token }}" />
        <input type="hidden" name="update_features" value="0" />
        <input
            class="input"
            name="code"
            placeholder="plan code (e.g. team)"
            required
        />
        <input
            class="input"
            name="name"
            placeholder="Display Name (e.g. Team)"
            required
        />
        <select class="select" name="status">
            <option value="active">active</option>
            <option value="archived">archived</option>
        </select>
        <input
            class="input"
            type="number"
            name="active_devices"
            value="5"
            min="1"
            max="500"
            title="Active devices limit"
        />
        <input
            class="input"
            type="number"
            name="sort"
            value="20"
            min="0"
            max="1000"
            title="Sort order"
        />
        <button type="submit" class="btn primary">Save Plan</button>
    </form>
</section>

{% for p in plans %}
<section class="card mt-1">
    <form method="post" action="/admin/plans/save">
        <input type="hidden" name="csrf_token" value="{{ csrf_token }}" />
        <input type="hidden" name="code" value="{{ p.code }}" />
        <input type="hidden" name="update_features" value="1" />
        <div class="row-between">
            <h2>{{ p.name }} (<code>{{ p.code }}</code>)</h2>
            <button type="submit" class="btn primary">
                Save Features &amp; Limits
            </button>
        </div>
        <div class="row mt-1">
            <input class="input" name="name" value="{{ p.name }}" required />
            <select class="select" name="status">
                {% for st in ("active", "archived") %}
                <option
                    value="{{ st }}"
                    {%
                    if
                    p.status=""
                    ="st"
                    %}selected{%
                    endif
                    %}
                >
                    {{ st }}
                </option>
                {% endfor %}
            </select>
            <label class="muted"
                >Devices
                <input
                    class="input"
                    type="number"
                    name="active_devices"
                    value="{{ p.limits.get('active_devices', 2) }}"
                    min="1"
                    max="500"
            /></label>
            <label class="muted"
                >Sort
                <input
                    class="input"
                    type="number"
                    name="sort"
                    value="{{ p.sort }}"
                    min="0"
                    max="1000"
            /></label>
        </div>
        <div class="checkbox-grid mt-1">
            {% for f in all_features %}
            <label class="check-item">
                <input
                    type="checkbox"
                    name="enabled_features"
                    value="{{ f.code }}"
                    {%
                    if
                    f.code
                    in
                    p.enabled_features
                    %}checked{%
                    endif
                    %}
                />
                <span
                    >{{ f.name }}
                    <small class="muted">({{ f.tier }})</small></span
                >
            </label>
            {% endfor %}
        </div>
    </form>
</section>
{% endfor %}

<section class="card mt-1">
    <h2>Create or Edit Billing Package</h2>
    <form method="post" action="/admin/packages/save" class="grid-form">
        <input type="hidden" name="csrf_token" value="{{ csrf_token }}" />
        <input
            class="input"
            name="code"
            placeholder="code (pro-monthly)"
            required
        />
        <select class="select" name="plan_code">
            {% for p in plans %}
            <option value="{{ p.code }}">{{ p.name }}</option>
            {% endfor %}
        </select>
        <input class="input" name="name" placeholder="Package Name" required />
        <select class="select" name="interval">
            <option value="month">month</option>
            <option value="year">year</option>
        </select>
        <input
            class="input"
            type="number"
            name="interval_count"
            value="1"
            min="1"
            max="24"
        />
        <input
            class="input"
            type="number"
            name="price_cents"
            value="1200"
            min="0"
            title="Price in cents"
        />
        <input class="input" name="currency" value="USD" maxlength="3" />
        <input
            class="input"
            name="provider_price_id"
            placeholder="Stripe price_..."
        />
        <input class="input" name="badge" placeholder="Badge (e.g. Save 31%)" />
        <label class="check-item"
            ><input type="checkbox" name="is_active" value="true" checked />
            Active</label
        >
        <input class="input" type="number" name="sort" value="10" min="0" />
        <button type="submit" class="btn primary">Save Package</button>
    </form>

    <table class="table mt-1">
        <thead>
            <tr>
                <th>Code</th>
                <th>Plan</th>
                <th>Name</th>
                <th>Interval</th>
                <th>Price</th>
                <th>Stripe Price ID</th>
                <th>Active</th>
            </tr>
        </thead>
        <tbody>
            {% for pkg in packages %}
            <tr>
                <td><code>{{ pkg.code }}</code></td>
                <td>{{ pkg.plan_code }}</td>
                <td>{{ pkg.name }}</td>
                <td>{{ pkg.interval_count }} {{ pkg.interval }}</td>
                <td>
                    {{ "%.2f"|format(pkg.price_cents / 100) }} {{ pkg.currency
                    }}
                </td>
                <td><code>{{ pkg.provider_price_id or "—" }}</code></td>
                <td>
                    <span class="badge"
                        >{{ "active" if pkg.is_active else "hidden" }}</span
                    >
                </td>
            </tr>
            {% endfor %}
        </tbody>
    </table>
</section>
{% endblock %}
```

```html
<!-- ─── app/templates/admin/users.html ──────────────────────────────────────── -->
{% extends "base.html" %} {% block content %}
<div class="row-between">
    <h1>Admin — Users, Subscriptions &amp; Payment Ledger</h1>
    <div class="row">
        <a class="btn" href="/admin/plans">Plans &amp; Packages</a>
        <a class="btn primary" href="/admin/users"
            >Users, Renewals &amp; Ledger</a
        >
    </div>
</div>
{% if msg %}
<div class="alert ok">{{ msg }}</div>
{% endif %} {% if error %}
<div class="alert err">{{ error }}</div>
{% endif %}

<section class="card mt-1">
    <form method="get" action="/admin/users" class="row">
        <input
            class="input"
            name="q"
            value="{{ q }}"
            placeholder="Search by email, name, or UUID"
        />
        <button type="submit" class="btn primary">Search Users</button>
    </form>

    <table class="table mt-1">
        <thead>
            <tr>
                <th>Email</th>
                <th>Role</th>
                <th>Plan</th>
                <th>Expires</th>
                <th>Grant / Renew / Revoke</th>
            </tr>
        </thead>
        <tbody>
            {% for u in users %}
            <tr>
                <td>{{ u.email or u.id }}</td>
                <td><span class="badge">{{ u.role }}</span></td>
                <td>{{ u.effective_plan }} ({{ u.effective_status }})</td>
                <td>{{ u.subscription_end or "—" }}</td>
                <td>
                    <div class="row">
                        <form
                            method="post"
                            action="/admin/subscriptions/grant"
                            class="row"
                        >
                            <input
                                type="hidden"
                                name="csrf_token"
                                value="{{ csrf_token }}"
                            />
                            <input
                                type="hidden"
                                name="user_public_id"
                                value="{{ u.id }}"
                            />
                            <select class="select" name="plan_code">
                                {% for pl in plans %}
                                <option value="{{ pl.code }}">
                                    {{ pl.name }}
                                </option>
                                {% endfor %}
                            </select>
                            <input
                                class="input"
                                type="number"
                                name="days"
                                value="30"
                                min="1"
                                max="3650"
                                style="width:84px"
                            />
                            <button type="submit" class="btn primary">
                                Grant / Renew
                            </button>
                        </form>
                        {% if u.subscription_id %}
                        <form
                            method="post"
                            action="/admin/subscriptions/{{ u.subscription_id }}/revoke"
                        >
                            <input
                                type="hidden"
                                name="csrf_token"
                                value="{{ csrf_token }}"
                            />
                            <button type="submit" class="btn danger">
                                Revoke
                            </button>
                        </form>
                        {% endif %}
                    </div>
                </td>
            </tr>
            {% endfor %}
        </tbody>
    </table>
</section>

<section class="card mt-1">
    <h2>Recent Payments &amp; Manual Grants</h2>
    <table class="table">
        <thead>
            <tr>
                <th>Date</th>
                <th>User</th>
                <th>Type</th>
                <th>Provider</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Description</th>
            </tr>
        </thead>
        <tbody>
            {% for pay in payments %}
            <tr>
                <td>{{ pay.created_at }}</td>
                <td>{{ pay.user_email }}</td>
                <td>{{ pay.kind }}</td>
                <td>{{ pay.provider }}</td>
                <td>{{ pay.amount_display }} {{ pay.currency }}</td>
                <td><span class="badge">{{ pay.status }}</span></td>
                <td>{{ pay.description }}</td>
            </tr>
            {% endfor %}
        </tbody>
    </table>
</section>
{% endblock %}
```

```css
/* ─── app/static/app.css ───────────────────────────────────────────────── */
/* Dark theme palette variables shared across all SSR pages */
:root {
    color-scheme: dark;
    --bg: #0f1117;
    --card: #181b23;
    --border: #2a2f3d;
    --fg: #e7eaf0;
    --muted: #98a2b3;
    --accent: #2f6feb;
    --danger: #d9434e;
}
* {
    box-sizing: border-box;
}
body {
    margin: 0;
    font-family:
        system-ui,
        -apple-system,
        sans-serif;
    background: var(--bg);
    color: var(--fg);
    line-height: 1.5;
}
.topbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 14px 24px;
    border-bottom: 1px solid var(--border);
    background: var(--card);
}
.brand {
    font-weight: 700;
    color: var(--fg);
    text-decoration: none;
    font-size: 1.1rem;
}
.nav a {
    color: var(--muted);
    text-decoration: none;
    margin-left: 16px;
}
.nav a:hover {
    color: var(--fg);
}
.container {
    max-width: 1040px;
    margin: 32px auto;
    padding: 0 16px;
}
.center-screen {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
}
.card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 24px;
}
.card.narrow {
    max-width: 440px;
    margin: 0 auto;
}
.center {
    text-align: center;
}
.grid-2 {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 16px;
}
.grid-form {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 10px;
    align-items: center;
}
.checkbox-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 8px;
}
.check-item {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.9rem;
}
.stack {
    display: flex;
    flex-direction: column;
    gap: 10px;
}
.row {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
}
.row-between {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
}
.mt-1 {
    margin-top: 16px;
}
.muted {
    color: var(--muted);
    font-size: 0.92rem;
}
.price {
    font-size: 1.4rem;
    font-weight: 700;
    margin: 8px 0 14px;
}
.badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: #222634;
    font-size: 0.78rem;
}
.input,
.select {
    padding: 8px 10px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--fg);
    font-size: 0.92rem;
}
.table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 10px;
    font-size: 0.9rem;
}
.table th,
.table td {
    text-align: left;
    padding: 10px 8px;
    border-bottom: 1px solid var(--border);
    vertical-align: middle;
}
.btn {
    display: inline-block;
    padding: 9px 14px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: #222634;
    color: var(--fg);
    cursor: pointer;
    text-decoration: none;
    font-size: 0.92rem;
}
.btn.primary {
    background: var(--accent);
    border-color: var(--accent);
    color: #fff;
}
.btn.danger {
    background: transparent;
    border-color: var(--danger);
    color: #ff8e96;
}
.btn.full {
    width: 100%;
    text-align: center;
}
.alert {
    padding: 10px 14px;
    border-radius: 8px;
    margin-bottom: 14px;
    font-size: 0.92rem;
}
.alert.ok {
    background: #143326;
    border: 1px solid #26734d;
}
.alert.err {
    background: #36191e;
    border: 1px solid #8a2c38;
}
```

</details>

### 5.4 `backend/app/main.py` (Top-Level `app = FastAPI(...)`)

```python
"""FastAPI application entry point (module-level app, not wrapped in a factory)."""

from __future__ import annotations

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

import httpx
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from sqlalchemy import text
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.v1.routers import access, admin, auth, billing
from app.api.web import admin_router as admin_web_router
from app.api.web import router as web_router
from app.core.cache import Counter, MemoryCounter, RedisCounter
from app.core.config import Settings, get_settings
from app.core.database import Database
from app.core.dependencies import AppContext, ContextDep
from app.core.errors import (
    ApiError,
    api_error_handler,
    http_error_handler,
    unhandled_error_handler,
    validation_error_handler,
)
from app.core.middleware import SecurityMiddleware
from app.core.providers import GoogleKeys
from app.core.security import KeyRing

log: logging.Logger = logging.getLogger("quickdb")
BASE_DIR: Path = Path(__file__).resolve().parent           # Resolves `backend/app/` regardless of CWD

settings: Settings = get_settings()                        # Load + validate env / `.env` at import time
keys: KeyRing = KeyRing(settings)                          # Load separate auth & lease Ed25519 keys
db: Database = Database(
    settings.database_url,
    pool_size=settings.db_pool_size,
    max_overflow=settings.db_max_overflow,
    pool_recycle=settings.db_pool_recycle,
)
# Use Redis in multi-worker / production deployments; MemoryCounter only in standalone dev/test
counter: Counter = RedisCounter(settings.redis_url) if settings.redis_url else MemoryCounter()
http: httpx.AsyncClient = httpx.AsyncClient(
    follow_redirects=False,                                # Prevent implicit open redirects inside OAuth client
    headers={"User-Agent": "QuickDB-Backend"},
    limits=httpx.Limits(max_connections=200, max_keepalive_connections=50),
)
templates: Jinja2Templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    # Startup completes before `yield`; cleanly close pooled sockets after `yield`
    yield
    await http.aclose()
    await counter.close()
    await db.dispose()


# Top-level FastAPI instance (NOT wrapped in create_app) so `uvicorn app.main:app` imports directly
app: FastAPI = FastAPI(
    title="QuickDB API & Portal",
    version="0.1.0",
    lifespan=lifespan,
    docs_url=None if settings.is_production else "/docs",       # Disable Swagger UI in production
    redoc_url=None,
    openapi_url=None if settings.is_production else "/openapi.json",
)
app.state.ctx = AppContext(
    settings=settings,
    db=db,
    keys=keys,
    counter=counter,
    http=http,
    google_keys=GoogleKeys(),
    templates=templates,
)
app.add_middleware(SecurityMiddleware)                   # Runs on every request/response (IP, size cap, headers)
app.add_exception_handler(ApiError, api_error_handler)
app.add_exception_handler(RequestValidationError, validation_error_handler)
app.add_exception_handler(StarletteHTTPException, http_error_handler)
app.add_exception_handler(Exception, unhandled_error_handler)
app.mount("/static", StaticFiles(directory=str(BASE_DIR / "static")), name="static")
app.include_router(web_router.router)                      # SSR HTML portal (`/`, `/login`, `/plans`, `/account`, `/billing`)
app.include_router(admin_web_router.router)                # SSR Admin portal (`/admin/plans`, `/admin/users`)
app.include_router(auth.router)                            # Client OAuth/token/session APIs (`/v1/auth/*`)
app.include_router(access.router)                          # Client leases & trial activation (`/v1/access/*`, `/v1/trials/*`)
app.include_router(billing.router)                         # Packages, Stripe Checkout, portal & webhooks (`/v1/billing/*`)
app.include_router(admin.router)                           # Admin Plan/Package/User/Payment REST APIs (`/v1/admin/*`)


@app.get("/healthz", include_in_schema=False)
async def healthz() -> dict[str, bool]:
    # Lightweight process liveness check for Docker/Nginx health probes
    return {"ok": True}


@app.get("/readyz", include_in_schema=False)
async def readyz(context: ContextDep) -> JSONResponse:
    # Verifies live MySQL & Redis connectivity before load balancer routes traffic
    ok_db = True
    try:
        async with context.db.engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
    except Exception:
        ok_db = False
    ok_cache = await context.counter.ping()
    return JSONResponse({"database": ok_db, "cache": ok_cache}, status_code=200 if ok_db else 503)
```

### 5.5 `backend/app/manage.py` & `backend/app/catalog.json`

<details>
<summary>Expand manage.py CLI and catalog.json plan matrix</summary>

```python
# ─── backend/app/manage.py ──────────────────────────────────────────────────
from __future__ import annotations

import asyncio
import sys

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

from app.core.config import get_settings
from app.core.database import Database
from app.domain.entitlements.repository import EntitlementRepository
from app.domain.entitlements.service import EntitlementService
from app.domain.users.repository import UserRepository


def _pem(key: Ed25519PrivateKey) -> str:
    # Serialize private key into single-line PKCS#8 PEM format for `.env`
    return key.private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
    ).decode("ascii")


def generate_keys() -> None:
    # Generate two independent Ed25519 keypairs: one for JWT auth/web cookies, one for leases
    auth: Ed25519PrivateKey = Ed25519PrivateKey.generate()
    lease: Ed25519PrivateKey = Ed25519PrivateKey.generate()
    lease_pub: bytes = lease.public_key().public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    print("AUTH_SIGNING_KEY=" + _pem(auth).replace("\n", "\\n"))
    print("LEASE_SIGNING_KEY=" + _pem(lease).replace("\n", "\\n"))
    print("# Pin in client (src/core/licensing/lease.ts):")
    print(lease_pub.decode("ascii"))


async def seed() -> None:
    # Syncs plans, packages, limits and all 32 free/pro features from `catalog.json` into MySQL/SQLite
    db: Database = Database(get_settings().database_url)
    try:
        async with db.sessionmaker() as session:
            await EntitlementService(EntitlementRepository(session), session).seed_catalog()
        print("Catalog seeded.")
    finally:
        await db.dispose()


async def make_admin(email: str) -> int:
    # Promotes an existing signed-in account to `admin` for `/admin/plans` & `/admin/users` access
    db: Database = Database(get_settings().database_url)
    try:
        async with db.sessionmaker() as session:
            user = await UserRepository(session).get_by_email(email)
            if user is None:
                print(f"User not found for {email}. Sign in once via Google or GitHub first.")
                return 1
            user.role = "admin"
            await session.commit()
            print(f"Promoted {user.email} ({user.public_id}) to admin.")
            return 0
    finally:
        await db.dispose()


def main(argv: list[str]) -> int:
    # Entrypoint invoked as `python -m app.manage [generate-keys|seed|make-admin <email>]`
    if argv[1:] == ["generate-keys"]:
        generate_keys()
        return 0
    if argv[1:] == ["seed"]:
        asyncio.run(seed())
        return 0
    if len(argv) == 3 and argv[1] == "make-admin":
        return asyncio.run(make_admin(argv[2]))
    print("Usage: python -m app.manage [generate-keys|seed|make-admin <email>]")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
```

> **`catalog.json` guide:** `"plans"` defines plan tiers (`free` allows 2 devices & `"tiers": ["free"]`; `pro` allows 5 devices & inherits `["free", "pro"]`). `"packages"` seeds default monthly & yearly SKUs (`pro-monthly`, `pro-yearly`). `"features"` lists the 32 feature IDs matching `src/core/licensing/features.ts` (strict JSON).

```json
{
    "plans": [
        {
            "code": "free",
            "name": "Free",
            "sort": 0,
            "tiers": ["free"],
            "limits": { "active_devices": 2 }
        },
        {
            "code": "pro",
            "name": "Pro",
            "sort": 10,
            "tiers": ["free", "pro"],
            "limits": { "active_devices": 5 }
        }
    ],
    "packages": [
        {
            "code": "pro-monthly",
            "plan_code": "pro",
            "name": "Pro Monthly",
            "interval": "month",
            "interval_count": 1,
            "price_cents": 1200,
            "currency": "USD",
            "badge": "Flexible",
            "is_active": true,
            "sort": 10
        },
        {
            "code": "pro-yearly",
            "plan_code": "pro",
            "name": "Pro Yearly",
            "interval": "year",
            "interval_count": 1,
            "price_cents": 9900,
            "currency": "USD",
            "badge": "Save 31%",
            "is_active": true,
            "sort": 20
        }
    ],
    "features": [
        {
            "id": "connections",
            "name": "Connections & Explorer",
            "tier": "free",
            "category": "Core"
        },
        {
            "id": "table_viewer",
            "name": "Table Viewer (Excel-grid)",
            "tier": "free",
            "category": "Core"
        },
        {
            "id": "query_console",
            "name": "Query Console (multi-tab)",
            "tier": "free",
            "category": "Core"
        },
        {
            "id": "query_builder",
            "name": "Visual Query Builder",
            "tier": "free",
            "category": "Core"
        },
        {
            "id": "saved_queries",
            "name": "Saved Queries",
            "tier": "free",
            "category": "Core"
        },
        {
            "id": "snippets",
            "name": "SQL Snippets",
            "tier": "free",
            "category": "Core"
        },
        {
            "id": "import_export",
            "name": "Import / Export",
            "tier": "free",
            "category": "Core"
        },
        {
            "id": "erd",
            "name": "ERD Viewer",
            "tier": "free",
            "category": "Core"
        },
        {
            "id": "mcp",
            "name": "MCP tools & chat",
            "tier": "free",
            "category": "Core"
        },
        {
            "id": "ml_playground",
            "name": "ML Playground",
            "tier": "free",
            "category": "AI"
        },
        {
            "id": "data_compare",
            "name": "Data Compare",
            "tier": "pro",
            "category": "Productivity"
        },
        {
            "id": "schema_compare",
            "name": "Schema Compare",
            "tier": "pro",
            "category": "Productivity"
        },
        {
            "id": "pivot",
            "name": "Pivot Table",
            "tier": "pro",
            "category": "Productivity"
        },
        {
            "id": "aggregation_builder",
            "name": "Aggregation Builder",
            "tier": "pro",
            "category": "Productivity"
        },
        {
            "id": "code_gen",
            "name": "Code Generator",
            "tier": "pro",
            "category": "Productivity"
        },
        {
            "id": "migration_generator",
            "name": "Migration Generator",
            "tier": "pro",
            "category": "Productivity"
        },
        {
            "id": "seed_data",
            "name": "Seed Data",
            "tier": "pro",
            "category": "Productivity"
        },
        {
            "id": "schema_search",
            "name": "Find in Database",
            "tier": "pro",
            "category": "Productivity"
        },
        {
            "id": "data_profile",
            "name": "Data Profile",
            "tier": "pro",
            "category": "Insights"
        },
        {
            "id": "index_analysis",
            "name": "Index Analysis",
            "tier": "pro",
            "category": "Insights"
        },
        {
            "id": "database_health",
            "name": "Database Health",
            "tier": "pro",
            "category": "Insights"
        },
        {
            "id": "query_profiler",
            "name": "Query Profiler",
            "tier": "pro",
            "category": "Insights"
        },
        {
            "id": "server_monitor",
            "name": "Server Monitor",
            "tier": "pro",
            "category": "Insights"
        },
        {
            "id": "query_history_dashboard",
            "name": "Query History Dashboard",
            "tier": "pro",
            "category": "Insights"
        },
        {
            "id": "dashboards",
            "name": "Multi-chart Dashboards",
            "tier": "pro",
            "category": "Insights"
        },
        {
            "id": "schema_docs",
            "name": "Schema Docs",
            "tier": "pro",
            "category": "Insights"
        },
        {
            "id": "user_privileges",
            "name": "Users & Privileges",
            "tier": "pro",
            "category": "Insights"
        },
        {
            "id": "ai_sql",
            "name": "AI SQL Assistant",
            "tier": "pro",
            "category": "AI"
        },
        { "id": "ai_chat", "name": "AI Chat", "tier": "pro", "category": "AI" },
        {
            "id": "ai_advisor",
            "name": "AI Index/Perf Advisor",
            "tier": "pro",
            "category": "AI"
        },
        {
            "id": "ai_data_quality",
            "name": "AI Data Quality",
            "tier": "pro",
            "category": "AI"
        },
        {
            "id": "ai_schema_docs",
            "name": "AI Schema Documentation",
            "tier": "pro",
            "category": "AI"
        }
    ]
}
```

</details>

---

## Step 6 — High Traffic, Nginx Reverse Proxy, Docker & Security Hardening

### 6.1 High-Traffic Architecture

1. **Multi-worker Uvicorn (`--workers 4`) + Nginx keepalive** handles thousands of concurrent heartbeats/requests without blocking the event loop.
2. **Redis edge + app rate limits**:
    - Nginx `limit_req_zone` stops abusive floods before Python parses JSON.
    - Redis `INCR`/`EXPIRE` limits auth endpoints (`30/min` per IP), trial activation (`10/min` per user), and leases (`120/min` per session).
3. **Redis read-through cache**: `/v1/plans` is cached in Redis for 5 minutes (`cache:v1:plans`) so catalog lookups don't hit MySQL on every open.
4. **MySQL 8.4 connection pooling**: `pool_size=20`, `max_overflow=20`, `pool_pre_ping=True`, `pool_recycle=1800` per worker.
5. **Atomic concurrency safety**: Single-use OAuth states, `auth_codes`, and rotating `refresh_tokens` use conditional `UPDATE ... WHERE used_at/rotated_at IS NULL` + `rowcount == 1`. Simultaneous refreshes from two VS Code windows within 30s return `409 refresh_raced` instead of revoking the session.

### 6.2 `backend/Dockerfile`, `docker-compose.yml`, & `deploy/nginx.conf`

<details>
<summary>Expand Dockerfile, docker-compose.yml, and nginx.conf</summary>

```yaml
# ─── backend/docker-compose.yml ─────────────────────────────────────────────
services:
    api:
        build: . # Build FastAPI container from ./Dockerfile
        restart: unless-stopped
        env_file: .env
        environment:
            APP_ENV: ${APP_ENV:-production}
            DATABASE_URL: mysql+asyncmy://${MYSQL_USER}:${MYSQL_PASSWORD}@mysql:3306/${MYSQL_DATABASE}?charset=utf8mb4
            REDIS_URL: redis://:${REDIS_PASSWORD}@redis:6379/0
            TRUSTED_PROXIES: 172.30.0.10 # Trust only Nginx container static IP for X-Forwarded-For
        depends_on:
            mysql:
                condition: service_healthy # Wait until MySQL passes mysqladmin ping
            redis:
                condition: service_healthy # Wait until Redis responds PONG
        networks: [backend]
        read_only: true # Immutable root FS hardens against runtime writes
        tmpfs: [/tmp]
        security_opt: ["no-new-privileges:true"] # Blocks privilege escalation inside container

    migrate: # One-shot profile for Alembic + catalog seeding
        build: .
        env_file: .env
        environment:
            DATABASE_URL: mysql+asyncmy://${MYSQL_USER}:${MYSQL_PASSWORD}@mysql:3306/${MYSQL_DATABASE}?charset=utf8mb4
        command:
            ["sh", "-c", "alembic upgrade head && python -m app.manage seed"]
        depends_on:
            mysql:
                condition: service_healthy
        networks: [backend]
        profiles: [tools]

    mysql:
        image: mysql:8.4
        restart: unless-stopped
        environment:
            MYSQL_DATABASE: ${MYSQL_DATABASE}
            MYSQL_USER: ${MYSQL_USER}
            MYSQL_PASSWORD: ${MYSQL_PASSWORD}
            MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD}
        command:
            [
                "--character-set-server=utf8mb4",
                "--collation-server=utf8mb4_0900_ai_ci",
            ]
        volumes: [mysql_data:/var/lib/mysql] # Persistent DB storage volume
        healthcheck:
            test:
                [
                    "CMD-SHELL",
                    "mysqladmin ping -h 127.0.0.1 -u$$MYSQL_USER -p$$MYSQL_PASSWORD --silent",
                ]
            interval: 10s
            timeout: 5s
            retries: 10
        networks: [backend]

    redis:
        image: redis:7
        restart: unless-stopped
        command: [
                "redis-server",
                "--requirepass",
                "${REDIS_PASSWORD}",
                "--appendonly",
                "yes",
            ] # Password + AOF persistence
        volumes: [redis_data:/data]
        healthcheck:
            test:
                [
                    "CMD-SHELL",
                    'redis-cli -a "$$REDIS_PASSWORD" --no-auth-warning ping | grep PONG',
                ]
            interval: 10s
            timeout: 3s
            retries: 10
        environment:
            REDIS_PASSWORD: ${REDIS_PASSWORD}
        networks: [backend]

    nginx:
        image: nginx:1.27
        restart: unless-stopped
        ports: ["443:443", "80:80"]
        volumes:
            - ./deploy/nginx.conf:/etc/nginx/nginx.conf:ro
            - ./deploy/certs:/etc/nginx/certs:ro
        depends_on: [api]
        networks:
            backend:
                ipv4_address: 172.30.0.10 # Fixed IP trusted by `api` TRUSTED_PROXIES

volumes:
    mysql_data:
    redis_data:

networks:
    backend:
        ipam:
            config:
                - subnet: 172.30.0.0/24
```

```dockerfile
# Multi-stage slim image running FastAPI as unprivileged non-root UID 10001
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /srv
# Install Python wheels first for layer caching
COPY pyproject.toml ./
RUN pip install --only-binary=:all: .

# Includes app/templates & app/static SSR assets
COPY app ./app
COPY alembic ./alembic
COPY alembic.ini ./

RUN useradd --system --uid 10001 --home /srv quickdb && chown -R quickdb /srv
# Drop root privileges before running Uvicorn
USER quickdb

EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/healthz', timeout=2).status == 200 else 1)"

# 4 Uvicorn workers; proxy/server headers disabled so Nginx controls external headers cleanly
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "4", "--no-proxy-headers", "--no-server-header", "--no-access-log"]
```

```nginx
# ─── deploy/nginx.conf ──────────────────────────────────────────────────────
worker_processes auto;                                     # Match available CPU cores automatically

events {
    worker_connections 4096;                               # High concurrent keepalive socket budget
}

http {
    limit_req_zone $binary_remote_addr zone=auth_ip:10m rate=10r/s;  # Strict flood gate for login/OAuth
    limit_req_zone $binary_remote_addr zone=api_ip:20m rate=60r/s;   # General API + portal rate gate

    # Omit query strings ($uri instead of $request_uri) so `?code=` / `?state=` never hit access logs!
    log_format safe '$remote_addr [$time_local] "$request_method $uri" $status $request_time';
    access_log /var/log/nginx/access.log safe;

    upstream quickdb_api {
        server api:8000;
        keepalive 64;                                      # Persistent upstream connections to Uvicorn workers
    }

    server {
        listen 443 ssl http2;                              # Terminate TLSv1.2/1.3 + HTTP/2 at Nginx edge
        ssl_certificate     /etc/nginx/certs/fullchain.pem;
        ssl_certificate_key /etc/nginx/certs/privkey.pem;
        client_max_body_size 64k;                          # Matches FastAPI SecurityMiddleware max_body_bytes

        location ^~ /static/ {
            # Cache SSR CSS assets aggressively at edge & browser
            proxy_pass http://quickdb_api;
            proxy_http_version 1.1;
            proxy_set_header Connection "";
            proxy_set_header Host $host;
            expires 7d;
            add_header Cache-Control "public, max-age=604800";
        }

        location ~ ^/(v1/auth/|web/auth/|oauth/callback/web) {
            # Edge rate limit protecting OAuth/token/SSR auth routes
            limit_req zone=auth_ip burst=20 nodelay;
            proxy_pass http://quickdb_api;
            proxy_http_version 1.1;
            proxy_set_header Connection "";
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header Host $host;
        }

        location / {
            # Proxy remaining API & SSR pages (`/`, `/login`, `/plans`, `/account`, `/v1/access/*`)
            limit_req zone=api_ip burst=100 nodelay;
            proxy_pass http://quickdb_api;
            proxy_http_version 1.1;
            proxy_set_header Connection "";
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header Host $host;
        }
    }
}
```

</details>

---

## Step 7 — VS Code Extension & Desktop Wiring (Mandatory Login + Offline Lock + Opt-In Trial)

This section maps directly to QuickDB's existing client files so **login is mandatory**, **Google/GitHub open in browser and return/close automatically**, **90-day trial is opt-in**, and **offline or signed-out state locks all tabs with the exact same lock message**.

### 7.1 Enable Mandatory Login & Server URL (`src/core/apiBase.ts`)

```ts
export function apiBaseUrl(): string {
    // Deployed HTTPS API/Portal URL (override locally with QUICKDB_API_URL=http://127.0.0.1:8000)
    return process.env.QUICKDB_API_URL || "https://api.quickdb.dev";
}

export function isLoginRequired(): boolean {
    // Unconditionally true: unauthenticated and offline tabs stay locked
    return true;
}

export function isLocalBackend(): boolean {
    return (
        apiBaseUrl().startsWith("http://127.0.0.1") ||
        apiBaseUrl().startsWith("http://localhost")
    );
}
```

### 7.2 Extension Login & Logout (`src/commands/index.ts` + `src/services/AuthUriHandler.ts`)

```ts
// ─── src/commands/index.ts (Login + Explicit Logout) ─────────────────────────
async function startOAuthSignIn(
    context: vscode.ExtensionContext,
    backend: BackendClient,
    provider?: "github" | "google",
): Promise<void> {
    // 1) Ask user whether to connect GitHub or Google (unless already clicked from panel button)
    const chosen =
        provider ??
        (
            await vscode.window.showQuickPick(
                [
                    {
                        label: "$(mark-github) Continue with GitHub",
                        provider: "github" as const,
                    },
                    {
                        label: "$(globe) Continue with Google",
                        provider: "google" as const,
                    },
                ],
                { placeHolder: "Sign in to QuickDB" },
            )
        )?.provider;
    if (!chosen) return;

    // 2) Generate ephemeral PKCE secret (verifier) + public S256 hash (challenge) + CSRF state
    const crypto = await import("node:crypto");
    const verifier = crypto.randomBytes(32).toString("base64url");
    const challenge = crypto
        .createHash("sha256")
        .update(verifier, "ascii")
        .digest("base64url");
    const state = crypto.randomBytes(24).toString("base64url");

    // 3) Reuse per-install ID (cleared only when extension is uninstalled/reinstalled)
    let installId = context.globalState.get<string>("quickdb.installId");
    if (!installId) {
        installId = crypto.randomBytes(24).toString("base64url");
        await context.globalState.update("quickdb.installId", installId);
    }

    // 4) Build VS Code / Cursor / Windsurf deep-link URI handled by AuthUriHandler
    const callbackUri = await vscode.env.asExternalUri(
        vscode.Uri.parse(`${vscode.env.uriScheme}://quickdb.quickdb/auth`),
    );
    const redirectUri = callbackUri.toString(true);

    // 5) Persist verifier/state in SecretStorage for 5m until browser callback returns
    await context.secrets.store(
        "quickdb.pendingOAuth",
        JSON.stringify({
            verifier,
            state,
            installId,
            expiresAt: Date.now() + 300_000,
        }),
    );

    // 6) Ask FastAPI backend to start OAuth transaction and open system browser to Google/GitHub
    const txn = await backend.request<{ authorization_url: string }>(
        "POST",
        "/v1/auth/transactions",
        {
            provider: chosen,
            code_challenge: challenge,
            code_challenge_method: "S256",
            state,
            redirect_uri: redirectUri,
            install_id: installId,
            client: {
                kind: vscode.env.uriScheme,
                version:
                    vscode.extensions.getExtension("quickdb.quickdb")
                        ?.packageJSON.version ?? "1.2.26",
            },
        },
        { auth: false },
    );
    await vscode.env.openExternal(
        vscode.Uri.parse(txn.authorization_url, true),
    );
}

// Explicit logout command: revokes server session, wipes local secrets & locks open webviews
registerGatedCommand("quickdb.backendSignOut", async () => {
    const choice = await vscode.window.showWarningMessage(
        "Sign out of QuickDB on this device?",
        { modal: true },
        "Sign Out",
    );
    if (choice !== "Sign Out") return;
    await backendClient.logout("logout"); // Revokes session server-side + clears SecretStorage
    await getSharedAccessGate()?.syncContextKey(); // Sets quickdb.signedIn = false
    broadcastSignedOut(); // Immediately locks already-open tabs
    getSharedConnectionsWebviewProvider()?.sendConnections(); // Updates sidebar to show Sign In
    vscode.window.showInformationMessage("Signed out of QuickDB.");
});
```

```ts
// ─── src/services/AuthUriHandler.ts ─────────────────────────────────────────
import * as os from "node:os";
import * as vscode from "vscode";
import { BackendClient } from "./BackendClient";
import { getSharedAccessGate } from "./AccessGate";
import { getSharedConnectionsWebviewProvider } from "../providers/ConnectionsWebviewProvider";
import { broadcastSignedIn } from "../webview/panelRegistry";

export class AuthUriHandler implements vscode.UriHandler {
    constructor(
        private readonly context: vscode.ExtensionContext,
        private readonly client: BackendClient,
    ) {}

    public async handleUri(uri: vscode.Uri): Promise<void> {
        // Invoked automatically when browser bridge page opens `vscode://quickdb.quickdb/auth?...`
        if (!uri.path.startsWith("/auth")) return;
        const rawQuery =
            uri.query ||
            (uri.path.includes("%3F") ? uri.path.split("%3F")[1] : "");
        const query = new URLSearchParams(rawQuery);
        const error = query.get("error");
        if (error) {
            vscode.window.showErrorMessage(`QuickDB sign-in failed: ${error}`);
            return;
        }
        const code = query.get("code");
        const state = query.get("state");
        // Read & delete single-use PKCE handshake record immediately
        const pendingRaw = await this.context.secrets.get(
            "quickdb.pendingOAuth",
        );
        await this.context.secrets.delete("quickdb.pendingOAuth");

        if (!code || !state || !pendingRaw) {
            vscode.window.showErrorMessage(
                "QuickDB sign-in session expired. Please try again.",
            );
            return;
        }
        const pending = JSON.parse(pendingRaw) as {
            verifier: string;
            state: string;
            installId: string;
            expiresAt: number;
        };
        // Verify CSRF state matches and transaction is within 5-minute TTL
        if (pending.state !== state || Date.now() > pending.expiresAt) {
            vscode.window.showErrorMessage(
                "QuickDB sign-in state mismatch or expired.",
            );
            return;
        }

        // Exchange one-time code + secret code_verifier for tokens + device UUID
        const data = await this.client.request<{
            access_token: string;
            refresh_token: string;
            device_id: string;
            user: { id: string; email: string; name?: string | null };
        }>(
            "POST",
            "/v1/auth/token",
            {
                code,
                code_verifier: pending.verifier,
                device: {
                    install_id: pending.installId,
                    name: os.hostname(),
                    os: process.platform,
                    editor: vscode.env.uriScheme,
                },
            },
            { auth: false },
        );

        // Persist credentials into OS Keychain (SecretStorage), verify live lease & unlock all UI tabs
        await this.client.adoptSession(
            data.access_token,
            data.refresh_token,
            data.device_id,
            data.user,
        );
        await getSharedAccessGate()?.verifyLive();
        getSharedConnectionsWebviewProvider()?.sendConnections();
        broadcastSignedIn();
        vscode.window.showInformationMessage("Signed in to QuickDB!");
    }
}
```

### 7.3 Token Auto-Refresh & Never-Logout-on-Expiry (`src/services/BackendClient.ts`)

Guarantees **expired access tokens and temporary network outages NEVER log the user out**:

1. **Proactive refresh** whenever the JWT `exp` claim has `< 90s` left.
2. **Reactive `401` single-flight refresh + replay** on expired/key-rotated JWTs.
3. **Multi-window `409 refresh_raced` recovery + `secrets.onDidChange` sync** across VS Code windows sharing the same OS Keychain.
4. **Never wipe `refresh_token`** on offline timeouts, `5xx` server restarts, or normal feature `403`s (`pro_required`, `device_limit`, `rate_limited`). Clear session **only** on explicit logout, reinstall reset, or terminal revocation codes (`session_revoked`, `session_expired`, `invalid_token`, `suspended`, `account_closed`).

```ts
// ─── src/services/BackendClient.ts (Auto-Refresh, Race Recovery & Revoke) ───
type RefreshOutcome = { ok: true } | { ok: false; terminal: boolean };

class HttpApiError extends Error {
	// Carries HTTP status + backend machine code so retry logic knows permanent kills vs transient errors
	constructor(
		public readonly status: number,
		public readonly code: string | undefined,
		message: string,
	) {
		super(message);
	}
}

// ONLY these backend codes mean the session itself is dead and local tokens must be wiped
const TERMINAL_AUTH_CODES = new Set([
	"session_revoked",
	"session_expired",
	"invalid_token",
	"suspended",
	"account_closed",
]);

function isTokenExpiringSoon(jwt: string, skewMs = 90_000): boolean {
	// Decode unverified JWT `exp` locally solely to decide whether to preemptively refresh
	try {
		const [, payloadB64] = jwt.split(".");
		if (!payloadB64) return true;
		const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as { exp?: number };
		if (typeof payload.exp !== "number") return true;
		return payload.exp * 1000 - Date.now() < skewMs;
	} catch {
		return true;
	}
}

// Inside BackendClient class:
private static readonly TOKEN_KEY = "quickdb.backendToken";
private static readonly REFRESH_KEY = "quickdb.backendRefreshToken";
private static readonly DEVICE_ID_KEY = "quickdb.backendDeviceId";
private static readonly LEASE_KEY = "quickdb.backendLease";
private _refreshing: Promise<RefreshOutcome> | undefined;  // Single-flight promise shared across parallel requests

public watchSecretChanges(): vscode.Disposable {
	// Sync sign-out and rotated tokens immediately across multiple open VS Code windows
	return this.context.secrets.onDidChange(async (e) => {
		if (e.key === BackendClient.TOKEN_KEY || e.key === BackendClient.REFRESH_KEY) {
			const hasRefresh = Boolean(await this.getRefreshToken());
			if (!hasRefresh && this._user) {
				await this.setUser(null);
			}
			this.fire();
		}
	});
}

public async hasSessionTokens(): Promise<boolean> {
	// Returns true even if 15m access JWT is missing/expired as long as refreshToken exists
	return Boolean((await this.getToken()) || (await this.getRefreshToken()));
}

public async adoptSession(
	accessToken: string,
	refreshToken: string,
	deviceId: string,
	user: BackendUser,
): Promise<void> {
	// Save new credentials into OS Keychain & cache user profile
	await this.context.secrets.store(BackendClient.TOKEN_KEY, accessToken);
	await this.context.secrets.store(BackendClient.REFRESH_KEY, refreshToken);
	await this.context.secrets.store(BackendClient.DEVICE_ID_KEY, deviceId);
	await this.setUser(user);
	this.fire();
}

public async clearSession(): Promise<void> {
	// Wipe every local auth artifact (called ONLY on logout, reinstall, or terminal server kill)
	await this.context.secrets.delete(BackendClient.TOKEN_KEY);
	await this.context.secrets.delete(BackendClient.REFRESH_KEY);
	await this.context.secrets.delete(BackendClient.DEVICE_ID_KEY);
	await this.context.secrets.delete(BackendClient.LEASE_KEY);
	await this.setUser(null);
	this.fire();
}

private async refreshSessionOnce(refreshToken: string, deviceId: string): Promise<{
	access_token: string;
	refresh_token: string;
	device_id: string;
	user: BackendUser;
}> {
	// Calls /v1/auth/refresh with noRetry=true so failed refreshes never recurse infinitely
	return this.request(
		"POST",
		"/v1/auth/refresh",
		{ refresh_token: refreshToken, device_id: deviceId },
		{ auth: false, noRetry: true },
	);
}

public async refreshSession(): Promise<RefreshOutcome> {
	// Reuse any active in-flight refresh promise so concurrent panels don't race-rotate twice
	if (this._refreshing) return this._refreshing;
	this._refreshing = (async (): Promise<RefreshOutcome> => {
		const refreshToken = await this.context.secrets.get(BackendClient.REFRESH_KEY);
		const deviceId = await this.context.secrets.get(BackendClient.DEVICE_ID_KEY);
		if (!refreshToken || !deviceId) {
			return { ok: false, terminal: true };
		}
		try {
			const data = await this.refreshSessionOnce(refreshToken, deviceId);
			await this.adoptSession(data.access_token, data.refresh_token, data.device_id, data.user);
			return { ok: true };
		} catch (err) {
			// Concurrent VS Code window just rotated the token inside 30s grace -> re-read OS Keychain
			if (err instanceof HttpApiError && err.status === 409 && err.code === "refresh_raced") {
				await new Promise((r) => setTimeout(r, 250));
				const latestRefresh = await this.context.secrets.get(BackendClient.REFRESH_KEY);
				const latestToken = await this.context.secrets.get(BackendClient.TOKEN_KEY);
				if (latestToken && !isTokenExpiringSoon(latestToken, 15_000)) {
					this.fire();
					return { ok: true };
				}
				if (latestRefresh && latestRefresh !== refreshToken) {
					try {
						const retried = await this.refreshSessionOnce(latestRefresh, deviceId);
						await this.adoptSession(retried.access_token, retried.refresh_token, retried.device_id, retried.user);
						return { ok: true };
					} catch (retryErr) {
						err = retryErr;
					}
				}
			}
			// NEVER wipe refresh_token on offline timeouts / 5xx / 429 — ONLY on terminal revocation codes
			if (
				err instanceof HttpApiError &&
				(err.status === 401 || err.status === 403) &&
				err.code &&
				TERMINAL_AUTH_CODES.has(err.code)
			) {
				await this.clearSession();
				return { ok: false, terminal: true };
			}
			return { ok: false, terminal: false };
		} finally {
			this._refreshing = undefined;
		}
	})();
	return this._refreshing;
}

public async request<T = unknown>(
	method: string,
	path: string,
	body?: unknown,
	opts?: { auth?: boolean; noRetry?: boolean },
): Promise<T> {
	if (!isLoginRequired()) {
		throw new Error("Backend communication is disabled in local offline mode.");
	}
	const auth = opts?.auth !== false;
	let token = auth ? await this.getToken() : undefined;

	// 1) Proactive refresh BEFORE sending HTTP request if access JWT is missing or < 90s from expiry
	if (auth && !opts?.noRetry && (!token || isTokenExpiringSoon(token))) {
		const hasRefresh = Boolean(await this.context.secrets.get(BackendClient.REFRESH_KEY));
		if (hasRefresh) {
			const refreshed = await this.refreshSession();
			if (refreshed.ok) {
				token = await this.getToken();
			} else if (refreshed.terminal) {
				throw new HttpApiError(401, "session_expired", "Sign in to QuickDB.");
			} else if (!token) {
				throw new Error("Offline — keeping session until connection returns.");
			}
		}
	}
	if (auth && !token) throw new Error("Not signed in to QuickDB.");

	// 2) Send HTTP request with 10s AbortController timeout so offline calls fail promptly
	const ctrl = new AbortController();
	const timer = setTimeout(() => ctrl.abort(), 10_000);
	let res: Response;
	try {
		res = await fetch(`${this.baseUrl().replace(/\/+$/, "")}${path}`, {
			method,
			headers: {
				"content-type": "application/json",
				...(token ? { authorization: `Bearer ${token}` } : {}),
			},
			body: body !== undefined ? JSON.stringify(body) : undefined,
			signal: ctrl.signal,
		});
	} catch (e) {
		const reason = ctrl.signal.aborted ? "timed out after 10s" : e instanceof Error ? e.message : "network error";
		throw new Error(`Can't reach QuickDB API — ${reason}`);
	} finally {
		clearTimeout(timer);
	}

	const text = await res.text();
	let data: unknown;
	try {
		data = text ? JSON.parse(text) : undefined;
	} catch {
		data = undefined;
	}

	if (!res.ok) {
		const payload = data as { detail?: string; code?: string; message?: string; error?: { code?: string; message?: string } } | undefined;
		const code = payload?.error?.code ?? payload?.code;
		const message = payload?.error?.message ?? payload?.detail ?? payload?.message ?? `Request failed (${res.status})`;

		// 3) Reactive 401 refresh & replay (expired access token NEVER causes sign-out)
		if (res.status === 401 && auth && !opts?.noRetry) {
			const terminalAuthKill = code === "session_revoked" || code === "session_expired";
			if (!terminalAuthKill) {
				const outcome = await this.refreshSession();
				if (outcome.ok) {
					return this.request<T>(method, path, body, { ...opts, noRetry: true });
				}
				if (outcome.terminal) {
					await this.clearSession();
				}
				throw new HttpApiError(res.status, code, message);
			}
			await this.clearSession();
		} else if (res.status === 403 && (code === "suspended" || code === "account_closed")) {
			// Feature/plan 403s (e.g. pro_required, device_limit) MUST NOT log the user out!
			await this.clearSession();
		}
		throw new HttpApiError(res.status, code, message);
	}
	return data as T;
}

public async logout(reason: "logout" | "reinstall" = "logout"): Promise<void> {
	// Revoke server session first (fallback to /v1/auth/revoke if access JWT already expired)
	try {
		const token = await this.getToken();
		const refreshToken = await this.context.secrets.get(BackendClient.REFRESH_KEY);
		const deviceId = await this.context.secrets.get(BackendClient.DEVICE_ID_KEY);
		if (reason === "logout" && token && !isTokenExpiringSoon(token, 5_000)) {
			await this.request("POST", "/v1/auth/logout", undefined, { noRetry: true });
		} else if (refreshToken && deviceId) {
			await this.request(
				"POST",
				"/v1/auth/revoke",
				{ refresh_token: refreshToken, device_id: deviceId, reason },
				{ auth: false, noRetry: true },
			);
		}
	} catch {
		/* Offline or expired — still wipe local credentials in finally{} */
	} finally {
		await this.clearSession();
	}
}
```

### 7.4 Require Re-Login After Extension Uninstall / Reinstall (`src/services/InstallLifecycle.ts` & `src/extension.ts`)

Because VS Code intentionally keeps `SecretStorage` (OS Keychain) and `globalState` (`state.vscdb`) intact when a user clicks **Uninstall**, simply deleting & reinstalling the extension would otherwise leave the old `refresh_token` and `installId` active.

`InstallLifecycle` prevents silent auto-login after uninstall/reinstall **without** writing into signed/read-only extension bundles and **without** logging users out on normal restarts:

```ts
// ─── src/services/InstallLifecycle.ts ────────────────────────────────────────
import * as fs from "node:fs";
import * as vscode from "vscode";
import type { BackendClient } from "./BackendClient";

const INSTALL_FP_KEY = "quickdb.installFingerprint"; // Keychain stamp bound to current install folder

function computeInstallFingerprint(context: vscode.ExtensionContext): string {
    // Read directory stat (read-only: safe in signed VSIX & NixOS/read-only stores)
    const dirStat = fs.statSync(context.extensionPath);
    const createdMs = Math.trunc(dirStat.birthtimeMs || dirStat.ctimeMs || 0);
    const version = String(context.extension.packageJSON?.version ?? "0.0.0");
    // Dev/inode + extract creation time stay identical across restarts, change on uninstall + reinstall
    return `${context.extensionPath}|${version}|${dirStat.dev}:${dirStat.ino}:${createdMs}`;
}

/**
 * Run in `activate()` BEFORE constructing `AccessGate`.
 *
 * - Normal VS Code restarts/reloads: install directory `dev:ino:birthtimeMs` matches -> stays signed in.
 * - Uninstall + Reinstall (new install dir inode/ctime, or orphaned Keychain tokens without matching stamp):
 *   revokes the old server session (`reason: "reinstall"`), deletes local tokens/lease/installId,
 *   and stamps the new install so the user must sign in again.
 */
export async function ensureCurrentInstallSession(
    context: vscode.ExtensionContext,
    client: BackendClient,
): Promise<void> {
    // Skip install reset during local F5 Extension Development Host debugging
    if (context.extensionMode === vscode.ExtensionMode.Development) {
        return;
    }
    const currentFp = computeInstallFingerprint(context);
    const previousFp = await context.secrets.get(INSTALL_FP_KEY);

    if (previousFp === currentFp) {
        return; // Same installation -> keep user logged in
    }

    // Uninstall/reinstall detected: revoke prior server session & clear persisted Keychain/globalState tokens
    const hadStoredAuth =
        (await client.hasSessionTokens()) || Boolean(client.currentUser);
    if (hadStoredAuth) {
        await client.logout("reinstall");
        await context.secrets.delete("quickdb.pendingOAuth");
        await context.globalState.update("quickdb.installId", undefined);
    }
    await context.secrets.store(INSTALL_FP_KEY, currentFp);
}
```

Wire in `src/extension.ts` (`activate`):

```ts
const backendClient = new BackendClient(context);
await ensureCurrentInstallSession(context, backendClient); // 1) Clear stale credentials BEFORE AccessGate loads
context.subscriptions.push(backendClient.watchSecretChanges()); // 2) Sync token refresh/logout across windows
const accessGate = new AccessGate(context, backendClient);
setSharedAccessGate(accessGate);
context.subscriptions.push(accessGate.watch()); // 3) Start 60s live lease/connectivity heartbeat
```

### 7.5 Offline & Unauthenticated Tab Locking (`src/services/AccessGate.ts` + `src/webview/reactWebview.ts` + `webview-ui/src/App.tsx`)

To enforce **"user must login required AND offline app tab not open or show message same as login"** while keeping active users logged in when access tokens rotate:

```ts
// ─── src/services/AccessGate.ts (Mandatory Login + Offline Fail-Closed) ─────
async check(commandId?: string): Promise<{ allowed: boolean; reason?: "signed_in" | "exempt" | "offline" | "blocked" }> {
	if (!isLoginRequired()) return { allowed: true, reason: "exempt" };
	if (commandId && ALWAYS_ALLOWED.has(commandId)) return { allowed: true, reason: "exempt" };
	// Block immediately if neither access token nor refresh token exists
	if (!(await this.backend.hasSessionTokens())) return { allowed: false, reason: "blocked" };

	// Short Ed25519 lease expired (or never issued) -> verify online & auto-refresh JWT if needed
	if (!this.leaseHolder.current()) {
		const liveOk = await this.verifyLive();
		if (!liveOk) {
			return {
				allowed: false,
				// Preserve refreshToken while offline; report offline vs blocked appropriately
				reason: !(await this.backend.hasSessionTokens()) ? "blocked" : this.lastNetworkError ? "offline" : "blocked",
			};
		}
	}
	return { allowed: true, reason: "signed_in" };
}

export function isGateBlockedSync(): boolean {
	if (!isLoginRequired()) return false;
	if (!sharedGate) return true;                            // Fail CLOSED while gate warms up so locked tabs never flash open
	return sharedGate.lastKnownAllowed !== true;
}
```

- In `src/webview/reactWebview.ts` & `webview-ui/src/App.tsx`:
    - Exempt only `"backend"`, `"plans"`, and `"connections-sidebar"`.
    - When `isGateBlockedSync()` is `true` (signed out **or** offline / lease expired), `getReactWebviewHtml(...)` returns `signInWallHtml(...)` so gated tabs never open.
    - On the 60s heartbeat (`AccessGate.verifyLive()`), `BackendClient.refreshMe()` refreshes an expired 15m access JWT transparently via `/v1/auth/refresh` (never logging out on token expiry). Only if **offline** (heartbeat + lease renewal fails) or **terminally signed out / revoked**, `AccessGate` sets `contextKeySet = false` and calls `broadcastSignedOut()`, immediately locking any already-open tabs with `SignedOutLock`:
        - Message: **"Sign in & internet connection required to use QuickDB"**
        - Buttons: **"Sign in with Google"**, **"Sign in with GitHub"**, and **"Retry Connection"** (plus optional **"Export my data"**).

### 7.6 Opt-In 90-Day Pro Trial & Web Billing UI (`webview-ui/src/views/Plans/index.tsx`)

- On sign-up, `user.plan === "free"` and `user.trial_eligible === true`.
- Only when `user.plan === "free" && user.trial_eligible` is `true`, display **"Activate 90-Day Free Pro Trial (One-Time)"**.
- Clicking it calls `POST /v1/trials/activate`, refreshes the signed lease (`POST /v1/access/lease`), and unlocks Pro features immediately.
- Add **"Upgrade / Manage Billing"** link (`vscode.env.openExternal(vscode.Uri.parse(`${API_URL}/billing`))`) so users can switch monthly/yearly packages, view payment invoices, or cancel/resume renewals in the SSR portal.

### 7.7 Electron Desktop: Refresh, Logout & Reinstall Reset (`desktop/auth.js` & `desktop/main.js`)

- **Protocol return**: Register `app.setAsDefaultProtocolClient("quickdb")` so `quickdb://auth/callback?code=...&state=...` routes back to Desktop after Google/GitHub login in the system browser.
- **Silent refresh on `401` (never log out on expiry or offline)**: Single-flight `refreshSession(apiUrl)` exchanges `{ refresh_token, device_id }` at `POST /v1/auth/refresh` and replays the failed request; offline/`5xx` keeps `auth.bin` intact while locking tabs via `hasValidLease()`.
- **Reinstall reset without breaking macOS code signatures**: Compare `fs.statSync(process.execPath)` (`dev:ino:birthtimeMs`) against `installFingerprint` stored inside `auth.bin` on packaged launch (`app.isPackaged`), plus set `nsis.deleteAppDataOnUninstall: true` in Windows packaging.
- **Offline / signed-out tab lock**: Block `shell:openTab` and DB IPC calls in `desktop/main.js` whenever `!auth.isSignedIn() || !auth.hasValidLease()`, sending `{ command: "signedOut", reason: "offline_or_signed_out" }`.

```js
// ─── desktop/auth.js (Refresh + 401 Retry + Revoke + Reinstall Fingerprint) ─
const TERMINAL_CODES = new Set([
    "session_revoked",
    "session_expired",
    "invalid_token",
    "suspended",
    "account_closed",
]);
let refreshingPromise = null; // Deduplicates parallel refresh calls inside Desktop main process

function desktopInstallFingerprint() {
    // Stat packaged app executable rather than writing inside `.app` bundle (preserves macOS notarization)
    const st = fs.statSync(process.execPath);
    return `${process.execPath}|${st.dev}:${st.ino}:${Math.trunc(st.birthtimeMs || st.ctimeMs || 0)}`;
}

async function ensureDesktopInstallSession(apiUrl) {
    // Clears persisted `<userData>/auth.bin` & revokes server session after Desktop uninstall + reinstall
    if (!app || !app.isPackaged) return;
    const s = load();
    const fp = desktopInstallFingerprint();
    if (s && s.installFingerprint !== fp) {
        if (s.refreshToken && s.deviceId) {
            await apiRequest(
                apiUrl,
                "POST",
                "/v1/auth/revoke",
                {
                    refresh_token: s.refreshToken,
                    device_id: s.deviceId,
                    reason: "reinstall",
                },
                { auth: false, noRetry: true },
            ).catch(() => {});
        }
        signOut();
    }
}

async function refreshSession(apiUrl) {
    // Exchanges refresh_token -> new access_token without forcing re-login when JWT expires
    if (refreshingPromise) return refreshingPromise;
    refreshingPromise = (async () => {
        const s = load();
        if (!s || !s.refreshToken || !s.deviceId)
            return { ok: false, terminal: true };
        try {
            const data = await apiRequest(
                apiUrl,
                "POST",
                "/v1/auth/refresh",
                { refresh_token: s.refreshToken, device_id: s.deviceId },
                { auth: false, noRetry: true },
            );
            setSession({
                ...s,
                token: data.access_token,
                refreshToken: data.refresh_token,
                deviceId: data.device_id,
                user: data.user,
                installFingerprint: desktopInstallFingerprint(),
            });
            return { ok: true };
        } catch (e) {
            if (
                (e.status === 401 || e.status === 403) &&
                TERMINAL_CODES.has(e.code)
            ) {
                signOut(); // Only wipe auth.bin on confirmed revocation/expiry
                return { ok: false, terminal: true };
            }
            return { ok: false, terminal: false }; // Offline / 5xx: preserve auth.bin until online
        } finally {
            refreshingPromise = null;
        }
    })();
    return refreshingPromise;
}

// Inside apiRequest(apiUrl, method, route, body, opts = {}): on 401 (except terminal kill),
// call `const out = await refreshSession(apiUrl);` and if `out.ok`, replay with `{ ...opts, noRetry: true }`.
```
