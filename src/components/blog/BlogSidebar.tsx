"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import BlogDrawer, { type DrawerSeriesLink } from "./BlogDrawer";

export interface SideNode {
    title: string;
    slug?: string;
    children?: SideNode[];
}

const contains = (n: SideNode, slug: string): boolean =>
    n.slug === slug || (n.children ?? []).some(c => contains(c, slug));

function Tree({
    nodes,
    base,
    current,
    depth,
}: {
    nodes: SideNode[];
    base: string;
    current: string;
    depth: number;
}) {
    return (
        <ul className={depth === 0 ? "bl-nav-root" : "bl-nav-sub"}>
            {nodes.map((n, i) => {
                const key = `${n.slug ?? n.title}-${i}`;
                const on = n.slug !== undefined && n.slug === current;
                const link =
                    n.slug !== undefined ? (
                        <Link
                            href={`${base}/${n.slug}`}
                            className={on ? "is-current" : undefined}
                            aria-current={on ? "page" : undefined}
                        >
                            {n.title}
                        </Link>
                    ) : (
                        <span>{n.title}</span>
                    );
                if (!n.children?.length) return <li key={key}>{link}</li>;
                const open =
                    contains(n, current) || (depth === 0 && current === "");
                return (
                    <li key={key} className="bl-nav-group">
                        <details open={open}>
                            <summary>
                                <svg
                                    viewBox="0 0 16 16"
                                    aria-hidden="true"
                                    className="bl-chev"
                                >
                                    <path
                                        d="M6 4l4 4-4 4"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.6"
                                    />
                                </svg>
                                {link}
                            </summary>
                            <Tree
                                nodes={n.children}
                                base={base}
                                current={current}
                                depth={depth + 1}
                            />
                        </details>
                    </li>
                );
            })}
        </ul>
    );
}

/**
 * The series sidebar. It sits in the series layout, so it stays mounted (and
 * keeps its scroll) between posts; the current post comes from the URL. The
 * groups on the path to the current post are open. Narrow screens get the
 * same tree in the ☰ drawer instead (BlogDrawer).
 */
export default function BlogSidebar({
    seriesKey,
    base,
    homeTitle,
    nodes,
    seriesLinks,
}: {
    seriesKey: string;
    base: string;
    homeTitle: string;
    nodes: SideNode[];
    seriesLinks: DrawerSeriesLink[];
}) {
    const pathname = usePathname();
    const current =
        pathname === base ? "" : decodeURI(pathname.slice(base.length + 1));
    const columnRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const column = columnRef.current;
        if (!column) return;
        const link = column.querySelector<HTMLElement>('[aria-current="page"]');
        if (!link) return;
        const box = column.getBoundingClientRect();
        const at = link.getBoundingClientRect();
        if (at.top < box.top + 8 || at.bottom > box.bottom - 8) {
            column.scrollTop += at.top - box.top - (box.height - at.height) / 2;
        }
    }, [pathname]);

    return (
        <aside className="bl-side">
            <BlogDrawer
                series={{ key: seriesKey, base, homeTitle, nodes }}
                seriesLinks={seriesLinks}
            />
            <div className="bl-side-desktop" ref={columnRef}>
                <nav aria-label="পোস্টের তালিকা" className="bl-nav">
                    <Link
                        href={base}
                        className={`bl-nav-home${current === "" ? " is-current" : ""}`}
                        aria-current={current === "" ? "page" : undefined}
                    >
                        {homeTitle}
                    </Link>
                    <Tree
                        nodes={nodes}
                        base={base}
                        current={current}
                        depth={0}
                    />
                </nav>
            </div>
        </aside>
    );
}
