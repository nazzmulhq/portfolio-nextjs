"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Top-bar page link. Lives in a persistent layout that does not re-render on
 * navigation, so the active state has to come from the client router.
 */
export default function NavLink({
    href,
    exact = false,
    children,
}: {
    href: string;
    exact?: boolean;
    children: ReactNode;
}) {
    const pathname = usePathname();
    const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
    return (
        <Link href={href} className="qdb-nav-link" aria-current={active ? "page" : undefined}>
            {children}
        </Link>
    );
}
