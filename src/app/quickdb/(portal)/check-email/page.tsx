import type { Metadata } from "next";
import Link from "next/link";
import AuthCard from "@src/components/quickdb-portal/AuthCard";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { Icon } from "@src/components/quickdb-portal/icons";
import { getQdbConfig } from "@src/lib/qdb/config";
import { getPortalExtAuthTxId } from "@src/lib/qdb/portalAuth";
import { kvGet } from "@src/lib/qdb/redis";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Check your inbox" };

export default async function CheckEmailPage({ searchParams }: PageProps<"/quickdb/check-email">) {
    const params = await searchParams;
    const preview = firstParam(params.preview);
    const isAdmin = firstParam(params.intent) === "admin";
    const cfg = getQdbConfig();
    const extAuthTxId = await getPortalExtAuthTxId();

    let devPreview: { email: string; url: string } | null = null;
    if (!cfg.isProd && preview && preview.startsWith("dev_magic_preview:")) {
        const raw = await kvGet(preview);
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
            variant={isAdmin ? "admin" : "member"}
            title="Check your inbox"
            subtitle={
                isAdmin
                    ? "If that address belongs to an administrator, a sign-in link is on its way. It works once and expires in 15 minutes."
                    : "If that address can sign in, a link is on its way. It works once and expires in 15 minutes."
            }
            vscodeActive={Boolean(extAuthTxId)}
        >
            <p className="qdb-muted qdb-small">
                Open the email on this device and select the button inside. Nothing arrived after a minute?
                Check spam, or request a new link.
            </p>

            {devPreview && (
                <div className="qdb-alert qdb-alert-info">
                    <Icon name="mail" />
                    <div className="qdb-form">
                        <span>
                            Development email preview for <strong>{devPreview.email}</strong>. The console email
                            provider doesn't send real mail.
                        </span>
                        <a href={devPreview.url} className="qdb-btn qdb-btn-primary qdb-btn-sm">
                            Open the sign-in link
                        </a>
                    </div>
                </div>
            )}

            <Link
                href={isAdmin ? "/quickdb/admin/login" : "/quickdb/login"}
                className="qdb-btn qdb-btn-secondary qdb-btn-block"
            >
                Use a different email
            </Link>
        </AuthCard>
    );
}
