import type { ReactNode } from "react";
import DocsShell from "@src/components/quickdb-docs/DocsShell";
import "./docs.css";

/**
 * The guide's header and sidebar live here, so they stay mounted (sidebar
 * scroll position included) while you move between pages.
 */
export default function QuickDbDocsLayout({
    children,
}: {
    children: ReactNode;
}) {
    return <DocsShell>{children}</DocsShell>;
}
