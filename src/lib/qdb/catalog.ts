export interface PlanCatalogEntry {
    code: string;
    name: string;
    priceCents: number;
    currency: string;
    billingInterval: "month" | "year" | "custom";
    deviceLimit: number;
    storageLimitMb: number;
    description: string;
    sortOrder: number;
    badgeLabel: string | null;
    features: Record<string, { enabled: boolean; limitValue: number | null }>;
}

export const FEATURE_DESCRIPTIONS: Record<string, string> = {
    basic_tools: "Core SQL & NoSQL explorer, schema browser, and safe query runner",
    ai_generation: "AI query assistant, schema-aware SQL generation, and explanations",
    advanced_analysis: "Query profiler, index advisor, and execution plan visualizer",
    voice_assistant: "Hands-free AI voice assistant inside the workspace",
    team_features: "Team policies, parental/governance controls, and shared workspace presets",
    pets_companion: "Interactive workspace companion / Pets mode",
};

export const PLAN_CATALOG: PlanCatalogEntry[] = [
    {
        code: "free",
        name: "Free",
        priceCents: 0,
        currency: "usd",
        billingInterval: "month",
        deviceLimit: 1,
        storageLimitMb: 100,
        description: "Essential tools for individual developers exploring QuickDB.",
        sortOrder: 10,
        badgeLabel: null,
        features: {
            basic_tools: { enabled: true, limitValue: null },
            ai_generation: { enabled: true, limitValue: 10 },
            advanced_analysis: { enabled: false, limitValue: null },
            voice_assistant: { enabled: false, limitValue: null },
            team_features: { enabled: false, limitValue: null },
            pets_companion: { enabled: true, limitValue: null },
        },
    },
    {
        code: "pro",
        name: "Pro",
        priceCents: 1900,
        currency: "usd",
        billingInterval: "month",
        deviceLimit: 3,
        storageLimitMb: 5120,
        description: "Full AI generation, advanced code/query analysis, voice, and 3 devices.",
        sortOrder: 20,
        badgeLabel: "Popular",
        features: {
            basic_tools: { enabled: true, limitValue: null },
            ai_generation: { enabled: true, limitValue: 100 },
            advanced_analysis: { enabled: true, limitValue: null },
            voice_assistant: { enabled: true, limitValue: null },
            team_features: { enabled: false, limitValue: null },
            pets_companion: { enabled: true, limitValue: null },
        },
    },
    {
        code: "enterprise",
        name: "Enterprise",
        priceCents: 7900,
        currency: "usd",
        billingInterval: "month",
        deviceLimit: 15,
        storageLimitMb: 51200,
        description: "Organization governance, policy controls, expanded quotas, and 15 devices.",
        sortOrder: 30,
        badgeLabel: null,
        features: {
            basic_tools: { enabled: true, limitValue: null },
            ai_generation: { enabled: true, limitValue: 1000 },
            advanced_analysis: { enabled: true, limitValue: null },
            voice_assistant: { enabled: true, limitValue: null },
            team_features: { enabled: true, limitValue: null },
            pets_companion: { enabled: true, limitValue: null },
        },
    },
];

export const RBAC_PERMISSIONS: { code: string; description: string }[] = [
    { code: "admin.access", description: "Access the platform admin management portal" },
    { code: "admin.users.read", description: "View user accounts, profiles, and login history" },
    { code: "admin.users.manage", description: "Suspend or activate user accounts and manage roles" },
    { code: "admin.devices.manage", description: "View and revoke extension devices and sessions" },
    { code: "admin.subscriptions.manage", description: "Manage subscriptions, plans, and billing overrides" },
    { code: "admin.features.manage", description: "Toggle feature flags and user entitlements" },
    { code: "admin.settings.manage", description: "Manage system and user portal settings" },
    { code: "admin.privacy.audit", description: "Audit user privacy controls, exports, and archived chats" },
    { code: "admin.security.read", description: "View audit logs and security anomaly events" },
];

export const RBAC_ROLES: {
    code: string;
    name: string;
    permissions: string[];
}[] = [
    {
        code: "super_admin",
        name: "Super Administrator",
        permissions: RBAC_PERMISSIONS.map(p => p.code),
    },
    {
        code: "admin",
        name: "Administrator",
        permissions: RBAC_PERMISSIONS.map(p => p.code),
    },
    {
        code: "support",
        name: "Support Specialist",
        permissions: ["admin.access", "admin.users.read", "admin.devices.manage", "admin.security.read"],
    },
    {
        code: "user",
        name: "Member",
        permissions: [],
    },
];

export const DEFAULT_USER_PREFERENCES = {
    general: {
        language: "en",
        timezone: "UTC",
        locale: "en-US",
        default_workspace_behavior: "restore_last",
        auto_update_channel: "stable",
    },
    appearance: {
        theme: "dark",
        accent_color: "#3fdd9f",
        sidebar_density: "comfortable",
        code_font_size: 14,
    },
    notifications: {
        email_security_alerts: true,
        email_billing_alerts: true,
        in_app_alerts: true,
        product_announcements: false,
        webhook_alerts: false,
    },
    voice: {
        enabled: true,
        voice_model: "alloy-studio",
        input_language: "en-US",
        output_language: "en-US",
        speech_speed: 1.0,
    },
    personalization: {
        custom_instructions: "",
        coding_style: "clean-typed",
        tone: "concise",
        verbosity: "balanced",
    },
    pets: {
        enabled: true,
        companion_theme: "mint-byte",
        animation_speed: "normal",
    },
    keyboard: {
        open_palette: "Ctrl+Shift+Q",
        run_query: "Ctrl+Enter",
        ai_assist: "Ctrl+Shift+A",
        toggle_sidebar: "Ctrl+B",
    },
};
