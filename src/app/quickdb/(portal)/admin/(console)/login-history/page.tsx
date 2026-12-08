import type { Metadata } from "next";
import Link from "next/link";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { formatDateTime } from "@src/components/quickdb-portal/format";
import { EmptyRow, FilterChips, PageHeader, Panel, StatusBadge } from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listGlobalLoginHistory } from "@src/lib/qdb/services/adminService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Sign-in history" };

const PROVIDER_LABELS: Record<string, string> = {
    email_magic_link: "Email link",
    google: "Google",
    github: "GitHub",
    google_dev: "Google (dev)",
    github_dev: "GitHub (dev)",
    vscode_pkce: "VS Code",
};

export default async function AdminLoginHistoryPage({ searchParams }: PageProps<"/quickdb/admin/login-history">) {
    const params = await searchParams;
    const status = firstParam(params.status) || "";
    await requireAdminPortalSession("admin.users.read");
    const rows = await listGlobalLoginHistory(200, status);

    return (
        <>
            <PageHeader
                title="Sign-in history"
                eyebrow="Admin console"
                description="Web and VS Code sign-ins across all methods. Latest 200 shown."
            />
            <Panel flush>
                <div className="qdb-toolbar">
                    <FilterChips
                        items={[
                            { href: "/quickdb/admin/login-history", label: "All", active: !status },
                            { href: "/quickdb/admin/login-history?status=success", label: "Succeeded", active: status === "success" },
                            { href: "/quickdb/admin/login-history?status=failed", label: "Failed", active: status === "failed" },
                        ]}
                    />
                </div>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>When</th>
                                <th>Account</th>
                                <th>Method</th>
                                <th>Result</th>
                                <th>IP</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map(r => (
                                <tr key={r.id}>
                                    <td className="qdb-muted">{formatDateTime(r.created_at)}</td>
                                    <td>
                                        {r.user_id ? (
                                            <Link href={`/quickdb/admin/users/${r.user_id}`} className="qdb-link">
                                                {r.email || r.user_id.slice(0, 8)}
                                            </Link>
                                        ) : (
                                            r.email || "—"
                                        )}
                                    </td>
                                    <td>
                                        {PROVIDER_LABELS[r.provider] ?? r.provider}
                                        <div className="qdb-cell-sub">{r.surface === "vscode" ? "from VS Code" : "web"}</div>
                                    </td>
                                    <td>
                                        <StatusBadge status={r.status === "success" ? "success" : "failed"} label={r.status} />
                                    </td>
                                    <td className="qdb-data">{r.ip_address || "—"}</td>
                                </tr>
                            ))}
                            {rows.length === 0 && <EmptyRow colSpan={5} title="No sign-ins recorded" />}
                        </tbody>
                    </table>
                </div>
            </Panel>
        </>
    );
}
