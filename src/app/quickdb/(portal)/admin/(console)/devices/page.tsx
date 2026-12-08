import type { Metadata } from "next";
import Link from "next/link";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatRelative } from "@src/components/quickdb-portal/format";
import { Badge, CsrfInput, EmptyRow, PageHeader, Panel } from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listAdminDevices } from "@src/lib/qdb/services/adminService";
import { toBool } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Devices" };

export default async function AdminDevicesPage({ searchParams }: PageProps<"/quickdb/admin/devices">) {
    const params = await searchParams;
    const session = await requireAdminPortalSession("admin.devices.manage");
    const devices = await listAdminDevices();
    const active = devices.filter(d => toBool(d.is_active)).length;

    return (
        <>
            <PageHeader
                title="Devices"
                eyebrow="Admin console"
                description={`VS Code installs signed in to QuickDB, most recently seen first. ${active} active.`}
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            <Panel flush>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>Device</th>
                                <th>Owner</th>
                                <th>Last seen</th>
                                <th>Status</th>
                                <th />
                            </tr>
                        </thead>
                        <tbody>
                            {devices.map(d => (
                                <tr key={d.id}>
                                    <td>
                                        <div className="qdb-cell-main">{d.device_name}</div>
                                        <div className="qdb-cell-sub">
                                            {d.platform}, extension {d.extension_version}
                                        </div>
                                    </td>
                                    <td>
                                        <Link href={`/quickdb/admin/users/${d.user_id}`} className="qdb-link">
                                            {d.user_email}
                                        </Link>
                                    </td>
                                    <td className="qdb-muted">{formatRelative(d.last_seen_at)}</td>
                                    <td>{toBool(d.is_active) ? <Badge tone="green">Active</Badge> : <Badge tone="red">Revoked</Badge>}</td>
                                    <td className="qdb-actions">
                                        {toBool(d.is_active) && (
                                            <form
                                                method="post"
                                                action={`/api/quickdb/admin/devices/${d.id}/revoke`}
                                                className="qdb-inline-form"
                                            >
                                                <CsrfInput token={session.csrfToken} />
                                                <SubmitButton variant="danger" size="sm" confirmLabel="Confirm revoke" pendingLabel="Revoking">
                                                    Revoke
                                                </SubmitButton>
                                            </form>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {devices.length === 0 && (
                                <EmptyRow colSpan={5} title="No devices yet">
                                    Devices appear when members sign in from the VS Code extension.
                                </EmptyRow>
                            )}
                        </tbody>
                    </table>
                </div>
            </Panel>
        </>
    );
}
