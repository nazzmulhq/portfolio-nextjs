import Link from "next/link";
import type { ReactNode } from "react";
import { LINKS } from "./product";
import Inline from "./Inline";
import { LEGAL_PAGES } from "./legalPages";
import { DOCS_VERSION, docHref } from "./nav";
import type { DocPage as DocPageData } from "./types";

interface Props {
    children: ReactNode;
    toc?: { id: string; text: string; level: 2 | 3 }[];
    prev?: DocPageData;
    next?: DocPageData;
}

/**
 * One guide page inside the DocsShell grid: the article with Previous / Next
 * links and the footer, plus the "On this page" column.
 */
export default function DocsPage({ children, toc = [], prev, next }: Props) {
    return (
        <>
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
                    <span className="qd-version">QuickDB {DOCS_VERSION}</span>
                    <span>
                        Screenshots are from QuickDB {DOCS_VERSION} in VS Code
                        with a sample SQLite shop database.
                    </span>
                    <span>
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
                    <nav className="qd-footer-legal" aria-label="Legal">
                        {LEGAL_PAGES.map(p => (
                            <Link key={p.slug} href={docHref(p.slug)}>
                                {p.title}
                            </Link>
                        ))}
                    </nav>
                    <span>
                        Sidebar icons:{" "}
                        <a
                            href="https://github.com/microsoft/vscode-codicons"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Codicons
                        </a>{" "}
                        by Microsoft, CC BY 4.0.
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
                                className={h.level === 3 ? "is-sub" : undefined}
                            >
                                <a href={`#${h.id}`}>
                                    <Inline text={h.text} />
                                </a>
                            </li>
                        ))}
                    </ul>
                </nav>
            )}
        </>
    );
}
