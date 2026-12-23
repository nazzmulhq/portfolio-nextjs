"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

interface NetworkInfo {
    saveData?: boolean;
    effectiveType?: string;
}

/**
 * RoutePrerender
 * Lightly prefetches /quickdb RSC data on browser idle (without spawning a
 * hidden full-document prerender that would allocate a duplicate WebGL context).
 */
export default function RoutePrerender() {
    const router = useRouter();

    useEffect(() => {
        if (typeof window === "undefined") return undefined;

        const conn = (navigator as Navigator & { connection?: NetworkInfo })
            .connection;
        if (
            conn?.saveData ||
            conn?.effectiveType === "2g" ||
            conn?.effectiveType === "slow-2g"
        ) {
            return undefined;
        }

        const isMobile = window.innerWidth < 768;
        const prefetchTargets = () => {
            router.prefetch("/quickdb");
        };

        let idleId: number | undefined;
        let timeoutId: ReturnType<typeof setTimeout> | undefined;

        if ("requestIdleCallback" in window) {
            idleId = window.requestIdleCallback(prefetchTargets, {
                timeout: isMobile ? 4500 : 2500,
            });
        } else {
            timeoutId = setTimeout(prefetchTargets, isMobile ? 2500 : 1200);
        }

        return () => {
            if (idleId !== undefined && "cancelIdleCallback" in window) {
                window.cancelIdleCallback(idleId);
            }
            if (timeoutId !== undefined) clearTimeout(timeoutId);
        };
    }, [router]);

    return null;
}
