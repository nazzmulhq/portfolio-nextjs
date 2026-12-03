# QuickDB ডেটাবেজ গাইড (বাংলা) — `u928338536_quickdb`

> **কানেকশন:** `MysqlQuickdb` (MySQL / InnoDB · `srv1389.hstgr.io`) · QuickDB MCP (`quickdb_schema_docs` এবং `quickdb_execute_query`) দিয়ে লাইভ ইনস্পেক্ট করা হয়েছে
> **মোট পরিসংখ্যান:** **৩৭টি টেবিল** · **২৮০টি কলাম** · **২৫টি Foreign Key** · **৫০টি Index** · **১৩টি JSON `CHECK` কনস্ট্রেইন্ট** · **~1.4 MB**

---

## ডোমেইন অনুযায়ী সংক্ষিপ্ত চিত্র

| ডোমেইন | টেবিল সংখ্যা | মূল কাজ |
| --- | ---: | --- |
| [১. ইউজার আইডেন্টিটি, প্রোফাইল ও RBAC](#১-ইউজার-আইডেন্টিটি-প্রোফাইল-ও-rbac) | ৬ | ইউজার অ্যাকাউন্ট, OAuth লিংক, রোল, পারমিশন এবং রোল অ্যাসাইনমেন্ট |
| [২. ওয়েব অথেনটিকেশন, সেশন ও MFA](#২-ওয়েব-অথেনটিকেশন-সেশন-ও-mfa) | ৪ | ব্রাউজার সেশন, CSRF, ম্যাজিক লিংক লগইন, TOTP MFA এবং লগইন হিস্ট্রি |
| [৩. VS Code এক্সটেনশন অথ, ডিভাইস ও টোকেন](#৩-vs-code-এক্সটেনশন-অথ-ডিভাইস-ও-টোকেন) | ৫ | PKCE লগইন হ্যান্ডশেক, অ্যাক্টিভ ডিভাইস ট্র্যাকিং, রিফ্রেশ টোকেন রোটেশন ও রিভোকেশন |
| [৪. প্ল্যান, সাবস্ক্রিপশন, বিলিং ও এনটাইটেলমেন্ট](#৪-প্ল্যান-সাবস্ক্রিপশন-বিলিং-ও-এনটাইটেলমেন্ট) | ৬ | প্রাইসিং প্ল্যান, ফিচার লিমিট, সাবস্ক্রিপশন, পেমেন্ট ও Stripe ওয়েবহুক |
| [৫. AI কনভারসেশন ও ইউজেজ কোটা](#৫-ai-কনভারসেশন-ও-ইউজেজ-কোটা) | ২ | AI চ্যাট থ্রেড (আর্কাইভ/সফট-ডিলিট) এবং দৈনিক রিকোয়েস্ট ও টোকেন হিসাব |
| [৬. ইউজার সেটিংস, প্যারেন্টাল কন্ট্রোল ও ট্রাস্টেড কন্টাক্ট](#৬-ইউজার-সেটিংস-প্যারেন্টাল-কন্ট্রোল-ও-ট্রাস্টেড-কন্টাক্ট) | ৩ | ৭ ধরনের সেটিংস JSON, গার্ডিয়ান রেস্ট্রিকশন এবং ট্রাস্টেড রিকভারি কন্টাক্ট |
| [৭. প্রাইভেসি কন্ট্রোল, ডেটা এক্সপোর্ট ও ফাইল স্টোরেজ](#৭-প্রাইভেসি-কন্ট্রোল-ডেটা-এক্সপোর্ট-ও-ফাইল-স্টোরেজ) | ৪ | টেলিমেট্রি/রিটেনশন সেটিংস, GDPR এক্সপোর্ট জব, ফাইল মেটাডেটা ও বাইনারি BLOB স্টোরেজ |
| [৮. সিকিউরিটি, রেট লিমিটিং, নোটিফিকেশন ও সিস্টেম ইনফ্রা](#৮-সিকিউরিটি-রেট-লিমিটিং-নোটিফিকেশন-ও-সিস্টেম-ইনফ্রা) | ৭ | অ্যাডমিন অডিট লগ, সিকিউরিটি ইভেন্ট, রেট লিমিট, Redis-ফলব্যাক KV ও মাইগ্রেশন |

---

## এনটিটি রিলেশনশিপ ডায়াগ্রাম (২৫টি Foreign Key)

```mermaid
erDiagram
    users ||--o{ oauth_accounts : "user_id"
    users ||--o{ user_roles : "user_id"
    roles ||--o{ user_roles : "role_id"
    roles ||--o{ role_permissions : "role_id"
    permissions ||--o{ role_permissions : "permission_id"

    users ||--o{ web_sessions : "user_id"
    users ||--o| mfa_credentials : "user_id"

    users ||--o{ extension_authorization_codes : "user_id"
    users ||--o{ extension_devices : "user_id"
    users ||--o{ extension_refresh_tokens : "user_id"
    extension_devices ||--o{ extension_refresh_tokens : "device_id"

    users ||--o{ subscriptions : "user_id"
    subscription_plans ||--o{ subscriptions : "plan_id"
    subscription_plans ||--o{ plan_features : "plan_id"
    users ||--o{ user_entitlements : "user_id"
    users ||--o{ payments : "user_id"

    users ||--o{ ai_conversations : "user_id"
    users ||--o{ usage_metrics : "user_id"

    users ||--o| user_preferences : "user_id"
    users ||--o| parental_control_policies : "user_id"
    users ||--o{ trusted_contacts : "user_id"

    users ||--o| data_privacy_controls : "user_id"
    users ||--o{ data_export_jobs : "user_id"
    users ||--o{ user_storage_files : "user_id"
    users ||--o{ notification_logs : "user_id"
```

---

## ৩৭টি টেবিলের একনজরে তালিকা

| # | টেবিল | লাইভ রো | সাইজ | মূল কাজ (এক লাইনে) |
| ---: | --- | ---: | ---: | --- |
| ১ | `users` | ৩ | 32 KB | সব ইউজার ও অ্যাডমিনের প্রধান অ্যাকাউন্ট, প্রোফাইল ও স্ট্যাটাস |
| ২ | `oauth_accounts` | ৪ | 48 KB | ইউজারের সাথে Google / GitHub OAuth অ্যাকাউন্ট লিংক রাখা |
| ৩ | `roles` | ৪ | 32 KB | RBAC রোল লিস্ট (`user`, `support`, `admin`, `super_admin`) |
| ৪ | `permissions` | ৯ | 32 KB | অ্যাডমিন প্যানেলের গ্রানুলার পারমিশন কোডসমূহ |
| ৫ | `role_permissions` | ২২ | 32 KB | কোন রোলে কোন পারমিশন থাকবে তার ম্যাপ |
| ৬ | `user_roles` | ৪ | 32 KB | কোন ইউজারের কী রোল আছে তা নির্ধারণ করা |
| ৭ | `web_sessions` | ১৩ | 48 KB | ব্রাউজার লগইন সেশন, CSRF টোকেন ও MFA ভেরিফিকেশন |
| ৮ | `magic_login_tokens` | ০ | 64 KB | পাসওয়ার্ড ছাড়া ইমেইল ম্যাজিক-লিংক লগইনের এককালীন টোকেন |
| ৯ | `mfa_credentials` | ০ | 32 KB | টু-ফ্যাক্টর (TOTP) এনক্রিপ্টেড সিক্রেট ও রিকভারি কোড |
| ১০ | `login_history` | ২০ | 32 KB | ওয়েব ও VS Code থেকে প্রতিটি লগইনের ইতিহাস |
| ১১ | `extension_authorization_requests` | ২০ | 48 KB | VS Code এক্সটেনশন লগইনের শর্ট-লিভড PKCE ও লঞ্চ-টোকেন ট্রানজেকশন |
| ১২ | `extension_authorization_codes` | ১০ | 64 KB | ব্রাউজার লগইন শেষে VS Code-কে দেওয়া এককালীন Auth Code |
| ১৩ | `extension_devices` | ২ | 48 KB | প্রতিটি ইউজারের রেজিস্টার্ড VS Code ডিভাইস ও লিমিট ট্র্যাকিং |
| ১৪ | `extension_refresh_tokens` | ৩ | 80 KB | Refresh Token Rotation এবং রিউজ (চুরি) শনাক্তকরণ |
| ১৫ | `token_revocation_list` | ৩ | 32 KB | বাতিল হওয়া JWT (`jti`) ব্লকলিস্ট, মেয়াদ শেষ না হওয়া পর্যন্ত |
| ১৬ | `subscription_plans` | ৩ | 80 KB | প্ল্যান ক্যাটালগ (`free`, `pro`, `enterprise`), দাম ও লিমিট |
| ১৭ | `plan_features` | ১৮ | 32 KB | প্রতিটি প্ল্যানে কোন ফিচার চালু আছে ও তার কোটা কত |
| ১৮ | `subscriptions` | ৫ | 64 KB | ইউজারের বর্তমান সাবস্ক্রিপশন, ট্রায়াল ও Stripe সিঙ্ক |
| ১৯ | `user_entitlements` | ১২ | 32 KB | প্রতিটি ইউজারের কার্যকর ফিচার পারমিশন ও অ্যাডমিন ওভাররাইড |
| ২০ | `payments` | ০ | 32 KB | Stripe পেমেন্ট/ইনভয়েস পরিশোধের ইতিহাস |
| ২১ | `stripe_webhook_events` | ০ | 32 KB | Stripe ওয়েবহুক ডুপ্লিকেট প্রসেসিং ঠেকানোর ইভেন্ট লগ |
| ২২ | `ai_conversations` | ০ | 32 KB | সেভ করা AI চ্যাট থ্রেড (আর্কাইভ ও সফট-ডিলিট সহ) |
| ২৩ | `usage_metrics` | ০ | 32 KB | দৈনিক ফিচার-ভিত্তিক রিকোয়েস্ট ও টোকেন খরচের হিসাব |
| ২৪ | `user_preferences` | ৩ | 32 KB | ৭টি সেকশনের পোর্টাল/IDE সেটিংস (থিম, ভয়েস, পেটস, শর্টকাট ইত্যাদি) |
| ২৫ | `parental_control_policies` | ৩ | 32 KB | ইউজার প্রতি ফিচার রেস্ট্রিকশন, দৈনিক সময়সীমা ও ফিল্টার লেভেল |
| ২৬ | `trusted_contacts` | ০ | 32 KB | ইউজারের যোগ করা ভেরিফায়েড ট্রাস্টেড/রিকভারি কন্টাক্ট |
| ২৭ | `data_privacy_controls` | ৩ | 32 KB | টেলিমেট্রি, মডেল ট্রেনিং ও চ্যাট রিটেনশন সংক্রান্ত প্রাইভেসি অপশন |
| ২৮ | `data_export_jobs` | ০ | 32 KB | ইউজারের নিজের ডেটা আর্কাইভ এক্সপোর্ট জব ও ডাউনলোড লিংক |
| ২৯ | `user_storage_files` | ০ | 48 KB | ইউজারের আপলোড করা ফাইলের মেটাডেটা ও স্টোরেজ কোটা হিসাব |
| ৩০ | `storage_objects` | ০ | 16 KB | ফাইল এবং ডেটা এক্সপোর্টের মূল বাইনারি `LONGBLOB` ডেটা |
| ৩১ | `audit_logs` | ৯ | 48 KB | কে কোন অ্যাকাউন্ট বা সেটিংসে কী পরিবর্তন করেছে তার অডিট রেকর্ড |
| ৩২ | `security_events` | ০ | 48 KB | সন্দেহজনক অ্যাক্টিভিটি বা সিকিউরিটি অ্যানোমালি লগ |
| ৩৩ | `rate_limit_counters` | ৩৫ | 32 KB | প্রতি এন্ডপয়েন্ট/IP/ইউজারের ফিক্সড-উইন্ডো রেট লিমিট কাউন্টার |
| ৩৪ | `ephemeral_kv_store` | ৪ | 32 KB | Redis না থাকলে অস্থায়ী TTL কী-ভ্যালু রাখার MySQL ফলব্যাক স্টোর |
| ৩৫ | `notification_logs` | ০ | 32 KB | আউটবাউন্ড নোটিফিকেশন লগ টেবিল (স্কিমা রেডি; ডেটা মুছলে ডিলিট হয়) |
| ৩৬ | `system_settings` | ২ | 16 KB | পুরো প্ল্যাটফর্মের গ্লোবাল JSON কনফিগ (`app_defaults`, `platform_policy`) |
| ৩৭ | `qdb_schema_migrations` | ২ | 16 KB | কোন কোন SQL মাইগ্রেশন রান হয়েছে তার রেকর্ড |

---

## ১. ইউজার আইডেন্টিটি, প্রোফাইল ও RBAC

### `users`
- **লাইভ ডেটা:** `৩টি রো` · `32.0 KB`
- **কাজ:** পুরো QuickDB সিস্টেমের প্রধান ইউজার টেবিল। ওয়েব পোর্টাল, VS Code এক্সটেনশন এবং অ্যাডমিন প্যানেলের সব অ্যাকাউন্ট এখানে থাকে। সিস্টেমের বাকি প্রায় সব ইউজার-সম্পর্কিত টেবিল এর `id`-এর সাথে যুক্ত।
- **গুরুত্বপূর্ণ কলাম:**
  - `id` (`char(36)`, PK), `email` (`varchar(255)`, Unique)
  - প্রোফাইল ও অনবোর্ডিং: `name`, `designation`, `onboarding_meta_json` (JSON ভ্যালিডেশন), `terms_accepted_at`, `terms_version`, `onboarding_completed`
  - অ্যাকাউন্টের অবস্থা: `is_active` (সাসপেন্ড বা অ্যাক্টিভ), `is_verified`, `mfa_enabled`, `created_at`, `updated_at`
- **সম্পর্ক (১৯টি চাইল্ড টেবিল):** `ai_conversations`, `data_export_jobs`, `data_privacy_controls`, `extension_authorization_codes`, `extension_devices`, `extension_refresh_tokens`, `mfa_credentials`, `notification_logs`, `oauth_accounts`, `parental_control_policies`, `payments`, `subscriptions`, `trusted_contacts`, `usage_metrics`, `user_entitlements`, `user_preferences`, `user_roles`, `user_storage_files`, `web_sessions`।
- **কোডে ব্যবহার:** `userRepository.ts`, `userService.ts` এবং `onboardingService.ts` দিয়ে পরিচালিত হয়। নতুন ইউজার তৈরি হলেই স্বয়ংক্রিয়ভাবে `user_roles`, `user_preferences`, `data_privacy_controls` ও `parental_control_policies`-তে ডিফল্ট রো তৈরি হয়।

### `oauth_accounts`
- **লাইভ ডেটা:** `৪টি রো` · `48.0 KB`
- **কাজ:** একজন ইউজারের Google বা GitHub OAuth লগইন আইডিগুলোকে তার `users` অ্যাকাউন্টের সাথে লিংক করে রাখে। এতে একই ইমেইলের ইউজার Google বা GitHub যেকোনোটি দিয়ে লগইন করলে একটিই অ্যাকাউন্টে ঢুকতে পারেন।
- **গুরুত্বপূর্ণ কলাম:** `id`, `user_id` (FK → `users.id` CASCADE), `provider`, `provider_user_id`, `provider_email`, `encrypted_tokens` (`longblob`)।
- **ইনডেক্স:** `(provider, provider_user_id)`-তে Unique ইনডেক্স (`uq_oauth_provider_user`), যাতে একই প্রোভাইডার অ্যাকাউন্ট ডুপ্লিকেট না হয়।

### `roles`
- **লাইভ ডেটা:** `৪টি রো` · `32.0 KB`
- **কাজ:** সিস্টেমের অ্যাক্সেস কন্ট্রোল (RBAC)-এর মূল রোলগুলো সংজ্ঞায়িত করে।
- **ডেটাবেজে থাকা ৪টি রোল:**
  - `user` — *Member*
  - `support` — *Support Specialist*
  - `admin` — *Administrator*
  - `super_admin` — *Super Administrator*

### `permissions`
- **লাইভ ডেটা:** `৯টি রো` · `32.0 KB`
- **কাজ:** অ্যাডমিন প্যানেলে কোন কাজ কে করতে পারবে তার আলাদা পারমিশন কোড সংরক্ষণ করে।
- **ডেটাবেজে থাকা ৯টি পারমিশন কোড:** `admin.access`, `admin.devices.manage`, `admin.features.manage`, `admin.privacy.audit`, `admin.security.read`, `admin.settings.manage`, `admin.subscriptions.manage`, `admin.users.manage`, `admin.users.read`।

### `role_permissions`
- **লাইভ ডেটা:** `২২টি রো` · `32.0 KB`
- **কাজ:** `roles` এবং `permissions`-এর মধ্যকার Many-to-Many ম্যাপিং টেবিল (`PRIMARY KEY (role_id, permission_id)`)। প্রতিটি রোলে কী কী পারমিশন আছে তা এখান থেকে পাওয়া যায়।

### `user_roles`
- **লাইভ ডেটা:** `৪টি রো` · `32.0 KB`
- **কাজ:** কোনো নির্দিষ্ট ইউজারের কী কী রোল আছে (`PRIMARY KEY (user_id, role_id)`, সাথে `assigned_at`) তা রাখে। সাধারণত সাইন-আপ করলে ইউজার `user` রোল পায়, আর অ্যাডমিনদের `admin` বা `super_admin` রোল দেওয়া থাকে।

---

## ২. ওয়েব অথেনটিকেশন, সেশন ও MFA

### `web_sessions`
- **লাইভ ডেটা:** `১৩টি রো` · `48.0 KB`
- **কাজ:** ওয়েব পোর্টাল এবং অ্যাডমিন প্যানেলের সক্রিয় ব্রাউজার সেশন রাখে। ব্রাউজারে থাকা HTTP-only কুকির SHA-256 হ্যাশ (`session_hash`) এখানে ম্যাচ করা হয়।
- **গুরুত্বপূর্ণ কলাম:** `id`, `user_id` (FK → `users.id` CASCADE), `session_hash` (Unique), `csrf_token`, `mfa_verified_at` (অ্যাডমিন লগইনে MFA পাস করলে সময় বসে), `ip_address`, `user_agent`, `expires_at`, `last_seen_at`, `revoked_at`।
- **কোডে ব্যবহার:** `authRepository.ts` ও `sessionService.ts`-এ সেশন তৈরি, যাচাই ও লগআউট/রিভোক করা হয়।

### `magic_login_tokens`
- **লাইভ ডেটা:** `০টি রো` · `64.0 KB`
- **কাজ:** পাসওয়ার্ড ছাড়া ইমেইলে পাঠানো ওয়ান-টাইম ম্যাজিক লগইন লিংকের হ্যাশড টোকেন সংরক্ষণ করে।
- **গুরুত্বপূর্ণ কলাম:** `id`, `email`, `token_hash` (Unique), `ext_auth_tx_id` (যদি VS Code এক্সটেনশন লগইন থেকে ইমেইল লিংক পাঠানো হয়ে থাকে তবে ওই ট্রানজেকশন আইডি ধরে রাখে), `expires_at`, `used_at`, `ip_address`।
- **কোডে ব্যবহার:** `magicLinkService.ts` ও `authRepository.ts` দিয়ে তৈরি ও একবার ব্যবহারের পর লক (`used_at`) করা হয়।

### `mfa_credentials`
- **লাইভ ডেটা:** `০টি রো` · `32.0 KB`
- **কাজ:** যেসব ইউজার (বিশেষ করে অ্যাডমিন যখন `QUICKDB_REQUIRE_ADMIN_MFA=true` থাকে বা সিকিউরিটি সেটিংস থেকে চালু করেন) টু-ফ্যাক্টর অথেনটিকেশন (TOTP) চালু করেছেন, তাদের এনক্রিপ্টেড সিক্রেট ও ব্যাকআপ রিকভারি কোড এখানে থাকে।
- **গুরুত্বপূর্ণ কলাম:** `id`, `user_id` (FK + Unique → `users.id` CASCADE), `secret_encrypted` (`longblob`, যা `QUICKDB_FIELD_ENCRYPTION_KEY` দিয়ে AES এনক্রিপ্টেড), `recovery_codes_hash_json` (JSON ভ্যালিডেশন), `verified_at`।

### `login_history`
- **লাইভ ডেটা:** `২০টি রো` · `32.0 KB`
- **কাজ:** ওয়েব ও VS Code এক্সটেনশন থেকে হওয়া প্রতিটি লগইন চেষ্টার রেকর্ড রাখে (সফল বা ব্যর্থ/সাসপেন্ডেড সহ)।
- **গুরুত্বপূর্ণ কলাম:** `id`, `user_id` (nullable, তাই অজানা/ব্যর্থ লগইনও রাখা যায়), `email`, `provider` (`google`, `github`, `email`, `dev`), `surface` (`web` বা `vscode`), `status` (`success`, `suspended` ইত্যাদি), `ip_address`, `user_agent`, `created_at`।
- **কোডে ব্যবহার:** ইউজার নিজের Security সেটিংসে এবং অ্যাডমিন `/quickdb/admin/login-history` পেজে এটি দেখতে পান।

---

## ৩. VS Code এক্সটেনশন অথ, ডিভাইস ও টোকেন

### `extension_authorization_requests`
- **লাইভ ডেটা:** `২০টি রো` · `48.0 KB`
- **কাজ:** VS Code এক্সটেনশন থেকে "Sign in" ক্লিক করলে ব্রাউজার ওপেন হওয়ার আগে OAuth 2.0 + PKCE ট্রানজেকশন তৈরি করে এখানে রাখা হয়।
- **গুরুত্বপূর্ণ কলাম:** `id`, `client_id`, `redirect_uri` (লোকাল এক্সটেনশন কলব্যাক URL), `code_challenge`, `code_challenge_method` (`'S256'`), `state`, `launch_token_hash` (Unique), `launch_expires_at`, `launch_used_at`, `tx_expires_at`, `user_id`।
- **কোডে ব্যবহার:** `extensionAuthService.ts` দিয়ে `/quickdb/extension/auth` ওয়েব ফ্লো শুরু করা হয়।

### `extension_authorization_codes`
- **লাইভ ডেটা:** `১০টি রো` · `64.0 KB`
- **কাজ:** ব্রাউজারে লগইন সম্পন্ন হলে VS Code এক্সটেনশনের লুপব্যাক URL-এ একটি শর্ট-লিভড, একবার-ব্যবহারযোগ্য Authorization Code পাঠানো হয়; এই কোডের হ্যাশ ও PKCE চ্যালেঞ্জ এখানে থাকে এবং `/api/quickdb/oauth/token` বা `/api/quickdb/auth/token`-এ এক্সচেঞ্জ করার সময় যাচাই হয়।
- **গুরুত্বপূর্ণ কলাম:** `id`, `tx_id`, `user_id` (FK → `users.id` CASCADE), `code_hash` (Unique), `client_id`, `redirect_uri`, `code_challenge`, `expires_at`, `used_at`।

### `extension_devices`
- **লাইভ ডেটা:** `২টি রো` · `48.0 KB`
- **কাজ:** প্রতিটি ইউজার কোন কোন মেশিন/VS Code থেকে লগইন করেছেন তা ট্র্যাক করে। এর মাধ্যমেই প্ল্যানের `device_limit` (Free-তে ১টি, Pro-তে ৩টি, Enterprise-এ ১৫টি) এনফোর্স করা হয় এবং প্রয়োজনে নির্দিষ্ট ডিভাইস রিভোক করা যায়।
- **গুরুত্বপূর্ণ কলাম:** `id`, `user_id` (FK → `users.id` CASCADE), `device_name`, `platform`, `extension_version`, `device_fingerprint_hash`, `is_active`, `last_seen_at`, `revoked_at`।
- **ইনডেক্স:** Unique `uq_device_user_fp (user_id, device_fingerprint_hash)`—একই ডিভাইস থেকে আবার লগইন করলে নতুন রো না বানিয়ে আগের ডিভাইস রেকর্ডটি রিসাইকেল/রি-অ্যাক্টিভেট করে।

### `extension_refresh_tokens`
- **লাইভ ডেটা:** `৩টি রো` · `80.0 KB`
- **কাজ:** VS Code এক্সটেনশনের জন্য Refresh Token Rotation পরিচালনা করে। চুরি হওয়া বা পুনরায় ব্যবহৃত (Replay) টোকেন ধরতে `family_id` এবং `parent_token_id` দিয়ে টোকেনের চেইন ট্র্যাক করে।
- **গুরুত্বপূর্ণ কলাম:** `id`, `user_id` (FK → `users.id` CASCADE), `device_id` (FK → `extension_devices.id` CASCADE), `token_hash` (Unique), `family_id`, `parent_token_id`, `expires_at`, `used_at`, `revoked_at`।

### `token_revocation_list`
- **লাইভ ডেটা:** `৩টি রো` · `32.0 KB`
- **কাজ:** স্টেটলেস Ed25519 অ্যাক্সেস টোকেন (JWT)-এর `jti` আইডি লগআউট, অ্যাকাউন্ট সাসপেনশন বা `revoke-all`-এর পর টোকেনের মেয়াদ শেষ না হওয়া পর্যন্ত ব্লকলিস্টে রেখে দেয়।
- **গুরুত্বপূর্ণ কলাম:** `jti` (`char(36)`, PK), `user_id`, `expires_at` (ক্লিনআপ ইনডেক্সড), `created_at`।

---

## ৪. প্ল্যান, সাবস্ক্রিপশন, বিলিং ও এনটাইটেলমেন্ট

### `subscription_plans`
- **লাইভ ডেটা:** `৩টি রো` · `80.0 KB`
- **কাজ:** QuickDB-র প্রাইসিং প্ল্যান ক্যাটালগ—কত দাম, ডিভাইস লিমিট, স্টোরেজ কোটা ও Stripe প্রাইস আইডি কী হবে তা নির্ধারণ করে।
- **বর্তমান লাইভ প্ল্যানসমূহ:**
  - `free` (**Free**): `USD 0`/মাস · `device_limit = 1` · `storage_limit_mb = 100`
  - `pro` (**Pro**, ব্যাজ: `Popular`): `USD 19`/মাস (`1900` সেন্ট) · `device_limit = 3` · `storage_limit_mb = 5120` (5 GB)
  - `enterprise` (**Enterprise**): `USD 79`/মাস (`7900` সেন্ট) · `device_limit = 15` · `storage_limit_mb = 51200` (50 GB)
- **সম্পর্ক:** `plan_features` এবং `subscriptions` এর সাথে যুক্ত (`ON DELETE RESTRICT`, যাতে সক্রিয় সাবস্ক্রিপশন থাকা প্ল্যান মুছে না যায়)।

### `plan_features`
- **লাইভ ডেটা:** `১৮টি রো` (৬টি ফিচার × ৩টি প্ল্যান) · `32.0 KB`
- **কাজ:** কোন প্ল্যানে কোন ফিচার অন/অফ থাকবে এবং কোনো ফিচারের সংখ্যাসূচক লিমিট (`limit_value`) থাকলে তা কত হবে সেটি রাখে।
- **প্রতিটি প্ল্যানে থাকা ৬টি ফিচার (`uq_pf_plan_feature`):**
  - `basic_tools` (সব প্ল্যানে চালু)
  - `pets_companion` (সব প্ল্যানে চালু)
  - `ai_generation` (সব প্ল্যানে চালু; দৈনিক লিমিট: Free `১০`, Pro `১০০`, Enterprise `১০০০`)
  - `advanced_analysis` (Pro ও Enterprise-এ চালু)
  - `voice_assistant` (Pro ও Enterprise-এ চালু)
  - `team_features` (শুধু Enterprise-এ চালু)

### `subscriptions`
- **লাইভ ডেটা:** `৫টি রো` · `64.0 KB`
- **কাজ:** প্রতিটি ইউজারের সাবস্ক্রিপশন অবস্থা (`active`, `trialing`, `past_due`, `canceled`), ট্রায়াল মেয়াদ (`trial_end`) এবং Stripe কাস্টমার/সাবস্ক্রিপশন আইডি সংরক্ষণ করে।
- **গুরুত্বপূর্ণ কলাম:** `id`, `user_id` (FK → `users.id` CASCADE), `plan_id` (FK → `subscription_plans.id` RESTRICT), `stripe_customer_id`, `stripe_subscription_id`, `status`, `current_period_start`, `current_period_end`, `cancel_at_period_end`, `trial_end`।
- **কোডে ব্যবহার:** `trialService.ts`, `stripeService.ts`, `entitlementService.ts` ও `/quickdb/admin/subscriptions`।

### `user_entitlements`
- **লাইভ ডেটা:** `১২টি রো` · `32.0 KB`
- **কাজ:** ইউজারের বর্তমান প্ল্যান বা অ্যাডমিনের দেওয়া আলাদা ওভাররাইড অনুযায়ী প্রতিটি ফিচারের চূড়ান্ত অনুমতি ও লিমিট এখানে ম্যাটেরিয়ালাইজড অবস্থায় থাকে (`uq_ue_user_feature`)। এক্সটেনশনকে দেওয়া Ed25519 অ্যাক্সেস লিজ (`accessPolicyService.ts`) দ্রুত তৈরি করতে এটি ব্যবহৃত হয়।
- **গুরুত্বপূর্ণ কলাম:** `id`, `user_id` (FK → `users.id` CASCADE), `feature_key`, `is_enabled`, `limit_value`, `source` (`'plan'` বা অ্যাডমিন ওভাররাইড), `expires_at`।

### `payments`
- **লাইভ ডেটা:** `০টি রো` · `32.0 KB`
- **কাজ:** Stripe চেকআউট ও ইনভয়েস পেমেন্ট সফল হলে তার রিসিপ্ট ও টাকার পরিমাণ রেকর্ড রাখে—বিলিং হিস্ট্রি এবং ডেটা এক্সপোর্টে দেখানোর জন্য।
- **গুরুত্বপূর্ণ কলাম:** `id`, `user_id` (FK → `users.id` CASCADE), `subscription_id` (লজিক্যালি `subscriptions.id`-এর সাথে যুক্ত), `stripe_payment_intent_id`, `stripe_invoice_id`, `amount_cents`, `currency`, `status`, `paid_at`।

### `stripe_webhook_events`
- **লাইভ ডেটা:** `০টি রো` · `32.0 KB`
- **কাজ:** Stripe থেকে আসা প্রতিটি ওয়েবহুক ইভেন্টের `stripe_event_id` (Unique) সেভ রাখে যাতে একই ইভেন্ট Stripe দ্বিতীয়বার পাঠালেও সিস্টেম দুইবার প্রসেস না করে (Idempotency)।
- **গুরুত্বপূর্ণ কলাম:** `id`, `stripe_event_id` (Unique), `event_type`, `processed_at`, `status`, `payload_reference`।

---

## ৫. AI কনভারসেশন ও ইউজেজ কোটা

### `ai_conversations`
- **লাইভ ডেটা:** `০টি রো` · `32.0 KB`
- **কাজ:** ইউজারের AI SQL জেনারেটর/অ্যাসিস্ট্যান্ট চ্যাট থ্রেডের শিরোনাম, সামারি এবং আর্কাইভ বা সফট-ডিলিট অবস্থা সংরক্ষণ করে।
- **গুরুত্বপূর্ণ কলাম:** `id`, `user_id` (FK → `users.id` CASCADE), `title`, `summary_text`, `is_archived`, `archived_at`, `deleted_at`।
- **কোডে ব্যবহার:** `/quickdb/settings/data/archived-chats` এবং Data Controls-এ ব্যবহার হয় (`settingsRepository.ts`)।

### `usage_metrics`
- **লাইভ ডেটা:** `০টি রো` · `32.0 KB`
- **কাজ:** ইউজার প্রতিদিন কোন ফিচার কতবার ব্যবহার করলেন (`request_count`) এবং কত টোকেন খরচ হলো (`tokens_used`) তার হিসাব রাখে, যাতে প্ল্যানের দৈনিক কোটা (`ai_generation` লিমিট) চেক করা যায়।
- **ইনডেক্স:** Unique `uq_usage_user_feat_date (user_id, feature_key, period_date)`—দৈনিক কাউন্টার অ্যাটমিকভাবে বাড়ানোর জন্য।

---

## ৬. ইউজার সেটিংস, প্যারেন্টাল কন্ট্রোল ও ট্রাস্টেড কন্টাক্ট

### `user_preferences`
- **লাইভ ডেটা:** `৩টি রো` · `32.0 KB`
- **কাজ:** ইউজারের পোর্টাল এবং VS Code এক্সটেনশনের ব্যক্তিগত সব সেটিংস ১-টু-১ (One-to-One) JSON আকারে সংরক্ষণ ও সিঙ্ক করে (`/api/quickdb/extension/preferences`)।
- **গুরুত্বপূর্ণ কলাম:** `id`, `user_id` (FK + Unique → `users.id` CASCADE), এবং ৭টি `json_valid(...)` চেকসহ JSON কলাম: `general_json`, `appearance_json`, `notifications_json`, `voice_json`, `personalization_json`, `pets_json`, `keyboard_json`।

### `parental_control_policies`
- **লাইভ ডেটা:** `৩টি রো` · `32.0 KB`
- **কাজ:** কোনো অ্যাকাউন্টের ওপর গার্ডিয়ান নিয়ন্ত্রিত ফিচার রেস্ট্রিকশন (`restricted_features_json`), দৈনিক ব্যবহারের সময়সীমা (`daily_usage_limit_minutes`) এবং কন্টেন্ট ফিল্টার (`content_filter_level`) সংরক্ষণ করে। এনটাইটেলমেন্ট চেক করার সময় এগুলো প্রয়োগ হয় (`entitlementService.ts`)।

### `trusted_contacts`
- **লাইভ ডেটা:** `০টি রো` · `32.0 KB`
- **কাজ:** ইউজারের যোগ করা ট্রাস্টেড/রিকভারি কন্টাক্টদের নাম, ইমেইল, সম্পর্ক ও ভেরিফিকেশন স্ট্যাটাস (`'pending'`, `'verified'`, `'revoked'`) রাখে (`/quickdb/settings/trusted-contact`)।

---

## ৭. প্রাইভেসি কন্ট্রোল, ডেটা এক্সপোর্ট ও ফাইল স্টোরেজ

### `data_privacy_controls`
- **লাইভ ডেটা:** `৩টি রো` · `32.0 KB`
- **কাজ:** প্রতিটি ইউজারের প্রাইভেসি পছন্দ যেমন—টেলিমেট্রি চালু থাকবে কিনা (`allow_telemetry`, ডিফল্ট `1`), মডেল ট্রেনিংয়ে ডেটা যাবে কিনা (`allow_model_training`, ডিফল্ট `0`) এবং চ্যাট কতদিন সংরক্ষণ হবে (`chat_retention_days`, ডিফল্ট `90`) তা রাখে।

### `data_export_jobs`
- **লাইভ ডেটা:** `০টি রো` · `32.0 KB`
- **কাজ:** ইউজার যখন নিজের সব ডেটা এক্সপোর্ট করতে চান, তখন তৈরি হওয়া এক্সপোর্ট জবের স্ট্যাটাস (`status`, ডিফল্ট `'queued'`), ডাউনলোড কী (`download_key` → `storage_objects`) এবং মেয়াদ (`expires_at`) ট্র্যাক করে।

### `user_storage_files`
- **লাইভ ডেটা:** `০টি রো` · `48.0 KB`
- **কাজ:** ইউজারের আপলোড করা ফাইলের মেটাডেটা (`file_name`, `mime_type`, `size_bytes`, `sha256_checksum`, `deleted_at`) সংরক্ষণ করে এবং প্ল্যানের `storage_limit_mb`-এর ভেতর আছে কিনা তা হিসাব করে।

### `storage_objects`
- **লাইভ ডেটা:** `০টি রো` · `16.0 KB`
- **কাজ:** `storage_key` অনুযায়ী ফাইল বা ডেটা-এক্সপোর্ট জিপ/JSON আর্কাইভের আসল বাইনারি কনটেন্ট (`longblob`) সরাসরি ডেটাবেজে সংরক্ষণ করে, যাতে আলাদা S3 বা ডিস্ক স্টোরেজ ছাড়াই ফাইল রাখা যায়। `user_storage_files.storage_key` ও `data_export_jobs.download_key` উভয়ই এই টেবিল ব্যবহার করে।

---

## ৮. সিকিউরিটি, রেট লিমিটিং, নোটিফিকেশন ও সিস্টেম ইনফ্রা

### `audit_logs`
- **লাইভ ডেটা:** `৯টি রো` · `48.0 KB`
- **কাজ:** অ্যাডমিন বা সিস্টেম কোন ইউজার বা রিসোর্সে কী পরিবর্তন করেছে তার স্থায়ী অডিট লগ (`actor_user_id`, `target_user_id`, `action`, `resource_type`, `resource_id`, `details_json`, `ip_address`)। ইউজার রোল পরিবর্তন, অ্যাকাউন্ট সাসপেন্ড বা ডিভাইস রিভোক করলে এখানে লগ হয় এবং `/quickdb/admin/audit-logs`-এ দেখা যায়।
- **ডিজাইন নোট:** ইচ্ছাকৃতভাবেই `actor_user_id` / `target_user_id`-তে CASCADE Foreign Key রাখা হয়নি, যাতে কোনো অ্যাকাউন্ট মুছে গেলেও বা সাসপেন্ড হলেও অডিট ইতিহাস নষ্ট না হয়।

### `security_events`
- **লাইভ ডেটা:** `০টি রো` · `48.0 KB`
- **কাজ:** অস্বাভাবিক অ্যাক্টিভিটি বা নিরাপত্তা ঝুঁকি (যেমন রেট লিমিট অতিক্রম, টোকেন রিউজ অ্যাটাক, সন্দেহজনক রিকোয়েস্ট) শনাক্ত হলে `severity`, `ip_address`, `request_path` ও `metadata_json`-সহ লগ রাখে (`securityRepository.ts`, `/quickdb/admin/security-events`)।

### `rate_limit_counters`
- **লাইভ ডেটা:** `৩৫টি রো` · `32.0 KB`
- **কাজ:** Auth, ম্যাজিক লিংক, AI জেনারেটর এবং এক্সটেনশন এন্ডপয়েন্টগুলোকে ব্রুট-ফোর্স বা অতিরিক্ত রিকোয়েস্ট থেকে বাঁচাতে প্রতিটি `bucket_key` অনুযায়ী ফিক্সড-উইন্ডো রিকোয়েস্ট কাউন্ট (`hit_count`, `window_start_ms`, `expires_at`) হিসাব করে।

### `ephemeral_kv_store`
- **লাইভ ডেটা:** `৪টি রো` · `32.0 KB`
- **কাজ:** এনভায়রনমেন্টে `QUICKDB_REDIS_URL` সেট করা না থাকলে (`src/lib/qdb/redis.ts`), Redis-এর বিকল্প হিসেবে MySQL-এই অস্থায়ী কী-ভ্যালু ও মেয়াদ (`expires_at`) সংরক্ষণ করে—যেমন ৩০ সেকেন্ডের এক্সটেনশন লঞ্চ-টোকেন বা স্বল্পমেয়াদি সেশন কী।

### `notification_logs`
- **লাইভ ডেটা:** `০টি রো` · `32.0 KB`
- **কাজ:** ইউজারের কাছে পাঠানো ইমেইল বা ইন-অ্যাপ নোটিফিকেশনের ইতিহাস (`channel`, `category`, `subject`, `status`) রাখার জন্য স্কিমায় তৈরি টেবিল। ডেটাবেজে এটি প্রস্তুত রয়েছে এবং ইউজারের সব ডেটা মোছার সময় (`settingsRepository.ts`) এটিও পরিষ্কার করা হয়।

### `system_settings`
- **লাইভ ডেটা:** `২টি রো` · `16.0 KB`
- **কাজ:** পুরো প্ল্যাটফর্মের গ্লোবাল সেটিংস JSON আকারে সংরক্ষণ করে (`setting_key`, `value_json`, `updated_by`, `updated_at`)।
- **লাইভ কী-সমূহ:**
  - `app_defaults` — অ্যাপ বুটের সময় `seed.ts` দিয়ে তৈরি ডিফল্ট কনফিগারেশন
  - `platform_policy` — গ্লোবাল লগইন, সাইন-আপ, মেইনটেন্যান্স মোড ও অনুমোদিত OAuth প্রোভাইডার পলিসি (`platformPolicyService.ts`)

### `qdb_schema_migrations`
- **লাইভ ডেটা:** `২টি রো` · `16.0 KB`
- **কাজ:** কোন কোন SQL মাইগ্রেশন স্ক্রিপ্ট ইতোমধ্যে রান হয়েছে তার তালিকা (`name`, `applied_at`) সংরক্ষণ করে, যাতে সার্ভার চালু হওয়ার সময় `ensureSchemaMigrated()` একই মাইগ্রেশন দ্বিতীয়বার না চালায়।
- **লাইভ মাইগ্রেশনসমূহ:**
  - `0001_initial_platform_schema` (`2026-11-30 12:40:20 UTC`)
  - `0002_plan_catalog_controls` (`2026-11-30 14:46:54 UTC`)
