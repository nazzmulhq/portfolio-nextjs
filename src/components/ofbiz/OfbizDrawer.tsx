"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import type { OfbizDomainMeta } from "@src/lib/ofbiz/types";
import { OFBIZ_DRAWER_ID, ofbizDrawerStore } from "./drawerStore";

export default function OfbizDrawer({
    domains,
}: {
    domains: OfbizDomainMeta[];
}) {
    const open = useSyncExternalStore(
        ofbizDrawerStore.subscribe,
        ofbizDrawerStore.get,
        ofbizDrawerStore.getServer,
    );
    const pathname = usePathname();

    const close = () => ofbizDrawerStore.set(false);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") ofbizDrawerStore.set(false);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    if (!open) return null;

    return (
        <>
            <div
                className="ofb-drawer-scrim"
                onClick={close}
                aria-hidden="true"
            />
            <aside
                id={OFBIZ_DRAWER_ID}
                className="ofb-drawer"
                aria-label="OFBiz Navigation"
            >
                <div className="ofb-drawer-head">
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-fg">
                        OFBiz · ১৭টি ডোমেন (৮৬০ টেবিল)
                    </span>
                    <button
                        type="button"
                        onClick={close}
                        aria-label="Close navigation menu"
                        className="rounded-md border border-line px-2 py-1 text-xs text-muted hover:text-fg"
                    >
                        ✕
                    </button>
                </div>

                <div className="ofb-drawer-body space-y-4">
                    <div className="space-y-1">
                        <Link
                            href="/ofbiz"
                            onClick={close}
                            className={`ofb-side-link${pathname === "/ofbiz" ? " is-current" : ""}`}
                        >
                            <span>মাস্টার ওভারভিউ ও লাইভ DB</span>
                            <span className="ofb-side-count">860</span>
                        </Link>
                        <Link
                            href="/"
                            onClick={close}
                            className="ofb-side-link"
                        >
                            <span>← Portfolio Home</span>
                        </Link>
                        <Link
                            href="/blog"
                            onClick={close}
                            className="ofb-side-link"
                        >
                            <span>Bangla Tech Blog</span>
                        </Link>
                    </div>

                    <div>
                        <p className="mb-1.5 px-1.5 font-mono text-[11px] uppercase tracking-wider text-faint">
                            All 17 Domains
                        </p>
                        <nav className="space-y-0.5">
                            {domains.map(d => {
                                const active =
                                    pathname === `/ofbiz/${d.key}` ||
                                    pathname.startsWith(`/ofbiz/${d.key}/`);
                                return (
                                    <Link
                                        key={d.key}
                                        href={`/ofbiz/${d.key}`}
                                        onClick={close}
                                        className={`ofb-side-link${active ? " is-current" : ""}`}
                                    >
                                        <span className="truncate">
                                            {d.index}.{" "}
                                            {d.titleBn.split("(")[0].trim()}
                                        </span>
                                        <span className="ofb-side-count">
                                            {d.tableCount}
                                        </span>
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>
                </div>
            </aside>
        </>
    );
}
