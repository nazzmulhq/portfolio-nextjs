import { ADMIN_HOME, ADMIN_PLANS, MEMBER_HOME, PROFILE_PAGE } from "@src/lib/qdb/portalPaths";
import type { IconName } from "./icons";

export interface NavItem {
    href: string;
    label: string;
    icon: IconName;
}

export function memberNav(options: { plansVisible: boolean }): NavItem[] {
    return [
        ...(options.plansVisible ? [{ href: MEMBER_HOME, label: "Plan & billing", icon: "card" as const }] : []),
        { href: PROFILE_PAGE, label: "Profile", icon: "user" },
    ];
}

export function adminNav(can: (permission: string) => boolean): NavItem[] {
    const items: NavItem[] = [];
    if (can("admin.subscriptions.manage")) {
        items.push({ href: ADMIN_PLANS, label: "Plans & permissions", icon: "plans" });
    }
    if (can("admin.users.read")) {
        items.push({ href: ADMIN_HOME, label: "Users & billing", icon: "users" });
    }
    return items;
}
