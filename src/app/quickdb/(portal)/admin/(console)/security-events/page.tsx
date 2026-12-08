import type { Metadata } from "next";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { formatDateTime } from "@src/components/quickdb-portal/format";
import { EmptyRow, FilterChips, PageHeader, Panel, StatusBadge, withQuery } from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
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
                eyebrow="Admin console"
                description="Blocked requests and suspicious activity: token reuse, failed CSRF checks, refused admin sign-ins, rate limits. Latest 200 shown."
            />
            <Panel flush>
                <div className="qdb-toolbar">
                    <FilterChips
                        items={SEVERITIES.map(s => ({
                            href: withQuery("/quickdb/admin/security-events", { severity: s }),
                            label: s ? s.charAt(0).toUpperCase() + s.slice(1) : "All",
                            active: severity === s,
                        }))}
                    />
                </div>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>When</th>
                                <th>Event</th>
                                <th>Severity</th>
                                <th>Request</th>
                                <th>IP</th>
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
                                    <td className="qdb-data qdb-cell-sub">{ev.request_path || "—"}</td>
                                    <td className="qdb-data">{ev.ip_address || "—"}</td>
                                </tr>
                            ))}
                            {events.length === 0 && <EmptyRow colSpan={5} title="Nothing recorded at this level" />}
                        </tbody>
                    </table>
                </div>
            </Panel>
        </>
    );
}
