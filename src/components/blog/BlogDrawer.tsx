"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    type KeyboardEvent,
    type ReactNode,
    useCallback,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from "react";
import { DRAWER_ID, MENU_BUTTON_ID, drawerStore } from "./drawerStore";

export interface DrawerNode {
    title: string;
    slug?: string;
    children?: DrawerNode[];
}

export interface DrawerSeriesLink {
    key: string;
    name: string;
    href: string;
}

/** The series the reader is in, when the drawer is shown on a series page. */
export interface DrawerSeries {
    key: string;
    base: string;
    homeTitle: string;
    nodes: DrawerNode[];
}

type Frame =
    | { kind: "root" }
    | { kind: "series" }
    | { kind: "group"; node: DrawerNode }
    | { kind: "toc" };

interface TocItem {
    id: string;
    text: string;
    sub: boolean;
}

/** Groups from the top of the tree down to the one that lists `current`. */
function pathTo(nodes: DrawerNode[], current: string): DrawerNode[] {
    for (const n of nodes) {
        if (!n.children?.length) continue;
        if (n.slug === current) return [n];
        if (n.children.some(c => c.slug === current && !c.children?.length))
            return [n];
        const deeper = pathTo(n.children, current);
        if (deeper.length) return [n, ...deeper];
    }
    return [];
}

function startStack(
    series: DrawerSeries | undefined,
    current: string,
): Frame[] {
    if (!series) return [{ kind: "root" }];
    return [
        { kind: "root" },
        { kind: "series" },
        ...pathTo(series.nodes, current).map(node => ({
            kind: "group" as const,
            node,
        })),
    ];
}

function readToc(): TocItem[] {
    return Array.from(
        document.querySelectorAll<HTMLAnchorElement>(".bl-toc li > a"),
    ).map(a => ({
        id: decodeURIComponent(a.hash.slice(1)),
        text: a.textContent ?? "",
        sub: a.parentElement?.classList.contains("is-sub") ?? false,
    }));
}

const Chevron = () => (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="bl-dr-chev">
        <path
            d="M6 3.5 10.5 8 6 12.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
        />
    </svg>
);

const TocIcon = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
            d="M4 6h11M4 12h11M4 18h11M19 6h1M19 12h1M19 18h1"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
        />
    </svg>
);

/**
 * The navigation drawer for narrow screens, after MkDocs Material (the
 * fastapi-bd site): it slides in from the left over a dimmed page, every
 * section is its own level with a back arrow, it opens at the level that
 * holds the current post, and the current post can list its own headings.
 */
