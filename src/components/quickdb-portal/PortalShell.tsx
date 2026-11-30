import Link from "next/link";
import type { ReactNode } from "react";
import type { WebSessionContext } from "@src/lib/qdb/services/types";

interface NavItem {
    href: string;
    label: string;
}

const PLATFORM_ADMIN_ITEMS: NavItem[] = [
    { href: "/quickdb/admin", label: "Dashboard & Analytics" },
    { href: "/quickdb/admin/users", label: "Users & RBAC Roles" },
    { href: "/quickdb/admin/devices", label: "Devices & Active Sessions" },
    { href: "/quickdb/admin/subscriptions", label: "Subscriptions & Plans" },
    { href: "/quickdb/admin/features", label: "Feature Flags & Entitlements" },
    { href: "/quickdb/admin/audit-logs", label: "Audit Logs" },
    { href: "/quickdb/admin/login-history", label: "Login History" },
    { href: "/quickdb/admin/security-events", label: "Security Events" },
];

const ACCOUNT_SETTINGS_ITEMS: NavItem[] = [
    { href: "/quickdb/admin/settings/security", label: "Security and login" },
    { href: "/quickdb/admin/settings/account", label: "Account" },
    { href: "/quickdb/admin/settings/parental-controls", label: "Parental controls" },
    { href: "/quickdb/admin/settings/trusted-contact", label: "Trusted contact" },
    { href: "/quickdb/admin/settings/usage", label: "Usage" },
    { href: "/quickdb/admin/settings/billing", label: "Billing" },
];

const APP_SETTINGS_ITEMS: NavItem[] = [
    { href: "/quickdb/admin/settings/app/general", label: "General" },
    { href: "/quickdb/admin/settings/app/appearance", label: "Appearance" },
    { href: "/quickdb/admin/settings/app/notifications", label: "Notifications" },
    { href: "/quickdb/admin/settings/app/voice", label: "Voice" },
    { href: "/quickdb/admin/settings/app/personalization", label: "Personalization" },
    { href: "/quickdb/admin/settings/app/pets", label: "Pets" },
    { href: "/quickdb/admin/settings/app/keyboard", label: "Keyboard" },
];

const DATA_PRIVACY_ITEMS: NavItem[] = [
    { href: "/quickdb/admin/settings/data/archived-chats", label: "Archived chats" },
    { href: "/quickdb/admin/settings/data/storage", label: "Storage" },
    { href: "/quickdb/admin/settings/data/controls", label: "Data controls" },
];

interface PortalShellProps {
    session: WebSessionContext;
    currentPath: string;
    pageTitle: string;
    pageSubtitle?: string;
    okMessage?: string | null;
    errorMessage?: string | null;
    children: ReactNode;
}

export default function PortalShell({
    session,
    currentPath,
    pageTitle,
    pageSubtitle,
    okMessage,
    errorMessage,
    children,
}: PortalShellProps) {
    const isAdmin =
        session.user.roles.includes("super_admin") ||
        session.user.permissions.includes("admin.access");

    const renderNavGroup = (title: string, items: NavItem[]) => (
        <div>
            <div className="qdb-nav-group-title">{title}</div>
            <nav className="qdb-nav-list" aria-label={title}>
                {items.map(item => {
                    const active = currentPath === item.href;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={
                                active ? "qdb-nav-link qdb-nav-link-active" : "qdb-nav-link"
                            }
                        >
                            <span>{item.label}</span>
                        </Link>
                    );
                })}
            </nav>
        </div>
    );

    return (
        <div className="qdb-shell">
            <aside className="qdb-sidebar">
                <div className="qdb-brand">
                    {/* eslint-disable-next-line @next/next/no-img-element -- Avoids next/image inline style attr under strict CSP */}
                    <img
                        src="/images/quickdb-portal/quickdb-mark.webp"
                        alt="QuickDB"
                        className="qdb-brand-img"
                    />
                    <div>
                        <div className="qdb-brand-title">QuickDB Portal</div>
                        <div className="qdb-brand-sub">
                            {session.user.designation || "Member Workspace"}
                        </div>
                    </div>
                </div>

                {renderNavGroup("Workspace", [{ href: "/quickdb/dashboard", label: "Dashboard" }])}
                {isAdmin && renderNavGroup("Platform Management", PLATFORM_ADMIN_ITEMS)}
                {renderNavGroup("Account", ACCOUNT_SETTINGS_ITEMS)}
                {renderNavGroup("App", APP_SETTINGS_ITEMS)}
                {renderNavGroup("Data & Privacy", DATA_PRIVACY_ITEMS)}
            </aside>

            <div className="qdb-main">
                <header className="qdb-topbar">
                    <div>
                        <h1 className="qdb-h1">{pageTitle}</h1>
                        {pageSubtitle && <p className="qdb-muted">{pageSubtitle}</p>}
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="text-right">
                            <div className="text-sm font-semibold text-slate-100">
                                {session.user.name || session.user.email}
                            </div>
                            <div className="text-xs text-slate-400">{session.user.email}</div>
                        </div>
                        {session.user.mfaEnabled && (
                            <span className="qdb-badge qdb-badge-green">MFA Active</span>
                        )}
                        <form method="post" action="/api/quickdb/web/logout">
                            <input type="hidden" name="csrf_token" value={session.csrfToken} />
                            <button type="submit" className="qdb-btn qdb-btn-secondary">
                                Sign out
                            </button>
                        </form>
                    </div>
                </header>

                <main className="qdb-content">
                    {okMessage && <div className="qdb-alert qdb-alert-ok">{okMessage}</div>}
                    {errorMessage && <div className="qdb-alert qdb-alert-error">{errorMessage}</div>}
                    {children}
                </main>
            </div>
        </div>
    );
}
