"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../icons";

/** The parts of Paddle.js v2 this page calls. */
interface PaddleEvent {
    name?: string;
}
interface PaddleCheckoutSettings {
    displayMode: "overlay";
    theme: "light" | "dark";
    locale: string;
    successUrl?: string;
}
interface PaddleJs {
    Environment: { set(env: "sandbox"): void };
    Initialize(options: {
        token: string;
        eventCallback?: (event: PaddleEvent) => void;
        checkout?: { settings: PaddleCheckoutSettings };
    }): void;
    Checkout: { open(options: { transactionId: string; settings?: PaddleCheckoutSettings }): void };
}

declare global {
    interface Window {
        Paddle?: PaddleJs;
    }
}

type State = "loading" | "open" | "closed" | "done" | "error";

/** Paddle.Initialize may run once per page, even if React mounts this twice. */
let initialized = false;

/**
 * Loads Paddle.js and opens its payment overlay for `transactionId`. Paddle.js
 * opens the transaction named by `?_ptxn=` in the address on Initialize; after
 * a payment it goes to `successPath` (our plan check) when we started the sale.
 */
export default function PaddleCheckout({
    token,
    environment,
    transactionId,
    successPath,
    backHref,
}: {
    token: string;
    environment: "sandbox" | "production";
    transactionId: string;
    successPath: string | null;
    backHref: string;
}) {
    const [state, setState] = useState<State>("loading");
    const settings = useRef<PaddleCheckoutSettings | null>(null);

    const start = () => {
        const paddle = window.Paddle;
        if (!paddle) {
            setState("error");
            return;
        }
        if (initialized) return;
        initialized = true;
        settings.current = {
            displayMode: "overlay",
            theme: document.documentElement.dataset.theme === "dark" ? "dark" : "light",
            locale: "en",
            ...(successPath ? { successUrl: new URL(successPath, window.location.origin).toString() } : {}),
        };
        if (environment === "sandbox") paddle.Environment.set("sandbox");
        paddle.Initialize({
            token,
            checkout: { settings: settings.current },
            eventCallback: event => {
                switch (event.name) {
                    case "checkout.loaded":
                        setState("open");
                        break;
                    case "checkout.completed":
                        setState("done");
                        break;
                    case "checkout.closed":
                        setState(s => (s === "done" ? s : "closed"));
                        break;
                    case "checkout.error":
                        setState("error");
                        break;
                }
            },
        });
    };

    // If Paddle's overlay hasn't appeared after a while, offer to open it by hand.
    useEffect(() => {
        if (state !== "loading") return;
        const t = setTimeout(() => setState(s => (s === "loading" ? "closed" : s)), 12_000);
        return () => clearTimeout(t);
    }, [state]);

    const reopen = () => {
        if (!window.Paddle || !settings.current) return;
        setState("loading");
        window.Paddle.Checkout.open({ transactionId, settings: settings.current });
    };

    return (
        <>
            <Script
                src="https://cdn.paddle.com/paddle/v2/paddle.js"
                strategy="afterInteractive"
                onReady={start}
                onError={() => setState("error")}
            />
            <div className="qdb-paddle" aria-live="polite">
                {state === "loading" && (
                    <p className="qdb-muted">
                        <Icon name="lock" /> Opening Paddle&apos;s secure checkout…
                    </p>
                )}
                {state === "open" && (
                    <p className="qdb-muted">
                        <Icon name="lock" /> Finish paying in the Paddle window.
                    </p>
                )}
                {state === "done" && (
                    <div className="qdb-alert qdb-alert-ok">
                        <Icon name="checkCircle" />
                        <span>
                            {successPath
                                ? "Payment received. Switching your plan…"
                                : "Done. You can close this page."}
                        </span>
                    </div>
                )}
                {state === "closed" && (
                    <>
                        <p className="qdb-muted">The checkout is closed. Nothing was charged.</p>
                        <button type="button" className="qdb-btn qdb-btn-primary qdb-btn-block" onClick={reopen}>
                            Open the checkout
                        </button>
                    </>
                )}
                {state === "error" && (
                    <div className="qdb-alert qdb-alert-warn">
                        <Icon name="alert" />
                        <span>
                            Paddle&apos;s checkout couldn&apos;t load. Check your connection or turn off an ad
                            blocker for this page, then reload it. Nothing was charged.
                        </span>
                    </div>
                )}
                {state !== "done" && (
                    <Link href={backHref} className="qdb-btn qdb-btn-secondary qdb-btn-block" prefetch={false}>
                        Back
                    </Link>
                )}
            </div>
        </>
    );
}
