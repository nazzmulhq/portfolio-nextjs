"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export interface NavSection {
    title: string;
    pages: { slug: string; title: string }[];
}

function NavLinks({
    base,
    sections,
    current,
}: {
    base: string;
    sections: NavSection[];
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
                        {s.pages.map(p => {
                            const on = p.slug === current;
                            return (
                                <li key={p.slug}>
                                    <Link
                                        href={`${base}/${p.slug}`}
                                        className={
                                            on ? "is-current" : undefined
                                        }
                                        aria-current={on ? "page" : undefined}
                                    >
                                        {p.title}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            ))}
        </nav>
    );
}

/**
 * The guide's section sidebar. It lives in the (docs) layout, so it stays
 * mounted between pages and keeps its own scroll position; the current page
 * comes from the URL. Desktop: a sticky column that scrolls on its own.
 * Narrow screens: a <details> disclosure above the page.
 */
export default function DocsSidebar({
    base,
    sections,
}: {
    base: string;
    sections: NavSection[];
}) {
    const pathname = usePathname();
    const current = pathname === base ? "" : pathname.slice(base.length + 1);
    const columnRef = useRef<HTMLDivElement>(null);
    const mobileRef = useRef<HTMLDetailsElement>(null);

    useEffect(() => {
        // A page picked from the open mobile menu: fold it so the page shows.
        if (mobileRef.current) mobileRef.current.open = false;

        // Keep the current page's link visible inside the sidebar (after
        // Previous / Next, search or a fresh load), scrolling only the sidebar.
        const column = columnRef.current;
        const link = column?.querySelector<HTMLElement>(
            '[aria-current="page"]',
        );
        if (!column || !link) return;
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
                <NavLinks base={base} sections={sections} current={current} />
            </details>
            <div className="qd-side-desktop" ref={columnRef}>
                <NavLinks base={base} sections={sections} current={current} />
            </div>
        </aside>
    );
}
