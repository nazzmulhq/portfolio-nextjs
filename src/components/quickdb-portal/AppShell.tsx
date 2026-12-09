import Link from "next/link";
import type { ReactNode } from "react";
import { ADMIN_OVERVIEW, MEMBER_HOME, PROFILE_PAGE } from "@src/lib/qdb/portalPaths";
import type { WebSessionContext } from "@src/lib/qdb/services/types";
import NavLink from "./client/NavLink";
import SubmitButton from "./client/SubmitButton";
import { Icon } from "./icons";
import type { NavItem } from "./nav";
import ProfileAvatar from "./ProfileAvatar";

interface AppShellProps {
    session: WebSessionContext;
    variant: "member" | "admin";
    nav: NavItem[];
    announcement?: string;
    maintenance?: boolean;
    /** Members with a staff role get a link across to the admin pages. */
    showConsoleLink?: boolean;
    children: ReactNode;
}

/** Left sidebar with the page links, the signed-in member and sign-out, beside the page. */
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
    const groups: { name: string; items: NavItem[] }[] = [];
    for (const item of nav) {
        const name = item.group ?? "Pages";
        const group = groups.find(g => g.name === name);
        if (group) group.items.push(item);
        else groups.push({ name, items: [item] });
    }

    return (
        <div className="qdb-app" data-variant={variant}>
            <a href="#main" className="qdb-sr-only">
                Skip to content
            </a>
            {maintenance && (
                <div className="qdb-announce qdb-announce-warn" role="status">
                    Maintenance mode is on. Members see the maintenance page; staff keep full access.
                </div>
            )}
            {announcement && (
                <div className="qdb-announce" role="status">
                    {announcement}
                </div>
            )}
            <aside className="qdb-sidebar">
                <Link href={variant === "admin" ? ADMIN_OVERVIEW : MEMBER_HOME} className="qdb-brand">
                    {/* Plain <img>: next/image emits an inline style that the strict CSP blocks. */}
                    <img src="/images/quickdb-portal/quickdb-mark.webp" alt="" className="qdb-brand-img" />
                    <span className="qdb-brand-name">QuickDB</span>
                    {variant === "admin" && <span className="qdb-brand-tag">Admin</span>}
                </Link>

                <nav className="qdb-sidenav" aria-label={variant === "admin" ? "Admin pages" : "Account pages"}>
                    {groups.map(group => (
                        <div key={group.name} className="qdb-navgroup">
                            {groups.length > 1 && <span className="qdb-navgroup-title">{group.name}</span>}
                            {group.items.map(item => (
                                <NavLink key={item.href} href={item.href} exact={item.href === ADMIN_OVERVIEW}>
                                    <Icon name={item.icon} />
                                    <span>{item.label}</span>
                                </NavLink>
                            ))}
                        </div>
                    ))}
                </nav>

                <div className="qdb-sidebar-foot">
                    {variant === "admin" ? (
                        <Link href={MEMBER_HOME} className="qdb-switch-link" title="Your own plan and profile">
                            <Icon name="user" />
                            <span>My account</span>
                        </Link>
                    ) : (
                        showConsoleLink && (
                            <Link href={ADMIN_OVERVIEW} className="qdb-switch-link" title="Admin pages">
                                <Icon name="shield" />
                                <span>Admin</span>
                            </Link>
                        )
                    )}
                    <Link href={PROFILE_PAGE} className="qdb-me" title="Your profile">
                        <ProfileAvatar name={displayName} avatarUrl={user.avatarUrl} />
                        <span className="qdb-me-text">
                            <span className="qdb-me-name">{displayName}</span>
                            <span className="qdb-me-mail">{user.email}</span>
                        </span>
                    </Link>
                    <form method="post" action="/api/quickdb/web/logout" className="qdb-inline-form">
                        <input type="hidden" name="csrf_token" value={session.csrfToken} />
                        {variant === "admin" && <input type="hidden" name="return_to" value="admin" />}
                        <SubmitButton variant="secondary" size="sm" pendingLabel="Signing out">
                            Sign out
                        </SubmitButton>
                    </form>
                </div>
            </aside>
            <main className="qdb-page" id="main">
                {children}
            </main>
        </div>
    );
}
