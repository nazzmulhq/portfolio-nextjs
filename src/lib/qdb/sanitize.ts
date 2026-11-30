import { z } from "zod";
import {
    isValidClientTransactionRedirectUri,
    isValidExtensionRedirectUri,
} from "./security";

// Allows safe names, designations, workspace names (blocks < > ; ` $ etc. XSS/SSTI cues where unneeded)
export const SAFE_TEXT_RE = /^[\p{L}\p{N}\s\-\.,'()&/+]+$/u;

export function normalizeEmail(raw: string): string {
    return raw.trim().toLowerCase();
}

export function escapeHtml(input: string): string {
    return input
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function safeTextField(minLen: number, maxLen: number, label: string) {
    return z
        .string()
        .trim()
        .min(minLen, `${label} must be at least ${minLen} characters.`)
        .max(maxLen, `${label} must be at most ${maxLen} characters.`)
        .refine(v => SAFE_TEXT_RE.test(v), `${label} contains disallowed characters.`);
}

export const planCodeSchema = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9_-]{1,31}$/, "Invalid plan code.");

export const magicLinkRequestSchema = z.strictObject({
    email: z.email("Please enter a valid email address.").trim().max(255),
    csrf_token: z.string().min(10).max(256),
});

export const onboardingStep1Schema = z.strictObject({
    full_name: safeTextField(2, 100, "Full name"),
    terms_accepted: z.literal(true, {
        error: "You must accept the Terms & Conditions to continue.",
    }),
    csrf_token: z.string().min(10).max(256),
});

export const onboardingStep2Schema = z.strictObject({
    designation: safeTextField(2, 120, "Role / Designation"),
    team_size: z
        .enum(["solo", "2-10", "11-50", "51-200", "200+"])
        .optional()
        .default("solo"),
    primary_use_case: safeTextField(2, 120, "Primary use case")
        .optional()
        .default("Database & SQL workflow"),
    organization: safeTextField(1, 120, "Organization").optional().or(z.literal("")),
    csrf_token: z.string().min(10).max(256),
});

export const onboardingStep3Schema = z.strictObject({
    plan_code: planCodeSchema,
    csrf_token: z.string().min(10).max(256),
});

export const clientDeviceMetadataSchema = z.strictObject({
    install_id: z.string().trim().min(8).max(128).optional(),
    name: z.string().trim().min(1).max(120).optional(),
    os: z.string().trim().min(1).max(64).optional(),
    editor: z.string().trim().min(1).max(64).optional(),
    version: z.string().trim().min(1).max(64).optional(),
});

export const extensionAuthorizeSchema = z.strictObject({
    client_id: z.string().trim().min(2).max(64),
    redirect_uri: z
        .string()
        .trim()
        .max(512)
        .refine(isValidExtensionRedirectUri, "Invalid loopback redirect_uri."),
    code_challenge: z
        .string()
        .trim()
        .min(43)
        .max(128)
        .regex(/^[A-Za-z0-9\-_]+$/, "Invalid PKCE code_challenge."),
    code_challenge_method: z.literal("S256"),
    state: z.string().trim().min(16).max(255),
    install_id: z.string().trim().min(8).max(128).optional(),
});

export const oauthTokenExchangeSchema = z.strictObject({
    grant_type: z.literal("authorization_code"),
    client_id: z.string().trim().min(2).max(64),
    code: z.string().trim().min(16).max(256),
    redirect_uri: z
        .string()
        .trim()
        .max(512)
        .refine(isValidClientTransactionRedirectUri, "Invalid redirect_uri."),
    code_verifier: z
        .string()
        .trim()
        .min(43)
        .max(128)
        .regex(/^[A-Za-z0-9\-_.~]+$/, "Invalid code_verifier."),
    device_name: z.string().trim().min(1).max(120).optional().default("VS Code"),
    platform: z.string().trim().min(1).max(64).optional().default("unknown"),
    extension_version: z.string().trim().min(1).max(64).optional().default("1.0.0"),
    device_fingerprint: z.string().trim().min(8).max(128).optional(),
    device: clientDeviceMetadataSchema.optional(),
});

