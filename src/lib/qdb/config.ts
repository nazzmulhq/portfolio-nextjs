import crypto from "node:crypto";
import { TERMS_VERSION } from "./legal";

type AppEnv = "development" | "test" | "production";
type EmailProvider = "console" | "smtp" | "resend";

interface QdbConfig {
    appEnv: AppEnv;
    isProd: boolean;
    siteUrl: string;
    allowedHosts: string[];
    databaseUrl: string;
    dbPoolSize: number;
    autoMigrate: boolean;
    redisUrl: string;
    authSigningKeyPem: string;
    authSigningKeyId: string;
    leaseSigningKeyPem: string;
    leaseSigningKeyId: string;
    leaseNextPublicKeyPem: string;
    leaseNextKeyId: string;
    fieldEncryptionKey: Buffer;
    cookieSigningSecret: string;
    githubClientId: string;
    githubClientSecret: string;
    googleClientId: string;
    googleClientSecret: string;
    allowDevAuth: boolean;
    emailProvider: EmailProvider;
    emailFrom: string;
    smtpHost: string;
    smtpPort: number;
    smtpUser: string;
    smtpPassword: string;
    resendApiKey: string;
    stripeSecretKey: string;
    stripeWebhookSecret: string;
    stripePricePro: string;
    stripePriceEnterprise: string;
    /** Paddle Billing server key (pdl_live_apikey_… or pdl_sdbx_apikey_…). */
    paddleApiKey: string;
    /** Paddle.js client-side token (live_… or test_…); safe to publish. */
    paddleClientToken: string;
    /** The notification destination's secret (pdl_ntfset_…). */
    paddleWebhookSecret: string;
    /** "sandbox" when the API key is a sandbox key, else "production". */
    paddleEnvironment: "sandbox" | "production";
    trialDays: number;
    minClientVersion: string;
    requireAdminMfa: boolean;
    extensionId: string;
    launchTokenTtlSeconds: number;
    extAuthTxTtlSeconds: number;
    magicLinkTtlSeconds: number;
    authCodeTtlSeconds: number;
    accessTokenTtlSeconds: number;
    refreshTokenTtlSeconds: number;
    webSessionTtlSeconds: number;
    refreshRaceGraceSeconds: number;
    termsVersion: string;
}

const ED25519_PKCS8_PREFIX = Buffer.from(
    "302e020100300506032b657004220420",
    "hex",
);

function deriveDeterministicDevEd25519Pem(label: string): string {
    const seed = crypto
        .createHash("sha256")
        .update(
            `${process.env.QUICKDB_DATABASE_URL || "local"}:${label}:qdb-dev-only`,
        )
        .digest();
    const pkcs8 = Buffer.concat([ED25519_PKCS8_PREFIX, seed]);
    const keyObj = crypto.createPrivateKey({
        key: pkcs8,
        format: "der",
        type: "pkcs8",
    });
    return keyObj.export({ type: "pkcs8", format: "pem" }).toString();
}

function deriveDevAesKey(label: string): Buffer {
    return crypto
        .createHash("sha256")
        .update(
            `${process.env.QUICKDB_DATABASE_URL || "local"}:${label}:aes-dev-only`,
        )
        .digest();
}

function normalizePem(raw: string | undefined): string {
    if (!raw) return "";
    let value = raw.trim();
    // `qdb:generate-keys` prints the keys in quotes for a .env file; hosting panels'
    // environment-variable forms keep quotes that are pasted with the value.
    if (
        value.length >= 2 &&
        (value[0] === '"' || value[0] === "'") &&
        value.endsWith(value[0])
    ) {
        value = value.slice(1, -1);
    }
    return value.replace(/\\n/g, "\n");
}

function parseAppEnv(): AppEnv {
    const raw = (
        process.env.QUICKDB_APP_ENV ||
        process.env.NODE_ENV ||
        "development"
    )
        .trim()
        .toLowerCase();
    if (raw === "production") return "production";
    if (raw === "test") return "test";
    return "development";
}

function parseFieldKey(raw: string | undefined, isProd: boolean): Buffer {
    const cleaned = (raw || "").trim();
    if (!cleaned) {
        if (isProd) {
            throw new Error(
                "Unsafe production config: QUICKDB_FIELD_ENCRYPTION_KEY is required (32-byte hex or base64).",
            );
        }
        return deriveDevAesKey("field-encryption");
    }
    if (/^[0-9a-fA-F]{64}$/.test(cleaned)) {
        return Buffer.from(cleaned, "hex");
    }
    const decoded = Buffer.from(cleaned, "base64");
    if (decoded.length === 32) {
        return decoded;
    }
    throw new Error(
        "Invalid QUICKDB_FIELD_ENCRYPTION_KEY: expected 64 hex chars or 32-byte base64 key.",
    );
}

