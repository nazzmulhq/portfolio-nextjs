"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { DRAWER_ID, MENU_BUTTON_ID, drawerStore } from "./drawerStore";

/** The ☰ button that opens the navigation drawer (narrow screens only). */
export function BlogMenuButton() {
    const open = useSyncExternalStore(
        drawerStore.subscribe,
        drawerStore.get,
        drawerStore.getServer,
    );
    return (
        <button
            type="button"
            id={MENU_BUTTON_ID}
            className="bl-menu"
            aria-label="মেনু খুলুন"
            aria-controls={DRAWER_ID}
            aria-expanded={open}
            onClick={() => drawerStore.set(true)}
        >
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                    d="M3 6h18M3 12h18M3 18h18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                />
            </svg>
        </button>
    );
}

/**
 * The title next to ☰ on narrow screens: the series name, swapped for the
 * post's own title once its heading has scrolled under the header.
 */
export function BlogBarTitle({ name }: { name: string }) {
    const pathname = usePathname();
    const [post, setPost] = useState<string | null>(null);

    useEffect(() => {
        const h1 = document.querySelector<HTMLElement>("#blog-content .bl-h1");
        if (!h1) return undefined;
        const text = h1.textContent?.trim() ?? "";
        const top =
            document.querySelector(".bl-top")?.getBoundingClientRect().height ??
            60;
        const io = new IntersectionObserver(
            ([e]) =>
                setPost(
                    !e.isIntersecting && e.boundingClientRect.top < top
                        ? text
                        : null,
                ),
            { rootMargin: `-${Math.round(top)}px 0px 0px 0px` },
        );
        io.observe(h1);
        return () => {
            io.disconnect();
            setPost(null);
        };
    }, [pathname]);

    return (
        <p
            className={`bl-bar-title${post ? " show-post" : ""}`}
            aria-hidden="true"
        >
            <span className="is-series">{name}</span>
            <span className="is-post">{post ?? ""}</span>
        </p>
    );
}