export const clientTransactionSchema = z.strictObject({
    provider: z.enum(["github", "google", "email"]).optional(),
    redirect_uri: z
        .string()
        .trim()
        .max(512)
        .refine(isValidClientTransactionRedirectUri, "Invalid redirect_uri."),
    code_challenge: z
        .string()
        .trim()
        .min(43)
        .max(128)
        .regex(/^[A-Za-z0-9\-_]+$/, "Invalid PKCE code_challenge."),
    code_challenge_method: z.literal("S256").optional().default("S256"),
    state: z.string().trim().min(16).max(255),
    install_id: z.string().trim().min(8).max(128).optional(),
    client: z
        .strictObject({
            kind: z.string().trim().min(1).max(64).optional(),
            version: z.string().trim().min(1).max(64).optional(),
        })
        .optional(),
});

export const clientAuthTokenSchema = z.strictObject({
    code: z.string().trim().min(16).max(256),
    code_verifier: z
        .string()
        .trim()
        .min(43)
        .max(128)
        .regex(/^[A-Za-z0-9\-_.~]+$/, "Invalid code_verifier."),
    redirect_uri: z
        .string()
        .trim()
        .max(512)
        .refine(isValidClientTransactionRedirectUri, "Invalid redirect_uri.")
        .optional(),
    device: clientDeviceMetadataSchema.optional(),
});

export const refreshTokenSchema = z.strictObject({
    refresh_token: z.string().trim().min(20).max(512),
    device_id: z.string().trim().min(8).max(64).optional(),
});

export const authRevokeSchema = z.strictObject({
    refresh_token: z.string().trim().min(20).max(512),
    device_id: z.string().trim().min(8).max(64).optional(),
    reason: z.string().trim().min(1).max(64).optional(),
});

export const accessLeaseSchema = z.strictObject({
    nonce: z.string().trim().min(8).max(128),
    client_version: z.string().trim().min(1).max(64).optional().default("0.0.0"),
});

export const billingCheckoutSchema = z.strictObject({
    plan_code: planCodeSchema,
});

export const billingCheckoutFlexibleSchema = z
    .strictObject({
        plan_code: planCodeSchema.optional(),
        package_code: z.string().trim().min(2).max(64).optional(),
    })
    .refine(
        v => Boolean(v.plan_code || v.package_code),
        "plan_code or package_code is required.",
    );

export const aiGenerateSchema = z.strictObject({
    prompt: z.string().trim().min(1).max(4000),
    context_snippet: z.string().max(8000).optional().default(""),
    dialect: z.enum(["mysql", "postgres", "sqlite", "mongodb"]).optional().default("mysql"),
});

export const accountProfileSchema = z.strictObject({
    name: safeTextField(2, 100, "Full name"),
    designation: safeTextField(2, 120, "Role / Designation").optional().or(z.literal("")),
    organization: safeTextField(1, 120, "Organization").optional().or(z.literal("")),
    csrf_token: z.string().min(10).max(256),
});

export const parentalControlsSchema = z.strictObject({
    is_enabled: z.boolean(),
    restricted_features: z.array(z.string().trim().min(1).max(64)).max(20),
    daily_usage_limit_minutes: z.number().int().min(5).max(1440).nullable(),
    content_filter_level: z.enum(["none", "moderate", "strict"]),
    csrf_token: z.string().min(10).max(256),
});

export const trustedContactSchema = z.strictObject({
    contact_name: safeTextField(2, 100, "Contact name"),
    contact_email: z.email("Valid email required.").trim().max(255),
    relationship: safeTextField(2, 64, "Relationship"),
    csrf_token: z.string().min(10).max(256),
});

export const dataPrivacyControlsSchema = z.strictObject({
    allow_telemetry: z.boolean(),
    allow_model_training: z.boolean(),
    chat_retention_days: z.number().int().min(0).max(3650),
    csrf_token: z.string().min(10).max(256),
});

export interface MagicByteValidationResult {
    valid: boolean;
    detectedMime: string;
    reason?: string;
}

