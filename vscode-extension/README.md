# QuickDB VS Code Extension Client

Reference TypeScript VS Code extension client wired to the Next.js 16 `/api/quickdb/*` and `/quickdb/*` platform:

- **30-Second One-Time Launch URL (`Open in Browser` / `Copy URL`)** via `POST /api/quickdb/v1/extension/authorize`
- **RFC 8252 `127.0.0.1` Ephemeral Callback + PKCE (`S256`) + Constant-Time `state` Check**
- **Unified Old/New Account Onboarding (Step 1 Terms+Name -> Step 2 Designation -> Step 3 Plan)**
- **Persistent Login via VS Code `SecretStorage`** + Single-Flight Refresh (`TokenManager`)
- **Fail-Closed Feature Guard** (`FeatureGuard` blocks paid actions when offline, suspended, or expired)
- **Preference Sync** (`Appearance`, `Personalization`, `Voice`, `Pets`, `Keyboard`)
