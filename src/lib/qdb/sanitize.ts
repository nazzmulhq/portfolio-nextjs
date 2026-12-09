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

const clientDeviceMetadataSchema = z.strictObject({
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

export const billingCheckoutFlexibleSchema = z
    .strictObject({
        plan_code: planCodeSchema.optional(),
        package_code: z.string().trim().min(2).max(64).optional(),
    })
    .refine(
        v => Boolean(v.plan_code || v.package_code),
        "plan_code or package_code is required.",
    );

export const accountProfileSchema = z.strictObject({
    name: safeTextField(2, 100, "Full name"),
    designation: safeTextField(2, 120, "Role / Designation").optional().or(z.literal("")),
    organization: safeTextField(1, 120, "Organization").optional().or(z.literal("")),
    csrf_token: z.string().min(10).max(256),
});

export const parentalControlsSchema = z.strictObject({
    is_enabled: z.boolean(),
    restricted_features: z.array(z.string().trim().min(1).max(64)).max(64),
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
