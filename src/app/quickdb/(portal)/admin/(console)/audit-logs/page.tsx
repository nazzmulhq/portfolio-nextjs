import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { formatDateTime } from "@src/components/quickdb-portal/format";
import { EmptyRow, PageHeader, Panel } from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listAuditLogs } from "@src/lib/qdb/services/adminService";
import { parseJsonCol } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Audit log" };

function summarizeDetails(raw: unknown): string {
    const details = parseJsonCol<Record<string, unknown>>(raw, {});
    const parts = Object.entries(details)
        .slice(0, 3)
        .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`);
    return parts.join(", ");
}

export default async function AdminAuditLogsPage({ searchParams }: PageProps<"/quickdb/admin/audit-logs">) {
    const params = await searchParams;
    const q = firstParam(params.q) || "";
    await requireAdminPortalSession("admin.security.read");
    const logs = await listAuditLogs(200, q);

    return (
        <>
            <PageHeader
                title="Audit log"
                eyebrow="Admin console"
                description="Every administrative and account-level change, with who made it and from where. Latest 200 shown."
            />
            <Panel flush>
                <Form action="/quickdb/admin/audit-logs" className="qdb-toolbar">
                    <div className="qdb-field qdb-grow">
                        <label htmlFor="q" className="qdb-label">
                            Filter by action, resource or email
                        </label>
                        <input
                            id="q"
                            name="q"
                            type="search"
                            defaultValue={q}
                            placeholder="ADMIN_PLAN, subscriptions, jane@"
                            className="qdb-input"
                        />
                    </div>
                    <button type="submit" className="qdb-btn qdb-btn-secondary">
                        Filter
                    </button>
                </Form>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>When</th>
                                <th>Action</th>
                                <th>Actor</th>
                                <th>Target</th>
                                <th>IP</th>
                            </tr>
                        </thead>
                        <tbody>
                            {logs.map(log => (
                                <tr key={log.id}>
                                    <td className="qdb-muted">{formatDateTime(log.created_at)}</td>
                                    <td>
                                        <div className="qdb-cell-main qdb-data">{log.action}</div>
                                        <div className="qdb-cell-sub">
                                            {log.resource_type}
                                            {summarizeDetails(log.details_json) && ` (${summarizeDetails(log.details_json)})`}
                                        </div>
                                    </td>
                                    <td>
                                        {log.actor_user_id ? (
                                            <Link href={`/quickdb/admin/users/${log.actor_user_id}`} className="qdb-link">
                                                {log.actor_email || log.actor_user_id.slice(0, 8)}
                                            </Link>
                                        ) : (
                                            <span className="qdb-muted">System</span>
                                        )}
                                    </td>
                                    <td>
                                        {log.target_user_id && log.target_user_id !== log.actor_user_id ? (
                                            <Link href={`/quickdb/admin/users/${log.target_user_id}`} className="qdb-link">
                                                {log.target_email || log.target_user_id.slice(0, 8)}
                                            </Link>
                                        ) : (
                                            <span className="qdb-muted">—</span>
                                        )}
                                    </td>
                                    <td className="qdb-data">{log.ip_address || "—"}</td>
                                </tr>
                            ))}
                            {logs.length === 0 && <EmptyRow colSpan={5} title={q ? "Nothing matches that filter" : "No entries yet"} />}
                        </tbody>
                    </table>
                </div>
            </Panel>
        </>
    );
}
