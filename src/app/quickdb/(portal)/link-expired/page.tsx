import type { Metadata } from "next";
import Link from "next/link";
import AuthCard from "@src/components/quickdb-portal/AuthCard";

// Nonce-based CSP needs a per-request render.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Link expired" };

export default function LinkExpiredPage() {
    return (
        <AuthCard
            title="That link has expired"
            subtitle="Sign-in links work once. Email links expire after 15 minutes and VS Code links after 30 seconds."
        >
            <Link href="/quickdb/login" className="qdb-btn qdb-btn-primary qdb-btn-block">
                Request a new link
            </Link>
        </AuthCard>
    );
}
