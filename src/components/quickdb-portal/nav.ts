import {
    ADMIN_AUDIT,
    ADMIN_HOME,
    ADMIN_LOGINS,
    ADMIN_OVERVIEW,
    ADMIN_PLANS,
    ADMIN_SECURITY,
    ADMIN_USAGE,
    MEMBER_HOME,
    PROFILE_PAGE,
} from "@src/lib/qdb/portalPaths";
import type { IconName } from "./icons";

export interface NavItem {
    href: string;
    label: string;
    icon: IconName;
    /** Heading the item sits under in the left sidebar. */
    group?: string;
}

export function memberNav(options: { plansVisible: boolean }): NavItem[] {
    return [
        ...(options.plansVisible
            ? [{ href: MEMBER_HOME, label: "Plan & billing", icon: "card" as const, group: "Account" }]
            : []),
        { href: PROFILE_PAGE, label: "Profile", icon: "user", group: "Account" },
    ];
}

export function adminNav(can: (permission: string) => boolean): NavItem[] {
    const items: NavItem[] = [];
    if (can("admin.users.read")) {
        items.push({ href: ADMIN_OVERVIEW, label: "Overview", icon: "chart", group: "Manage" });
    }
    if (can("admin.subscriptions.manage")) {
        items.push({ href: ADMIN_PLANS, label: "Plans & permissions", icon: "plans", group: "Manage" });
    }
    if (can("admin.users.read")) {
        items.push(
            { href: ADMIN_HOME, label: "Users & billing", icon: "users", group: "Manage" },
            { href: ADMIN_USAGE, label: "Feature usage", icon: "bolt", group: "Manage" },
        );
    }
    if (can("admin.security.read")) {
        items.push(
            { href: ADMIN_AUDIT, label: "Audit logs", icon: "rows", group: "Activity" },
            { href: ADMIN_LOGINS, label: "Sign-in history", icon: "door", group: "Activity" },
            { href: ADMIN_SECURITY, label: "Security events", icon: "shield", group: "Activity" },
        );
    }
    return items;
}
