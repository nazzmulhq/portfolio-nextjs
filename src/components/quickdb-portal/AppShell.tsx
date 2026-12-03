import Link from "next/link";
import type { ReactNode } from "react";
import type { WebSessionContext } from "@src/lib/qdb/services/types";
import NavLink from "./client/NavLink";
import NavToggle from "./client/NavToggle";
import SubmitButton from "./client/SubmitButton";
import { Icon } from "./icons";
import type { NavGroup } from "./nav";
import ProfileAvatar from "./ProfileAvatar";

const ROLE_LABELS: Record<string, string> = {
    super_admin: "Super administrator",
    admin: "Administrator",
    support: "Support",
};

function roleLabel(roles: string[]): string {
    const staff = roles.filter(r => r in ROLE_LABELS).map(r => ROLE_LABELS[r]);
    return staff[0] ?? "Member";
}

interface AppShellProps {
    session: WebSessionContext;
    variant: "member" | "admin";
    nav: NavGroup[];
    announcement?: string;
    maintenance?: boolean;
    showConsoleLink?: boolean;
    children: ReactNode;
}

export default function AppShell({
    session,
    variant,
    nav,
    announcement,
    maintenance,
    showConsoleLink,
    children,
}: AppShellProps) {
    const { user } = session;
    const displayName = user.name || user.email;

    return (
        <div className="qdb-shell" id="qdb-shell" data-nav-open="false" data-variant={variant}>
            <aside className="qdb-sidebar" id="qdb-sidebar" aria-label="Main navigation">
                <div className="qdb-sidebar-head">
                    <Link href={variant === "admin" ? "/quickdb/admin" : "/quickdb/dashboard"} className="qdb-brand">
                        {/* eslint-disable-next-line @next/next/no-img-element -- next/image emits an inline style that the strict CSP blocks */}
                        <img src="/images/quickdb-portal/quickdb-mark.webp" alt="" className="qdb-brand-img" />
                        <span className="qdb-brand-name">QuickDB</span>
                    </Link>
                    <NavToggle mode="close">
                        <Icon name="close" />
                        <span className="qdb-sr-only">Close menu</span>
                    </NavToggle>
                </div>

                <div className="qdb-context">
                    <span className="qdb-context-title">
                        {variant === "admin" ? "Admin console" : "Account portal"}
                    </span>
                    <span className="qdb-hint">
                        {variant === "admin" ? roleLabel(user.roles) : user.designation || "Member"}
                    </span>
                </div>

                {nav.map(group => (
                    <nav key={group.title} className="qdb-nav-group" aria-label={group.title}>
                        <span className="qdb-nav-heading">{group.title}</span>
                        {group.items.map(item => (
                            <NavLink key={item.href} href={item.href} exact={item.exact}>
                                <Icon name={item.icon} />
                                <span>{item.label}</span>
                            </NavLink>
                        ))}
                    </nav>
                ))}

                {variant === "admin" ? (
                    <nav className="qdb-nav-group" aria-label="Your account">
                        <span className="qdb-nav-heading">Your account</span>
                        <NavLink href="/quickdb/dashboard">
                            <Icon name="door" />
                            <span>Member portal</span>
                        </NavLink>
                        <NavLink href="/quickdb/settings/security">
                            <Icon name="lock" />
                            <span>Security & 2FA</span>
                        </NavLink>
                    </nav>
                ) : (
                    showConsoleLink && (
                        <nav className="qdb-nav-group" aria-label="Administration">
                            <span className="qdb-nav-heading">Administration</span>
                            <NavLink href="/quickdb/admin">
                                <Icon name="key" />
                                <span>Admin console</span>
                            </NavLink>
                        </nav>
                    )
                )}
            </aside>

            <div className="qdb-main">
                {maintenance && (
                    <div className="qdb-announce qdb-announce-warn" role="status">
                        Maintenance mode is on. Members see the maintenance page; administrators keep full access.
                    </div>
                )}
                {announcement && (
                    <div className="qdb-announce" role="status">
                        {announcement}
                    </div>
                )}
                <header className="qdb-topbar">
                    <NavToggle mode="open">
                        <Icon name="menu" />
                        <span className="qdb-sr-only">Open menu</span>
                    </NavToggle>
                    {variant === "admin" && (
                        <div className="qdb-topbar-context">
                            <span>CONTROL PLANE</span>
                            <strong>Administrator workspace</strong>
                        </div>
                    )}
                    <div className="qdb-topbar-spacer" />
                    {user.mfaEnabled && (
                        <span className="qdb-badge qdb-badge-green" title="Two-factor authentication is on">
                            2FA on
                        </span>
                    )}
                    <div className="qdb-user">
                        <ProfileAvatar name={displayName} avatarUrl={user.avatarUrl} />
                        <span className="qdb-user-text">
                            <span className="qdb-user-name">{displayName}</span>
                            <span className="qdb-user-mail">{user.email}</span>
                        </span>
                    </div>
                    <form method="post" action="/api/quickdb/web/logout" className="qdb-inline-form">
                        <input type="hidden" name="csrf_token" value={session.csrfToken} />
                        {variant === "admin" && <input type="hidden" name="return_to" value="admin" />}
                        <SubmitButton variant="secondary" size="sm" pendingLabel="Signing out">
                            Sign out
                        </SubmitButton>
                    </form>
                </header>
                <main className="qdb-content" id="main">
                    {children}
                </main>
            </div>
        </div>
    );
}