let cachedConfig: QdbConfig | null = null;

/**
 * Null when the QuickDB backend's configuration is usable, otherwise what is
 * wrong with it. The portfolio and the user guide don't need the backend, so
 * startup and the proxy use this to switch only QuickDB off (its pages and APIs
 * answer 503) instead of failing the whole site. QuickDB never falls back to
 * development keys in production: it stays off until the settings are fixed.
 */
export function qdbConfigProblem(): string | null {
    try {
        getQdbConfig();
        return null;
    } catch (error) {
        return error instanceof Error ? error.message : String(error);
    }
}

export function getQdbConfig(forceReload = false): QdbConfig {
    if (cachedConfig && !forceReload) {
        return cachedConfig;
    }

    const appEnv = parseAppEnv();
    const isProd = appEnv === "production";
    const siteUrl = (process.env.QUICKDB_SITE_URL || "http://localhost:3000")
        .trim()
        .replace(/\/+$/, "");

    let siteHost = "localhost:3000";
    try {
        siteHost = new URL(siteUrl).host.toLowerCase();
    } catch {
        // Keep fallback
    }

    const allowedRaw = (process.env.QUICKDB_ALLOWED_HOSTS || "")
        .split(",")
        .map(h => h.trim().toLowerCase())
        .filter(Boolean);
    const allowedHosts = Array.from(new Set([siteHost, ...allowedRaw]));

    const authPemEnv = normalizePem(process.env.QUICKDB_AUTH_SIGNING_KEY);
    const leasePemEnv = normalizePem(process.env.QUICKDB_LEASE_SIGNING_KEY);
    const authKeyId = (
        process.env.QUICKDB_AUTH_SIGNING_KEY_ID || "auth-dev"
    ).trim();
    const leaseKeyId = (
        process.env.QUICKDB_LEASE_SIGNING_KEY_ID || "lease-dev"
    ).trim();

    if (isProd) {
        const problems: string[] = [];
        if (!authPemEnv || !leasePemEnv) {
            problems.push(
                "QUICKDB_AUTH_SIGNING_KEY and QUICKDB_LEASE_SIGNING_KEY are required",
            );
        } else if (authPemEnv === leasePemEnv) {
            problems.push(
                "QUICKDB_AUTH_SIGNING_KEY and QUICKDB_LEASE_SIGNING_KEY must differ",
            );
        }
        if (authKeyId === leaseKeyId) {
            problems.push("Auth and lease key IDs must differ");
        }
        if (authKeyId.endsWith("-dev") || leaseKeyId.endsWith("-dev")) {
            problems.push("Set production key IDs (not *-dev)");
        }
        if (!siteUrl.startsWith("https://")) {
            problems.push("QUICKDB_SITE_URL must use https:// in production");
        }
        if (!process.env.QUICKDB_DATABASE_URL) {
            problems.push("QUICKDB_DATABASE_URL is required in production");
        }
        if (problems.length > 0) {
            throw new Error(
                `Unsafe production configuration: ${problems.join("; ")}`,
            );
        }
    }

    const authSigningKeyPem =
        authPemEnv || deriveDeterministicDevEd25519Pem("auth-signing");
    const leaseSigningKeyPem =
        leasePemEnv || deriveDeterministicDevEd25519Pem("lease-signing");
    const fieldEncryptionKey = parseFieldKey(
        process.env.QUICKDB_FIELD_ENCRYPTION_KEY,
        isProd,
    );
    const cookieSigningSecret = crypto
        .createHash("sha256")
        .update(authSigningKeyPem)
        .update(":qdb-cookie-hmac")
        .digest("hex");

    const emailProviderRaw = (process.env.QUICKDB_EMAIL_PROVIDER || "console")
        .trim()
        .toLowerCase();
    const emailProvider: EmailProvider =
        emailProviderRaw === "smtp" || emailProviderRaw === "resend"
            ? emailProviderRaw
            : "console";

    const allowDevAuth =
        !isProd &&
        (process.env.QUICKDB_ALLOW_DEV_AUTH || "true").trim().toLowerCase() !==
            "false";

    cachedConfig = {
        appEnv,
        isProd,
        siteUrl,
        allowedHosts,
        databaseUrl: (process.env.QUICKDB_DATABASE_URL || "").trim(),
        dbPoolSize: Math.max(
            1,
            Math.min(50, Number(process.env.QUICKDB_DB_POOL_SIZE || 5)),
        ),
        autoMigrate:
            (process.env.QUICKDB_AUTO_MIGRATE || "true")
                .trim()
                .toLowerCase() !== "false",
        redisUrl: (
            process.env.QUICKDB_REDIS_URL ||
            process.env.REDIS_URL ||
            ""
        ).trim(),
        authSigningKeyPem,
        authSigningKeyId: authKeyId,
        leaseSigningKeyPem,
        leaseSigningKeyId: leaseKeyId,
        leaseNextPublicKeyPem: normalizePem(
            process.env.QUICKDB_LEASE_NEXT_PUBLIC_KEY,
        ),
        leaseNextKeyId: (process.env.QUICKDB_LEASE_NEXT_KEY_ID || "").trim(),
        fieldEncryptionKey,
        cookieSigningSecret,
        githubClientId: (process.env.QUICKDB_GITHUB_CLIENT_ID || "").trim(),
        githubClientSecret: (
            process.env.QUICKDB_GITHUB_CLIENT_SECRET || ""
        ).trim(),
        googleClientId: (process.env.QUICKDB_GOOGLE_CLIENT_ID || "").trim(),
        googleClientSecret: (
            process.env.QUICKDB_GOOGLE_CLIENT_SECRET || ""
        ).trim(),
        allowDevAuth,
        emailProvider,
        emailFrom: (
            process.env.QUICKDB_EMAIL_FROM || "QuickDB <no-reply@quickdb.local>"
        ).trim(),
        smtpHost: (process.env.QUICKDB_SMTP_HOST || "").trim(),
        smtpPort: Number(process.env.QUICKDB_SMTP_PORT || 587),
        smtpUser: (process.env.QUICKDB_SMTP_USER || "").trim(),
        smtpPassword: (process.env.QUICKDB_SMTP_PASSWORD || "").trim(),
        resendApiKey: (process.env.QUICKDB_RESEND_API_KEY || "").trim(),
        stripeSecretKey: (process.env.QUICKDB_STRIPE_SECRET_KEY || "").trim(),
        stripeWebhookSecret: (
            process.env.QUICKDB_STRIPE_WEBHOOK_SECRET || ""
        ).trim(),
        stripePricePro: (process.env.QUICKDB_STRIPE_PRICE_PRO || "").trim(),
        stripePriceEnterprise: (
            process.env.QUICKDB_STRIPE_PRICE_ENTERPRISE || ""
        ).trim(),
        paddleApiKey: (process.env.QUICKDB_PADDLE_API_KEY || "").trim(),
        paddleClientToken: (process.env.QUICKDB_PADDLE_CLIENT_TOKEN || "").trim(),
        paddleWebhookSecret: (
            process.env.QUICKDB_PADDLE_WEBHOOK_SECRET || ""
        ).trim(),
        // Sandbox keys only work against the sandbox API, so the key decides.
        paddleEnvironment: (process.env.QUICKDB_PADDLE_API_KEY || "")
            .trim()
            .startsWith("pdl_sdbx_")
            ? "sandbox"
            : "production",
        trialDays: Number(process.env.QUICKDB_TRIAL_DAYS || 90),
        minClientVersion: (
            process.env.QUICKDB_MIN_CLIENT_VERSION || "1.2.26"
        ).trim(),
        requireAdminMfa:
            (process.env.QUICKDB_REQUIRE_ADMIN_MFA || "false")
                .trim()
                .toLowerCase() === "true",
        extensionId: (
            process.env.QUICKDB_EXTENSION_ID || "quickdb.quickdb"
        ).trim(),
        launchTokenTtlSeconds: 30,
        extAuthTxTtlSeconds: 1800,
        magicLinkTtlSeconds: 900,
        authCodeTtlSeconds: 120,
        accessTokenTtlSeconds: 900,
        refreshTokenTtlSeconds: 2592000,
        webSessionTtlSeconds: 604800,
        refreshRaceGraceSeconds: 10,
        termsVersion: TERMS_VERSION,
    };

    return cachedConfig;
}
