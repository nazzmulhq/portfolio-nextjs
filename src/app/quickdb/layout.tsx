import type { Metadata } from "next";
import "./portal.css";

export const metadata: Metadata = {
    title: {
        default: "QuickDB Platform Portal",
        template: "%s | QuickDB Portal",
    },
    description: "Authentication, onboarding, subscriptions, and admin governance for QuickDB.",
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
    return <div className="qdb-root">{children}</div>;
}
