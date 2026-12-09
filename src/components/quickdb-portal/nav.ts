import type { IconName } from "./icons";

interface NavItem {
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
