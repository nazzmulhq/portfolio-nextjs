"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/** The public plans page (portalPaths.ts `PUBLIC_PLANS`). */
const PLANS_PAGE = "/quickdb/billing";
const POLICY_URL = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/quickdb/access/policy`;

let visible: Promise<boolean> | null = null;

/**
 * Whether the admin's plan mode shows plans ("Login only" hides them), from
 * the public access policy the extension reads too. The guide is prerendered,
 * so it asks in the browser: one request per page load, shared by every
 * PlansLink. No answer means no link.
 */
function plansVisible(): Promise<boolean> {
    visible ??= fetch(POLICY_URL, { cache: "no-store", credentials: "omit" })
        .then(res => (res.ok ? res.json() : null))
        .then((body: { platform?: { plans_visible?: unknown } } | null) => body?.platform?.plans_visible === true)
        .catch(() => false);
    return visible;
}

/**
 * The guide's link to the public plans page: "Plans" in the header, or a line
 * in the install panel on the guide's home page. Shown only while plans are on sale.
 */
export default function PlansLink({ variant }: { variant: "nav" | "install" }) {
    const [show, setShow] = useState(false);
    useEffect(() => {
        let live = true;
        void plansVisible().then(v => {
            if (live) setShow(v);
        });
        return () => {
            live = false;
        };
    }, []);

    if (!show) return null;
    // prefetch off: the plans page is dynamic, and every guide page would render it.
    if (variant === "nav") {
        return (
            <Link href={PLANS_PAGE} prefetch={false}>
                Plans
            </Link>
        );
    }
    return (
        <p className="qd-install-plans">
            <span>
                After installing, sign in with a QuickDB account. Your plan decides which tools open, and you can
                compare them before you sign up.
            </span>
            <Link href={PLANS_PAGE} prefetch={false} className="qd-install-plans-link">
                See QuickDB plans
            </Link>
        </p>
    );
}
