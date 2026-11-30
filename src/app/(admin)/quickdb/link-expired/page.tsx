import Link from "next/link";
import AuthCard from "@src/components/quickdb-portal/AuthCard";

export const dynamic = "force-dynamic";

export default function LinkExpiredPage() {
    return (
        <AuthCard
            title="Login Link Expired or Already Used"
            subtitle="For your security, VS Code launch links expire in 30 seconds and email magic links can only be used once."
            errorMessage="Please generate a new login link from VS Code or request a fresh email link."
        >
            <Link href="/quickdb/login" className="qdb-btn qdb-btn-primary qdb-btn-full">
                Return to Sign In
            </Link>
        </AuthCard>
    );
}