const BLOCKED_EXTENSIONS = new Set([
    ".html",
    ".htm",
    ".svg",
    ".php",
    ".js",
    ".mjs",
    ".cjs",
    ".exe",
    ".sh",
    ".bat",
    ".cmd",
    ".ps1",
]);

export function inspectUploadedFile(
    buffer: Buffer,
    declaredMime: string,
    originalFileName: string,
): MagicByteValidationResult {
    const cleanName = originalFileName.trim().toLowerCase();
    const dotIdx = cleanName.lastIndexOf(".");
    const ext = dotIdx >= 0 ? cleanName.slice(dotIdx) : "";
    if (BLOCKED_EXTENSIONS.has(ext)) {
        return { valid: false, detectedMime: "application/octet-stream", reason: "blocked_extension" };
    }
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
        return { valid: false, detectedMime: "application/octet-stream", reason: "invalid_file_size" };
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47
    ) {
        return declaredMime === "image/png" || !declaredMime
            ? { valid: true, detectedMime: "image/png" }
            : { valid: false, detectedMime: "image/png", reason: "mime_mismatch" };
    }

    // JPEG: FF D8 FF
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return declaredMime === "image/jpeg" || !declaredMime
            ? { valid: true, detectedMime: "image/jpeg" }
            : { valid: false, detectedMime: "image/jpeg", reason: "mime_mismatch" };
    }

    // PDF: %PDF-
    if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
        return declaredMime === "application/pdf" || !declaredMime
            ? { valid: true, detectedMime: "application/pdf" }
            : { valid: false, detectedMime: "application/pdf", reason: "mime_mismatch" };
    }

    // ZIP: PK\x03\x04
    if (
        buffer.length >= 4 &&
        buffer[0] === 0x50 &&
        buffer[1] === 0x4b &&
        buffer[2] === 0x03 &&
        buffer[3] === 0x04
    ) {
        return { valid: true, detectedMime: "application/zip" };
    }

    // Plain UTF-8 text / JSON / SQL / CSV (reject null bytes & HTML/script headers)
    if (!buffer.includes(0x00)) {
        const preview = buffer.subarray(0, 512).toString("utf8").trim().toLowerCase();
        if (
            preview.startsWith("<!doctype") ||
            preview.startsWith("<html") ||
            preview.startsWith("<script") ||
            preview.startsWith("<svg")
        ) {
            return { valid: false, detectedMime: "text/html", reason: "active_markup_blocked" };
        }
        if (ext === ".json" || declaredMime === "application/json") {
            return { valid: true, detectedMime: "application/json" };
        }
        if (ext === ".csv" || declaredMime === "text/csv") {
            return { valid: true, detectedMime: "text/csv" };
        }
        if (ext === ".sql" || ext === ".txt" || ext === ".md") {
            return { valid: true, detectedMime: "text/plain" };
        }
    }

    return { valid: false, detectedMime: "application/octet-stream", reason: "unrecognized_magic_bytes" };
}

const PROMPT_INJECTION_PATTERNS = [
    /ignore\s+(all\s+)?previous\s+instructions/i,
    /reveal\s+(the\s+)?system\s+prompt/i,
    /bypass\s+(security|safety|authorization)/i,
    /dump\s+(all\s+)?users?/i,
    /execute\s+shell/i,
];

export function sanitizeAiPrompt(rawPrompt: string, rawCustomInstructions = ""): {
    cleanPrompt: string;
    cleanSystemInstructions: string;
    flaggedInjection: boolean;
} {
    const stripControl = (s: string) =>
        s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();

    const cleanPrompt = stripControl(rawPrompt).slice(0, 4000);
    const cleanSystemInstructions = stripControl(rawCustomInstructions).slice(0, 1200);

    const combined = `${cleanPrompt}\n${cleanSystemInstructions}`;
    const flaggedInjection = PROMPT_INJECTION_PATTERNS.some(re => re.test(combined));

    return {
        cleanPrompt,
        cleanSystemInstructions,
        flaggedInjection,
    };
}
