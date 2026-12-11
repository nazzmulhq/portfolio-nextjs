export interface UserRow {
    id: string;
    email: string;
    name: string | null;
    avatar_url: string | null;
    designation: string | null;
    onboarding_meta_json: string | Record<string, unknown> | null;
    terms_accepted_at: Date | string | null;
    terms_version: string | null;
    onboarding_completed: number | boolean;
    is_active: number | boolean;
    is_verified: number | boolean;
    mfa_enabled: number | boolean;
    created_at: Date | string;
    updated_at: Date | string;
}

export interface SafeUserDto {
    id: string;
    email: string;
    name: string | null;
    /** The uploaded photo when there is one, else the Google or GitHub picture. */
    avatarUrl: string | null;
    /** True when avatarUrl is a photo the member uploaded (it can be removed). */
    hasUploadedPhoto: boolean;
    designation: string | null;
    onboardingMeta: {
        team_size?: string;
        primary_use_case?: string;
        organization?: string;
    };
    termsAcceptedAt: string | null;
    termsVersion: string | null;
    onboardingCompleted: boolean;
    isActive: boolean;
    isVerified: boolean;
    mfaEnabled: boolean;
    roles: string[];
    permissions: string[];
    createdAt: string;
}

export interface WebSessionContext {
    sessionId: string;
    csrfToken: string;
    mfaVerifiedAt: string | null;
    user: SafeUserDto;
}

export interface ExtensionAuthContext {
    user: SafeUserDto;
    deviceId: string;
    sessionId: string;
    jti: string;
}

export interface PlanSummary {
    id: string;
    code: string;
    name: string;
    priceCents: number;
    currency: string;
    billingInterval: string;
    stripePriceId: string | null;
    /** The Paddle price (pri_…) this plan sells at; a paid plan without one isn't on sale through Paddle. */
    paddlePriceId: string | null;
    deviceLimit: number;
    description: string;
    isActive: boolean;
    isPublic: boolean;
    sortOrder: number;
    badgeLabel: string | null;
}

interface PlanFeatureSummary {
    featureKey: string;
    enabled: boolean;
    /** UTC ISO instant the feature switches on; null = already on. */
    availableFrom: string | null;
    /** UTC ISO instant the feature switches off; null = never. */
    availableUntil: string | null;
    /** Lowest extension version that gets the feature (x.y.z); null = any. */
    minVersion: string | null;
}

export interface PlanWithFeatures extends PlanSummary {
    features: PlanFeatureSummary[];
}

export interface EffectiveEntitlements {
    subscription: {
        id: string | null;
        plan: string;
        planName: string;
        isPaid?: boolean;
        status: string;
        expiresAt: string | null;
        cancelAtPeriodEnd: boolean;
    };
    features: Record<
        string,
        {
            enabled: boolean;
            source?: string;
            /** Why a plan-enabled feature is off right now. */
            gated?: "not_started" | "ended" | "version";
            available_from?: string | null;
            available_until?: string | null;
            min_version?: string | null;
        }
    >;
    device: {
        active: boolean;
        device_limit: number;
        active_devices_count: number;
    };
}

export function hasAdminAccess(user: SafeUserDto, permission = "admin.access"): boolean {
    return user.roles.includes("super_admin") || user.permissions.includes(permission);
}

export function toBool(v: unknown): boolean {
    return v === true || v === 1 || v === "1";
}

export function toIso(v: Date | string | null | undefined): string | null {
    if (!v) return null;
    if (v instanceof Date) return v.toISOString();
    return new Date(v).toISOString();
}

export function parseJsonCol<T>(val: unknown, fallback: T): T {
    if (val === null || val === undefined) return fallback;
    if (typeof val === "string") {
        try {
            return JSON.parse(val) as T;
        } catch {
            return fallback;
        }
    }
    if (typeof val === "object") {
        return val as T;
    }
    return fallback;
}
