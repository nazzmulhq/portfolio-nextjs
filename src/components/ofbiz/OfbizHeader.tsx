"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import ThemeToggle from "@src/components/ThemeToggle";
import type { OfbizCompactSearchEntry } from "@src/lib/ofbiz/types";
import {
    OFBIZ_DRAWER_ID,
    OFBIZ_MENU_BUTTON_ID,
    ofbizDrawerStore,
} from "./drawerStore";
import OfbizSearch from "./OfbizSearch";

const TOP_QUICK_DOMAINS = [
    { key: "party", label: "Party" },
    { key: "product", label: "Product" },
    { key: "order", label: "Order" },
    { key: "accounting", label: "Accounting" },
    { key: "facility", label: "Facility" },
    { key: "common", label: "Common" },
];

export default function OfbizHeader({
    searchEntries,
}: {
    searchEntries: OfbizCompactSearchEntry[];
}) {
    const pathname = usePathname();
    const drawerOpen = useSyncExternalStore(
        ofbizDrawerStore.subscribe,
        ofbizDrawerStore.get,
        ofbizDrawerStore.getServer,
    );

    return (
        <header className="ofb-top">
            <div className="ofb-top-inner">
                <button
                    id={OFBIZ_MENU_BUTTON_ID}
                    type="button"
                    aria-label="Open OFBiz domain navigation"
                    aria-controls={OFBIZ_DRAWER_ID}
                    aria-expanded={drawerOpen}
                    className="ofb-menu-btn"
                    onClick={() => ofbizDrawerStore.set(!drawerOpen)}
                >
                    <svg
                        className="h-4 w-4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M4 7h16M4 12h16M4 17h16"
                        />
                    </svg>
                </button>

                <Link href="/" className="ofb-brand" aria-label="Portfolio Home">
                    <span className="ofb-brand-mark">NH</span>
                    <span className="ofb-brand-name">Nazmul Haque</span>
                </Link>

                <Link
                    href="/ofbiz"
                    className={`ofb-pill-link${pathname === "/ofbiz" ? " is-active" : ""}`}
                >
                    <span>OFBiz 24.09</span>
                    <span className="hidden sm:inline text-muted">· 860 Tables</span>
                </Link>

                <nav className="ofb-top-nav" aria-label="Quick OFBiz Domains">
                    {TOP_QUICK_DOMAINS.map(item => {
                        const active =
                            pathname === `/ofbiz/${item.key}` ||
                            pathname.startsWith(`/ofbiz/${item.key}/`);
                        return (
                            <Link
                                key={item.key}
                                href={`/ofbiz/${item.key}`}
                                className={active ? "is-current" : undefined}
                            >
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                <span className="ofb-top-spacer" />

                <OfbizSearch entries={searchEntries} />
                <ThemeToggle />
            </div>
        </header>
    );
}
