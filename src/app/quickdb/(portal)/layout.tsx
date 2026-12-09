import type { Metadata } from "next";
import "./portal.css";

export const metadata: Metadata = {
    title: {
        default: "QuickDB Platform Portal",
        template: "%s | QuickDB Portal",
    },
    description: "Sign in to QuickDB, manage your plan, billing and profile, and administer plans and members.",
    icons: {
        icon: "/images/quickdb-portal/favicon.png",
    },
    robots: {
        index: false,
        follow: false,
    },
};

export default function QuickDbPortalLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <div className="qdb-root">
            {/* Headings use Manrope and codes Geist Mono; Geist itself comes from the root layout.
                This is an App Router layout that wraps every portal page, which the rule can't tell. */}
            {/* eslint-disable-next-line @next/next/no-page-custom-font */}
            <link
                rel="stylesheet"
                href="https://fonts.googleapis.com/css2?family=Manrope:wght@600;700&family=Geist+Mono:wght@500&display=swap"
                precedence="default"
            />
            {children}
        </div>
    );
}
