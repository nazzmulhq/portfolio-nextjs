import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import ThemeToggle from "@src/components/ThemeToggle";
import { LINKS } from "./product";
import DocsSearch from "./DocsSearch";
import DocsSidebar, { type SidePage, type SideSection } from "./DocsSidebar";
import PlansLink from "./PlansLink";
import {
    DOCS_BASE,
    NAV,
    type NavLeaf,
    SEARCH_INDEX,
    docHref,
    findPage,
    isGroup,
} from "./nav";

const sidePage = (l: NavLeaf): SidePage => ({
    slug: l.slug,
    title: findPage(l.slug)?.title ?? l.slug,
    ...(l.icon ? { icon: l.icon } : {}),
    ...(l.color ? { color: l.color } : {}),
});

/** Titles, slugs and icons only: the sidebar is a client component. */
const SIDEBAR: SideSection[] = NAV.map(s => ({
    title: s.title,
    items: s.items.map(i =>
        isGroup(i)
            ? {
                  title: i.title,
                  icon: i.icon,
                  color: i.color,
                  pages: i.items.map(sidePage),
              }
            : sidePage(i),
    ),
}));

/**
 * The guide's frame, rendered once by the (docs) layout: header with search
 * and the section sidebar. Both stay mounted while you move between pages;
 * each page renders its own content column with DocsPage.
 */
export default function DocsShell({ children }: { children: ReactNode }) {
    return (
        <div className="qd">
            <header className="qd-top">
                <div className="qd-top-inner">
                    <Link
                        href={DOCS_BASE}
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
                        <PlansLink variant="nav" />
                        <Link href={docHref("get-started/install")}>
                            Install
                        </Link>
                        <a
                            href={LINKS.marketplace}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Marketplace
                        </a>
                        <Link href="/">Portfolio</Link>
                    </nav>
                    <ThemeToggle />
                </div>
            </header>

            <div className="qd-layout">
                <DocsSidebar base={DOCS_BASE} sections={SIDEBAR} />
                {children}
            </div>
        </div>
    );
}
