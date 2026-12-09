import type { Metadata } from "next";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { formatDateTime } from "@src/components/quickdb-portal/format";
import { Card, EmptyRow, FilterChips, PageHeader, StatusBadge, withQuery } from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { ADMIN_SECURITY } from "@src/lib/qdb/portalPaths";
import { listSecurityEvents } from "@src/lib/qdb/services/adminService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Security events" };

const SEVERITIES = ["", "critical", "high", "medium", "low"];

export default async function AdminSecurityEventsPage({ searchParams }: PageProps<"/quickdb/admin/security-events">) {
    const params = await searchParams;
    const severity = firstParam(params.severity) || "";
    await requireAdminPortalSession("admin.security.read");
    const events = await listSecurityEvents(200, severity);

    return (
        <>
            <PageHeader
                title="Security events"
                description="Blocked requests and suspicious activity: token reuse, failed CSRF checks, refused admin sign-ins, rate limits. Latest 200 shown."
            />
            <Card flush>
                <div className="qdb-toolbar">
                    <FilterChips
                        label="Filter by severity"
                        items={SEVERITIES.map(s => ({
                            href: withQuery(ADMIN_SECURITY, { severity: s }),
                            label: s ? s.charAt(0).toUpperCase() + s.slice(1) : "All",
                            active: severity === s,
                        }))}
                    />
                </div>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th scope="col">When</th>
                                <th scope="col">Event</th>
                                <th scope="col">Severity</th>
                                <th scope="col">Request</th>
                                <th scope="col">IP</th>
                            </tr>
                        </thead>
                        <tbody>
                            {events.map(ev => (
                                <tr key={ev.id}>
                                    <td className="qdb-muted">{formatDateTime(ev.created_at)}</td>
                                    <td className="qdb-data">{ev.event_type}</td>
                                    <td>
                                        <StatusBadge status={ev.severity} />
                                    </td>
                                    <td className="qdb-data qdb-cell-sub qdb-break">{ev.request_path || "—"}</td>
                                    <td className="qdb-data">{ev.ip_address || "—"}</td>
                                </tr>
                            ))}
                            {events.length === 0 && <EmptyRow colSpan={5} title="Nothing recorded at this level" />}
                        </tbody>
                    </table>
                </div>
            </Card>
        </>
    );
}
