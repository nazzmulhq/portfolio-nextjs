"use client";

import { useEffect, useRef } from "react";

declare global {
    interface Window {
        adsbygoogle?: Record<string, unknown>[];
    }
}

export default function BlogAd() {
    const slot = useRef<HTMLModElement>(null);
    const requested = useRef(false);

    useEffect(() => {
        if (requested.current || slot.current?.hasAttribute("data-adsbygoogle-status")) {
            return;
        }
        requested.current = true;
        try {
            (window.adsbygoogle ??= []).push({});
        } catch (error) {
            console.warn("AdSense could not initialize the blog ad", error);
        }
    }, []);

    return (
        <ins
            ref={slot}
            className="adsbygoogle"
            style={{ display: "block" }}
            data-ad-client="ca-pub-2465812271979520"
            data-ad-slot="7030645761"
            data-ad-format="auto"
            data-full-width-responsive="true"
        />
    );
}
