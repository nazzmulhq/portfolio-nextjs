import type { ReactNode } from "react";
import "./docs.css";

/** Styles for the QuickDB user guide. Each page renders its own DocsShell. */
export default function QuickDbDocsLayout({
    children,
}: {
    children: ReactNode;
}) {
    return children;
}
