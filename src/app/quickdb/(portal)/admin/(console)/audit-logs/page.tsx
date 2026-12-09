import type { Metadata } from "next";
import Link from "next/link";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { formatDateTime } from "@src/components/quickdb-portal/format";
import { Card, EmptyRow, PageHeader, SearchForm } from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { ADMIN_AUDIT, adminUserPath } from "@src/lib/qdb/portalPaths";
import { listAuditLogs } from "@src/lib/qdb/services/adminService";
import { parseJsonCol } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Audit logs" };

function summarizeDetails(raw: unknown): string {
    const details = parseJsonCol<Record<string, unknown>>(raw, {});
    return Object.entries(details)
        .slice(0, 3)
        .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
        .join(", ");
}

export default async function AdminAuditLogsPage({ searchParams }: PageProps<"/quickdb/admin/audit-logs">) {
    const params = await searchParams;
    const q = (firstParam(params.q) || "").slice(0, 100);
    await requireAdminPortalSession("admin.security.read");
    const logs = await listAuditLogs(200, q);

    return (
        <>
            <PageHeader
                title="Audit logs"
                description="Every administrative and account-level change, with who made it and from where. Latest 200 shown."
            />
            <Card flush>
                <div className="qdb-toolbar">
                    <SearchForm action={ADMIN_AUDIT} defaultValue={q} placeholder="Filter by action, resource or email…" />
                </div>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th scope="col">When</th>
                                <th scope="col">Action</th>
                                <th scope="col">Actor</th>
                                <th scope="col">Target</th>
                                <th scope="col">IP</th>
                            </tr>
                        </thead>
                        <tbody>
                            {logs.map(log => {
                                const details = summarizeDetails(log.details_json);
                                return (
                                    <tr key={log.id}>
                                        <td className="qdb-muted">{formatDateTime(log.created_at)}</td>
                                        <td>
                                            <div className="qdb-cell-main qdb-data">{log.action}</div>
                                            <div className="qdb-cell-sub qdb-break">
                                                {log.resource_type}
                                                {details && ` (${details})`}
                                            </div>
                                        </td>
                                        <td>
                                            {log.actor_user_id ? (
                                                <Link href={adminUserPath(log.actor_user_id)} className="qdb-link qdb-break">
                                                    {log.actor_email || log.actor_user_id.slice(0, 8)}
                                                </Link>
                                            ) : (
                                                <span className="qdb-muted">System</span>
                                            )}
                                        </td>
                                        <td>
                                            {log.target_user_id && log.target_user_id !== log.actor_user_id ? (
                                                <Link href={adminUserPath(log.target_user_id)} className="qdb-link qdb-break">
                                                    {log.target_email || log.target_user_id.slice(0, 8)}
                                                </Link>
                                            ) : (
                                                <span className="qdb-muted">—</span>
                                            )}
                                        </td>
                                        <td className="qdb-data">{log.ip_address || "—"}</td>
                                    </tr>
                                );
                            })}
                            {logs.length === 0 && <EmptyRow colSpan={5} title={q ? "Nothing matches that filter" : "No entries yet"} />}
                        </tbody>
                    </table>
                </div>
            </Card>
        </>
    );
}
