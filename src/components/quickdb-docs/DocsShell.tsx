import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import ThemeToggle from "@src/components/ThemeToggle";
import { LINKS } from "@src/components/quickdb-doc/content";
import DocsSearch from "./DocsSearch";
import Inline from "./Inline";
import {
    DOCS_BASE,
    DOCS_VERSION,
    SEARCH_INDEX,
    SECTIONS,
    docHref,
} from "./nav";
import type { DocPage } from "./types";

interface Props {
    /** Current page slug, or "" for the docs home. */
    current: string;
    children: ReactNode;
    toc?: { id: string; text: string; level: 2 | 3 }[];
    prev?: DocPage;
    next?: DocPage;
}

function SideNav({ current }: { current: string }) {
    return (
        <nav className="qd-nav" aria-label="User guide">
            <Link
                href={DOCS_BASE}
                className={`qd-nav-home${current === "" ? " is-current" : ""}`}
                aria-current={current === "" ? "page" : undefined}
            >
                Overview
            </Link>
            {SECTIONS.map(s => (
                <div key={s.title} className="qd-nav-group">
                    <p className="qd-nav-title">{s.title}</p>
                    <ul>
                        {s.pages.map(p => {
                            const on = p.slug === current;
                            return (
                                <li key={p.slug}>
                                    <Link
                                        href={docHref(p.slug)}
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
 * Docs layout: header with search, section sidebar, content column, "On this
 * page" list and Previous / Next links. Server-rendered; the sidebar is a
 * <details> disclosure on narrow screens, so it needs no JavaScript.
 */
export default function DocsShell({
    current,
    children,
    toc = [],
    prev,
    next,
}: Props) {
    return (
        <div className="qd">
            <header className="qd-top">
                <div className="qd-top-inner">
                    <Link
                        href="/quickdb"
                        className="qd-brand"
                        aria-label="QuickDB home"
                    >
                        <Image
                            src="/images/quickdb-portal/quickdb-mark.webp"
                            alt=""
                            width={26}
                            height={26}
                            priority
                        />
                        <span>QuickDB</span>
                        <span className="qd-brand-docs">Docs</span>
                    </Link>
                    <DocsSearch index={SEARCH_INDEX} />
                    <nav className="qd-top-links" aria-label="Site">
                        <Link href="/quickdb">Product</Link>
                        <a
                            href={LINKS.marketplace}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Install
                        </a>
                        <Link href="/">Portfolio</Link>
                    </nav>
                    <ThemeToggle />
                </div>
            </header>

            <div className="qd-layout">
                <aside className="qd-side">
                    <details className="qd-side-mobile">
                        <summary>Browse the guide</summary>
                        <SideNav current={current} />
                    </details>
                    <div className="qd-side-desktop">
                        <SideNav current={current} />
                    </div>
                </aside>

                <main className="qd-main" id="content">
                    <article className="qd-article">{children}</article>

                    {(prev || next) && (
                        <nav
                            className="qd-pager"
                            aria-label="Previous and next page"
                        >
                            {prev ? (
                                <Link
                                    href={docHref(prev.slug)}
                                    className="qd-pager-prev"
                                >
                                    <span>Previous</span>
                                    <strong>{prev.title}</strong>
                                </Link>
                            ) : (
                                <span />
                            )}
                            {next && (
                                <Link
                                    href={docHref(next.slug)}
                                    className="qd-pager-next"
                                >
                                    <span>Next</span>
                                    <strong>{next.title}</strong>
                                </Link>
                            )}
                        </nav>
                    )}

                    <footer className="qd-footer">
                        <span className="qd-version">
                            QuickDB {DOCS_VERSION}
                        </span>
                        <span>
                            Screenshots are from QuickDB {DOCS_VERSION} in VS
                            Code with a sample SQLite shop database.
                        </span>
                        <span>
                            <Link href="/quickdb">Product overview</Link> ·{" "}
                            <a
                                href={LINKS.marketplace}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                VS Code Marketplace
                            </a>{" "}
                            ·{" "}
                            <a
                                href={LINKS.openVsx}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                Open VSX
                            </a>{" "}
                            · Built by <Link href="/">Nazmul Haque</Link>
                        </span>
                    </footer>
                </main>

                {toc.length > 0 && (
                    <nav className="qd-toc" aria-label="On this page">
                        <p className="qd-toc-title">On this page</p>
                        <ul>
                            {toc.map(h => (
                                <li
                                    key={h.id}
                                    className={
                                        h.level === 3 ? "is-sub" : undefined
                                    }
                                >
                                    <a href={`#${h.id}`}>
                                        <Inline text={h.text} />
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </nav>
                )}
            </div>
        </div>
    );
}