export default function BlogDrawer({
    series,
    seriesLinks,
}: {
    series?: DrawerSeries;
    seriesLinks: DrawerSeriesLink[];
}) {
    const open = useSyncExternalStore(
        drawerStore.subscribe,
        drawerStore.get,
        drawerStore.getServer,
    );
    const pathname = usePathname();
    const current =
        series && pathname !== series.base
            ? decodeURI(pathname.slice(series.base.length + 1))
            : "";

    const [stack, setStack] = useState<Frame[]>(() =>
        startStack(series, current),
    );
    const [dir, setDir] = useState<"fwd" | "back">("fwd");
    const [toc, setToc] = useState<TocItem[]>([]);
    const drawerRef = useRef<HTMLDivElement>(null);

    // A new page: the drawer reopens next time at that page's level (reset
    // during render, so no frame shows the old level) and closes.
    const [lastPath, setLastPath] = useState(pathname);
    if (pathname !== lastPath) {
        setLastPath(pathname);
        setStack(startStack(series, current));
        setDir("fwd");
    }
    useEffect(() => {
        drawerStore.set(false);
    }, [pathname]);

    const close = useCallback(() => {
        drawerStore.set(false);
        document.getElementById(MENU_BUTTON_ID)?.focus();
    }, []);

    // Read the page's headings each time the drawer opens.
    useEffect(
        () =>
            drawerStore.subscribe(() => {
                if (drawerStore.get()) setToc(readToc());
            }),
        [],
    );

    // While open: lock the page's scroll and focus the drawer; Escape
    // closes it.
    useEffect(() => {
        if (!open) return undefined;
        const root = document.documentElement;
        root.classList.add("bl-locked");
        const id = requestAnimationFrame(() => drawerRef.current?.focus());
        const onKey = (e: globalThis.KeyboardEvent) => {
            if (e.key === "Escape") close();
        };
        window.addEventListener("keydown", onKey);
        return () => {
            cancelAnimationFrame(id);
            root.classList.remove("bl-locked");
            window.removeEventListener("keydown", onKey);
        };
    }, [open, close]);

    // Going wider than the drawer breakpoint closes it.
    useEffect(() => {
        const mq = window.matchMedia("(min-width: 60.0625rem)");
        const onChange = () => mq.matches && drawerStore.set(false);
        mq.addEventListener("change", onChange);
        return () => mq.removeEventListener("change", onChange);
    }, []);

    // Show the current post in the middle of a newly opened level, and keep
    // focus inside the drawer when a level replaces the button that opened it.
    const top = stack[stack.length - 1];
    const moved = useRef(false);
    useEffect(() => {
        if (!open) return;
        if (moved.current) {
            moved.current = false;
            drawerRef.current
                ?.querySelector<HTMLElement>(
                    ".bl-dr-head .bl-dr-icon, .bl-dr-brand .bl-dr-icon",
                )
                ?.focus();
        }
        const list =
            drawerRef.current?.querySelector<HTMLElement>(".bl-dr-list");
        const on = list?.querySelector<HTMLElement>('[aria-current="page"]');
        if (list && on)
            list.scrollTop =
                on.offsetTop - list.clientHeight / 2 + on.offsetHeight / 2;
        else if (list) list.scrollTop = 0;
    }, [open, top]);

    const push = (f: Frame) => {
        moved.current = true;
        setDir("fwd");
        setStack(s => [...s, f]);
    };
    const pop = () => {
        moved.current = true;
        setDir("back");
        setStack(s => (s.length > 1 ? s.slice(0, -1) : s));
    };

    // Keep Tab inside the drawer.
    const trap = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key !== "Tab" || !drawerRef.current) return;
        const items = Array.from(
            drawerRef.current.querySelectorAll<HTMLElement>(
                "a[href], button:not([disabled])",
            ),
        );
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    };

    // No non-null assertions on `series`: the React Compiler may read what
    // they guard while it memoizes, which crashes the drawer on /blog.
    const base = series?.base ?? "";
    const href = (slug: string) => (slug ? `${base}/${slug}` : base);

    const leaf = (title: string, slug: string, key: string) => {
        const on = slug === current;
        return (
            <li key={key} className="bl-dr-row">
                <Link href={href(slug)} aria-current={on ? "page" : undefined}>
                    {title}
                </Link>
                {on && toc.length > 1 && (
                    <button
                        type="button"
                        className="bl-dr-side"
                        aria-label="এই পাতার বিষয়সূচি"
                        onClick={() => push({ kind: "toc" })}
                    >
                        <TocIcon />
                    </button>
                )}
            </li>
        );
    };

    const rows = (nodes: DrawerNode[]) =>
        nodes.map((n, i) => {
            const key = `${n.slug ?? n.title}-${i}`;
            if (!n.children?.length) return leaf(n.title, n.slug ?? "", key);
            const inside =
                n.slug === current || pathTo([n], current).length > 0;
            return (
                <li
                    key={key}
                    className={`bl-dr-row${inside ? " is-inside" : ""}`}
                >
                    <button
                        type="button"
                        onClick={() => push({ kind: "group", node: n })}
                    >
                        <span>{n.title}</span>
                        <Chevron />
                    </button>
                </li>
            );
        });

    let head: ReactNode;
    let body: ReactNode;
    if (top.kind === "root") {
        head = (
            <div className="bl-dr-brand">
                <Link href="/" className="bl-dr-brand-link">
                    <span className="bl-brand-mark">NH</span>
                    <span>
                        <strong>Nazmul Haque</strong>
                        <small>Blog · সহজ বাংলায়</small>
                    </span>
                </Link>
                <button
                    type="button"
                    className="bl-dr-icon"
                    aria-label="মেনু বন্ধ করুন"
                    onClick={close}
                >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path
                            d="M6 6l12 12M18 6 6 18"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                        />
                    </svg>
                </button>
            </div>
        );
        body = (
            <>
                <li className="bl-dr-label">সিরিজ</li>
                {seriesLinks.map(s =>
                    series && s.key === series.key ? (
                        <li key={s.key} className="bl-dr-row is-inside">
                            <button
                                type="button"
                                onClick={() => push({ kind: "series" })}
                            >
                                <span>{s.name}</span>
                                <Chevron />
                            </button>
                        </li>
                    ) : (
                        <li key={s.key} className="bl-dr-row">
                            <Link href={s.href}>{s.name}</Link>
                        </li>
                    ),
                )}
                <li className="bl-dr-label">আরও</li>
                <li className="bl-dr-row">
                    <Link
                        href="/blog"
                        aria-current={pathname === "/blog" ? "page" : undefined}
                    >
                        সব ব্লগ
                    </Link>
                </li>
                <li className="bl-dr-row">
                    <Link href="/">Portfolio</Link>
                </li>
            </>
        );
    } else {
        const title =
            top.kind === "series"
                ? (series?.homeTitle ?? "")
                : top.kind === "group"
                  ? top.node.title
                  : "এই পাতায়";
        head = (
            <div className="bl-dr-head">
                <button
                    type="button"
                    className="bl-dr-icon"
                    aria-label="পেছনে যান"
                    onClick={pop}
                >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path
                            d="M20 12H5m0 0 6-6m-6 6 6 6"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                </button>
                <p className="bl-dr-title">{title}</p>
                <button
                    type="button"
                    className="bl-dr-icon"
                    aria-label="মেনু বন্ধ করুন"
                    onClick={close}
                >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path
                            d="M6 6l12 12M18 6 6 18"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                        />
                    </svg>
                </button>
            </div>
        );
        if (top.kind === "series") {
            body = (
                <>
                    {leaf("শুরুর পাতা", "", "home")}
                    {rows(series?.nodes ?? [])}
                </>
            );
        } else if (top.kind === "group") {
            body = (
                <>
                    {top.node.slug !== undefined &&
                        leaf(top.node.title, top.node.slug, "self")}
                    {rows(top.node.children ?? [])}
                </>
            );
        } else {
            body = toc.map(t => (
                <li key={t.id} className={`bl-dr-row${t.sub ? " is-sub" : ""}`}>
                    <a
                        href={`#${t.id}`}
                        onClick={e => {
                            e.preventDefault();
                            drawerStore.set(false);
                            requestAnimationFrame(() => {
                                document.getElementById(t.id)?.scrollIntoView();
                                history.replaceState(
                                    null,
                                    "",
                                    `#${encodeURIComponent(t.id)}`,
                                );
                            });
                        }}
                    >
                        {t.text}
                    </a>
                </li>
            ));
        }
    }

    return (
        <>
            <div
                className={`bl-dr-overlay${open ? " is-open" : ""}`}
                aria-hidden="true"
                onClick={close}
            />
            <div
                id={DRAWER_ID}
                ref={drawerRef}
                className={`bl-drawer${open ? " is-open" : ""}`}
                role="dialog"
                aria-modal="true"
                aria-label="ব্লগের মেনু"
                inert={!open}
                tabIndex={-1}
                onKeyDown={trap}
                lang="bn"
            >
                <nav
                    key={`${stack.length}-${top.kind}-${top.kind === "group" ? top.node.title : ""}`}
                    className={`bl-dr-panel is-${dir}`}
                    aria-label="পোস্টের তালিকা"
                >
                    {head}
                    <ul className="bl-dr-list">{body}</ul>
                </nav>
            </div>
        </>
    );
}
