"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/* Titles and slugs only (the sidebar is a client component); built from
   nav.ts's NAV by DocsShell. */
export interface SidePage {
    slug: string;
    title: string;
    icon?: string;
    color?: string;
}
export interface SideGroup {
    title: string;
    icon: string;
    color: string;
    pages: SidePage[];
}
export interface SideSection {
    title: string;
    items: (SidePage | SideGroup)[];
}

const isGroup = (i: SidePage | SideGroup): i is SideGroup => "pages" in i;

const SPRITE = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/quickdb-docs/codicons.svg`;

/** A Codicon from the guide's sprite (the icons QuickDB's Tools view uses). */
function Icon({ name, color }: { name: string; color?: string }) {
    return (
        <svg
            className={`qd-ico${color ? ` qd-c-${color}` : ""}`}
            aria-hidden="true"
            focusable="false"
        >
            <use href={`${SPRITE}#${name}`} />
        </svg>
    );
}

function PageLink({
    base,
    p,
    current,
}: {
    base: string;
    p: SidePage;
    current: string;
}) {
    const on = p.slug === current;
    return (
        <li>
            <Link
                href={`${base}/${p.slug}`}
                className={on ? "is-current" : undefined}
                aria-current={on ? "page" : undefined}
            >
                {p.icon && <Icon name={p.icon} color={p.color} />}
                <span>{p.title}</span>
            </Link>
        </li>
    );
}

function NavTree({
    base,
    sections,
    current,
}: {
    base: string;
    sections: SideSection[];
    current: string;
}) {
    return (
        <nav className="qd-nav" aria-label="User guide">
            <Link
                href={base}
                className={`qd-nav-home${current === "" ? " is-current" : ""}`}
                aria-current={current === "" ? "page" : undefined}
            >
                Overview
            </Link>
            {sections.map(s => (
                <div key={s.title} className="qd-nav-group">
                    <p className="qd-nav-title">{s.title}</p>
                    <ul>
                        {s.items.map(item =>
                            isGroup(item) ? (
                                <li key={item.title} className="qd-nav-sub">
                                    {/* Open by default, like the Tools view;
                                        the reader can fold any group. */}
                                    <details
                                        open
                                        data-has-current={
                                            item.pages.some(
                                                p => p.slug === current,
                                            ) || undefined
                                        }
                                    >
                                        <summary>
                                            <Icon name="chevron-right" />
                                            <Icon
                                                name={item.icon}
                                                color={item.color}
                                            />
                                            <span>{item.title}</span>
                                            <span className="qd-nav-count">
                                                {item.pages.length}
                                            </span>
                                        </summary>
                                        <ul>
                                            {item.pages.map(p => (
                                                <PageLink
                                                    key={p.slug}
                                                    base={base}
                                                    p={p}
                                                    current={current}
                                                />
                                            ))}
                                        </ul>
                                    </details>
                                </li>
                            ) : (
                                <PageLink
                                    key={item.slug}
                                    base={base}
                                    p={item}
                                    current={current}
                                />
                            ),
                        )}
                    </ul>
                </div>
            ))}
        </nav>
    );
}

/**
 * The guide's sidebar, mirroring the QuickDB extension's: its views
 * (Connections, Tools, Query History, Saved Queries) and, inside Tools, the
 * same groups, names, icons and order. It lives in the (docs) layout, so it
 * stays mounted between pages and keeps its own scroll position; the current
 * page comes from the URL. Narrow screens get it in a <details> disclosure.
 */
export default function DocsSidebar({
    base,
    sections,
}: {
    base: string;
    sections: SideSection[];
}) {
    const pathname = usePathname();
    const current = pathname === base ? "" : pathname.slice(base.length + 1);
    const columnRef = useRef<HTMLDivElement>(null);
    const mobileRef = useRef<HTMLDetailsElement>(null);

    useEffect(() => {
        // A page picked from the open mobile menu: fold it so the page shows.
        if (mobileRef.current) mobileRef.current.open = false;

        const column = columnRef.current;
        if (!column) return;
        // A folded group holding the current page opens again.
        column
            .querySelectorAll<HTMLDetailsElement>("details[data-has-current]")
            .forEach(d => {
                d.open = true;
            });
        // Keep the current page's link visible inside the sidebar (after
        // Previous / Next, search or a fresh load), scrolling only the sidebar.
        const link = column.querySelector<HTMLElement>('[aria-current="page"]');
        if (!link) return;
        const box = column.getBoundingClientRect();
        const at = link.getBoundingClientRect();
        if (at.top < box.top + 8 || at.bottom > box.bottom - 8) {
            column.scrollTop += at.top - box.top - (box.height - at.height) / 2;
        }
    }, [pathname]);

    return (
        <aside className="qd-side">
            <details className="qd-side-mobile" ref={mobileRef}>
                <summary>Browse the guide</summary>
                <NavTree base={base} sections={sections} current={current} />
            </details>
            <div className="qd-side-desktop" ref={columnRef}>
                <NavTree base={base} sections={sections} current={current} />
            </div>
        </aside>
    );
}
