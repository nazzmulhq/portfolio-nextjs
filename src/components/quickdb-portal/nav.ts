import type { IconName } from "./icons";

export interface NavItem {
    href: string;
    label: string;
    icon: IconName;
    exact?: boolean;
    permission?: string;
}

export interface NavGroup {
    title: string;
    items: NavItem[];
}

export function memberNav(options: { plansVisible: boolean }): NavGroup[] {
    return [
        {
            title: "Workspace",
            items: [
                { href: "/quickdb/dashboard", label: "Overview", icon: "dashboard" },
                { href: "/quickdb/settings/usage", label: "Usage & limits", icon: "gauge" },
                ...(options.plansVisible
                    ? [{ href: "/quickdb/settings/billing", label: "Plan & billing", icon: "card" as const }]
                    : []),
            ],
        },
        {
            title: "Account",
            items: [
                { href: "/quickdb/settings/account", label: "Profile", icon: "user" },
                { href: "/quickdb/settings/security", label: "Security & devices", icon: "lock" },
                { href: "/quickdb/settings/trusted-contact", label: "Trusted contacts", icon: "contact" },
                { href: "/quickdb/settings/parental-controls", label: "Feature restrictions", icon: "shield" },
            ],
        },
        {
            title: "Preferences",
            items: [
                { href: "/quickdb/settings/app/general", label: "General", icon: "sliders" },
                { href: "/quickdb/settings/app/appearance", label: "Appearance", icon: "sliders" },
                { href: "/quickdb/settings/app/notifications", label: "Notifications", icon: "mail" },
                { href: "/quickdb/settings/app/personalization", label: "AI personalization", icon: "sliders" },
                { href: "/quickdb/settings/app/voice", label: "Voice", icon: "sliders" },
                { href: "/quickdb/settings/app/keyboard", label: "Keyboard", icon: "sliders" },
                { href: "/quickdb/settings/app/pets", label: "Companion", icon: "sliders" },
            ],
        },
        {
            title: "Data & privacy",
            items: [
                { href: "/quickdb/settings/data/storage", label: "Storage", icon: "database" },
                { href: "/quickdb/settings/data/archived-chats", label: "Archived chats", icon: "archive" },
                { href: "/quickdb/settings/data/controls", label: "Privacy & export", icon: "shield" },
            ],
        },
    ];
}

const ADMIN_GROUPS: NavGroup[] = [
    {
        title: "Console",
        items: [{ href: "/quickdb/admin", label: "Overview", icon: "dashboard", exact: true }],
    },
    {
        title: "People",
        items: [
            { href: "/quickdb/admin/users", label: "Users & roles", icon: "users", permission: "admin.users.read" },
            {
                href: "/quickdb/admin/devices",
                label: "Devices",
                icon: "device",
                permission: "admin.devices.manage",
            },
        ],
    },
    {
        title: "Plans & billing",
        items: [
            { href: "/quickdb/admin/plans", label: "Plans", icon: "plans", permission: "admin.subscriptions.manage" },
            {
                href: "/quickdb/admin/subscriptions",
                label: "Subscriptions",
                icon: "card",
                permission: "admin.subscriptions.manage",
            },
            {
                href: "/quickdb/admin/features",
                label: "Feature matrix",
                icon: "flag",
                permission: "admin.features.manage",
            },
        ],
    },
    {
        title: "Platform",
        items: [
            {
                href: "/quickdb/admin/access",
                label: "Access & sign-in",
                icon: "gate",
                permission: "admin.settings.manage",
            },
        ],
    },
    {
        title: "Security",
        items: [
            { href: "/quickdb/admin/audit-logs", label: "Audit log", icon: "log", permission: "admin.security.read" },
            {
                href: "/quickdb/admin/login-history",
                label: "Sign-in history",
                icon: "history",
                permission: "admin.users.read",
            },
            {
                href: "/quickdb/admin/security-events",
                label: "Security events",
                icon: "alert",
                permission: "admin.security.read",
            },
        ],
    },
];

export function adminNav(can: (permission: string) => boolean): NavGroup[] {
    return ADMIN_GROUPS.map(group => ({
        ...group,
        items: group.items.filter(item => !item.permission || can(item.permission)),
    })).filter(group => group.items.length > 0);
}
