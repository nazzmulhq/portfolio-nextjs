import type { Metadata } from "next";
import Link from "next/link";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { formatDateTime } from "@src/components/quickdb-portal/format";
import { Card, EmptyRow, FilterChips, PageHeader, StatusBadge, withQuery } from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { ADMIN_LOGINS, adminUserPath } from "@src/lib/qdb/portalPaths";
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

const STATUS_CHIPS = [
    { id: "", label: "All" },
    { id: "success", label: "Succeeded" },
    { id: "failed", label: "Failed" },
];

export default async function AdminLoginHistoryPage({ searchParams }: PageProps<"/quickdb/admin/login-history">) {
    const params = await searchParams;
    const status = firstParam(params.status) || "";
    await requireAdminPortalSession("admin.security.read");
    const rows = await listGlobalLoginHistory(200, status);

    return (
        <>
            <PageHeader
                title="Sign-in history"
                description="Web and VS Code sign-ins across all methods. Latest 200 shown."
            />
            <Card flush>
                <div className="qdb-toolbar">
                    <FilterChips
                        label="Filter by result"
                        items={STATUS_CHIPS.map(c => ({
                            href: withQuery(ADMIN_LOGINS, { status: c.id }),
                            label: c.label,
                            active: status === c.id,
                        }))}
                    />
                </div>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th scope="col">When</th>
                                <th scope="col">Account</th>
                                <th scope="col">Method</th>
                                <th scope="col">Result</th>
                                <th scope="col">IP</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map(r => (
                                <tr key={r.id}>
                                    <td className="qdb-muted">{formatDateTime(r.created_at)}</td>
                                    <td>
                                        {r.user_id ? (
                                            <Link href={adminUserPath(r.user_id)} className="qdb-link qdb-break">
                                                {r.email || r.user_id.slice(0, 8)}
                                            </Link>
                                        ) : (
                                            <span className="qdb-break">{r.email || "—"}</span>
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
            </Card>
        </>
    );
}
