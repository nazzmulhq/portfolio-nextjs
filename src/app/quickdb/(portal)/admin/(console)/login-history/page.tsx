import type { Metadata } from "next";
import Link from "next/link";
import {
    ActivityChart,
    ActivityEmpty,
    ActivityPager,
    ActivityToolbar,
    activityHref,
    ChipGroup,
    describeAgent,
    ProviderLabel,
    WhenCell,
} from "@src/components/quickdb-portal/activity";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import { formatNumber } from "@src/components/quickdb-portal/format";
import ProfileAvatar from "@src/components/quickdb-portal/ProfileAvatar";
import { Badge, Kpi, PageHeader } from "@src/components/quickdb-portal/ui";
import { requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { formatPlace } from "@src/lib/qdb/geo";
import { ADMIN_LOGINS, adminMemberPath } from "@src/lib/qdb/portalPaths";
import { getLoginActivity, parseActivityQuery } from "@src/lib/qdb/services/activityService";
import { GeoAttribution } from "@src/components/quickdb-portal/usage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Sign-in history" };

function percent(part: number, whole: number): string {
    return whole ? `${Math.round((part / whole) * 100)}%` : "—";
}

export default async function AdminLoginHistoryPage({ searchParams }: PageProps<"/quickdb/admin/login-history">) {
    const params = await searchParams;
    await requireAdminPortalSession("admin.security.read");
    const query = parseActivityQuery({
        range: firstParam(params.range),
        q: firstParam(params.q),
        page: firstParam(params.page),
        status: firstParam(params.status),
        surface: firstParam(params.surface),
    });
    const data = await getLoginActivity(query);
    const { stats } = data;
    const filtered = Boolean(query.q || query.status || query.surface || query.range !== "30d");

    return (
        <>
            <PageHeader title="Sign-in history" description="Web and VS Code sign-ins across every method, with the device and address they came from." />

            <section className="qdb-kpis qdb-kpis-compact" aria-label="Sign-in summary">
                <Kpi label="Sign-ins" value={formatNumber(stats.total)} note="In the selected range" />
                <Kpi
                    label="Success rate"
                    value={percent(stats.total - stats.failed, stats.total)}
                    side={stats.failed > 0 ? <Badge tone="amber">{formatNumber(stats.failed)} failed</Badge> : undefined}
                    note="Completed sign-ins"
                />
                <Kpi label="People" value={formatNumber(stats.users)} note="Distinct accounts" />
                <Kpi label="From VS Code" value={percent(stats.vscode, stats.total)} note={`${formatNumber(stats.vscode)} extension sign-ins`} />
            </section>

            <section className="qdb-card qdb-card-flush qdb-logcard" aria-label="Sign-ins">
                <ActivityChart data={data.chart} label="Sign-ins per day · last 14 days" alertLabel="Failed" />
                <ActivityToolbar base={ADMIN_LOGINS} query={query} placeholder="Search email, IP or method…">
                    <ChipGroup
                        label="Result"
                        items={[
                            { href: activityHref(ADMIN_LOGINS, query, { status: undefined }), label: "All", active: !query.status },
                            { href: activityHref(ADMIN_LOGINS, query, { status: "success" }), label: "Succeeded", active: query.status === "success" },
                            { href: activityHref(ADMIN_LOGINS, query, { status: "failed" }), label: "Failed", active: query.status === "failed" },
                        ]}
                    />
                    <ChipGroup
                        label="From"
                        items={[
                            { href: activityHref(ADMIN_LOGINS, query, { surface: undefined }), label: "Anywhere", active: !query.surface },
                            { href: activityHref(ADMIN_LOGINS, query, { surface: "web" }), label: "Web", active: query.surface === "web" },
                            { href: activityHref(ADMIN_LOGINS, query, { surface: "vscode" }), label: "VS Code", active: query.surface === "vscode" },
                        ]}
                    />
                </ActivityToolbar>

                {data.items.length === 0 ? (
                    <ActivityEmpty filtered={filtered} base={ADMIN_LOGINS}>
                        Every sign-in on the web or from the VS Code extension is listed here.
                    </ActivityEmpty>
                ) : (
                    <div className="qdb-table-wrap">
                        <table className="qdb-table qdb-logtable">
                            <thead>
                                <tr>
                                    <th scope="col">When</th>
                                    <th scope="col">Account</th>
                                    <th scope="col">Method</th>
                                    <th scope="col">Result</th>
                                    <th scope="col">Device, IP &amp; place</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.items.map(r => {
                                    const name = r.user_name || r.email || "Unknown";
                                    const ok = r.status === "success";
                                    return (
                                        <tr key={r.id} data-tone={ok ? undefined : "warn"}>
                                            <td data-label="When">
                                                <WhenCell value={r.created_at} />
                                            </td>
                                            <td data-label="Account">
                                                {r.user_id ? (
                                                    <Link href={adminMemberPath(r.user_id)} className="qdb-who qdb-who-link">
                                                        <ProfileAvatar name={name} avatarUrl={r.avatarUrl} size="small" />
                                                        <span className="qdb-who-text">
                                                            <span className="qdb-cell-main">{name}</span>
                                                            {r.user_name && <span className="qdb-cell-sub">{r.email}</span>}
                                                        </span>
                                                    </Link>
                                                ) : (
                                                    <span className="qdb-who">
                                                        <ProfileAvatar name={name} avatarUrl={null} size="small" />
                                                        <span className="qdb-cell-main qdb-break">{name}</span>
                                                    </span>
                                                )}
                                            </td>
                                            <td data-label="Method">
                                                <ProviderLabel provider={r.provider} />
                                                <span className="qdb-cell-sub">{r.surface === "vscode" ? "VS Code extension" : "Web portal"}</span>
                                            </td>
                                            <td data-label="Result">
                                                <Badge tone={ok ? "green" : "red"}>{ok ? "Success" : r.status.replace(/_/g, " ")}</Badge>
                                            </td>
                                            <td data-label="Device, IP & place">
                                                <span className="qdb-cell-main">{describeAgent(r.user_agent) ?? "Unknown device"}</span>
                                                <span className="qdb-cell-sub">
                                                    {r.ip_address || "—"}
                                                    {r.country && ` · ${formatPlace(r.country, r.region, r.city)}`}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
                <ActivityPager base={ADMIN_LOGINS} query={query} page={data.page} pageCount={data.pageCount} total={data.total} noun="sign-ins" />
            </section>
            <GeoAttribution />
        </>
    );
}
