"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

const SHELL_ID = "qdb-shell";
const SIDEBAR_ID = "qdb-sidebar";

function setOpen(open: boolean) {
    document.getElementById(SHELL_ID)?.setAttribute("data-nav-open", String(open));
}

/** Opens/closes the off-canvas sidebar on small screens. */
export default function NavToggle({ mode, children }: { mode: "open" | "close"; children: ReactNode }) {
    const pathname = usePathname();
    const [expanded, setExpanded] = useState(false);

    // The MutationObserver below mirrors the attribute back into `expanded`.
    useEffect(() => {
        setOpen(false);
    }, [pathname]);

    useEffect(() => {
        if (mode !== "open") return undefined;
        const shell = document.getElementById(SHELL_ID);
        const sync = () => setExpanded(shell?.getAttribute("data-nav-open") === "true");
        const observer = new MutationObserver(sync);
        if (shell) observer.observe(shell, { attributes: true, attributeFilter: ["data-nav-open"] });

        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") setOpen(false);
        };
        const onPointer = (event: PointerEvent) => {
            if (shell?.getAttribute("data-nav-open") !== "true") return;
            const target = event.target as Node | null;
            const sidebar = document.getElementById(SIDEBAR_ID);
            const toggle = (event.target as Element | null)?.closest?.("[data-nav-toggle]");
            if (target && sidebar && !sidebar.contains(target) && !toggle) setOpen(false);
        };
        document.addEventListener("keydown", onKey);
        document.addEventListener("pointerdown", onPointer);
        return () => {
            observer.disconnect();
            document.removeEventListener("keydown", onKey);
            document.removeEventListener("pointerdown", onPointer);
        };
    }, [mode]);

    return (
        <button
            type="button"
            data-nav-toggle
            className={`qdb-btn qdb-btn-ghost qdb-btn-sm ${mode === "open" ? "qdb-nav-toggle" : "qdb-sidebar-close"}`}
            aria-controls={SIDEBAR_ID}
            aria-expanded={mode === "open" ? expanded : undefined}
            onClick={() => setOpen(mode === "open")}
        >
            {children}
        </button>
    );
}
