import Link from "next/link";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import { getQdbConfig } from "@src/lib/qdb/config";
import { getPortalExtAuthTxId } from "@src/lib/qdb/portalAuth";
import { kvGet } from "@src/lib/qdb/redis";

export const dynamic = "force-dynamic";

export default async function CheckEmailPage({
    searchParams,
}: {
    searchParams: Promise<{ preview?: string }>;
}) {
    const params = await searchParams;
    const cfg = getQdbConfig();
    const extAuthTxId = await getPortalExtAuthTxId();

    let devPreview: { email: string; url: string } | null = null;
    if (!cfg.isProd && params.preview && params.preview.startsWith("dev_magic_preview:")) {
        const raw = await kvGet(params.preview);
        if (raw) {
            try {
                devPreview = JSON.parse(raw) as { email: string; url: string };
            } catch {
                devPreview = null;
            }
        }
    }

    return (
        <AuthCard
            title="Check your inbox for your login link"
            subtitle="If an account can be created or matched for that address, we have sent a single-use sign-in link that expires in 15 minutes."
            vscodeActive={Boolean(extAuthTxId)}
            okMessage="We sent a login link to your email."
        >
            <div className="qdb-form-stack">
                <p className="qdb-muted">
                    Click the button inside the email to continue. New accounts will complete the
                    3-step onboarding before entering the workspace.
                </p>

                {devPreview && (
                    <div className="qdb-alert qdb-alert-info">
                        <div className="font-semibold mb-1">
                            Dev Console Email Preview ({devPreview.email})
                        </div>
                        <p className="text-xs mb-2">
                            Email provider is set to <code>console</code> in development. Click below to open the generated Magic Login URL:
                        </p>
                        <a href={devPreview.url} className="qdb-btn qdb-btn-primary qdb-btn-full">
                            Open Magic Login Link
                        </a>
                    </div>
                )}

                <Link href="/quickdb/login" className="qdb-btn qdb-btn-secondary qdb-btn-full">
                    Back to Sign In
                </Link>
            </div>
        </AuthCard>
    );
}
