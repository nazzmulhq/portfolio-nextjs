import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import {
    describeAgent,
    ProviderLabel,
} from "@src/components/quickdb-portal/activity";
import { BarList } from "@src/components/quickdb-portal/charts";
import { firstParam } from "@src/components/quickdb-portal/Flash";
import {
    formatDate,
    formatDateTime,
    formatMoney,
    formatNumber,
    formatRelative,
    humanize,
} from "@src/components/quickdb-portal/format";
import {
    CoverageGrid,
    coverageFromKeys,
} from "@src/components/quickdb-portal/PlanPicker";
import ProfileAvatar from "@src/components/quickdb-portal/ProfileAvatar";
import {
    Badge,
    Card,
    Kpi,
    PageHeader,
    StatusBadge,
    Tag,
    withQuery,
} from "@src/components/quickdb-portal/ui";
import {
    count,
    featureItems,
    GeoAttribution,
    OS_LABELS,
    SessionTimeline,
    TrackingNotice,
    UsageRangeSwitch,
} from "@src/components/quickdb-portal/usage";
import { countryName, formatPlace } from "@src/lib/qdb/geo";
import {
    getPortalPolicy,
    requireAdminPortalSession,
} from "@src/lib/qdb/portalAuth";
import {
    ADMIN_HOME,
    ADMIN_LOGINS,
    adminMemberPath,
    adminUserPath,
} from "@src/lib/qdb/portalPaths";
import {
    getMemberProfile,
    type MemberPlace,
    type MemberProfile,
} from "@src/lib/qdb/services/memberService";
import { hasAdminAccess } from "@src/lib/qdb/services/types";
import { parseUsageRange } from "@src/lib/qdb/services/usageService";
import { formatDuration } from "@src/lib/qdb/usage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Member" };

const ROLE_LABELS: Record<string, string> = {
    super_admin: "Super admin",
    admin: "Admin",
    support: "Support",
    user: "Member",
};
const SURFACE_LABELS: Record<string, string> = {
    web: "Web portal",
    vscode: "VS Code",
};
const PROVIDER_NAMES: Record<string, string> = {
    google: "Google",
    github: "GitHub",
};
const BILLING_PROVIDERS: Record<string, string> = {
    paddle: "Paddle",
    stripe: "Stripe",
    portal: "Assigned in the portal",
};

function Place({
    place,
    ip,
    showIp,
}: {
    place: MemberPlace;
    ip?: string | null;
    showIp: boolean;
}) {
    return (
        <>
            <span className="qdb-cell-main">
                {formatPlace(place.country, place.region, place.city)}
                {place.mapUrl && (
                    <>
                        {" "}
                        <a
                            href={place.mapUrl}
                            className="qdb-link qdb-small"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Map
                        </a>
                    </>
                )}
            </span>
            {showIp && ip && (
                <span className="qdb-cell-sub qdb-mono">{ip}</span>
            )}
        </>
    );
}

/** A label/value pair in the Profile and Plan cards. */
/** How many steps a feature row lists before the rest fold under "more". */
const FEATURE_STEPS_SHOWN = 6;

/** The actions and commands run inside one tool, most used first, with counts. */
function FeatureSteps({
    steps,
}: {
    steps: { kind: string; id: string; label: string; n: number }[];
}) {
    if (!steps.length) return <span className="qdb-hint">Only viewed</span>;
    const item = (s: (typeof steps)[number]) => (
        <li key={`${s.kind}:${s.id}`} data-kind={s.kind}>
            <span className="qdb-feature-step-name">{s.label}</span>
            <span className="qdb-tag">×{formatNumber(s.n)}</span>
        </li>
    );
    const shown = steps.slice(0, FEATURE_STEPS_SHOWN);
    const rest = steps.slice(FEATURE_STEPS_SHOWN);
    return (
        <div className="qdb-feature-steps">
            <ul>{shown.map(item)}</ul>
            {rest.length > 0 && (
                <details>
                    <summary>{rest.length} more</summary>
                    <ul>{rest.map(item)}</ul>
                </details>
            )}
        </div>
    );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div>
            <dt>{label}</dt>
            <dd>{children}</dd>
        </div>
    );
}

export default async function AdminMemberPage({
    params,
    searchParams,
}: PageProps<"/quickdb/admin/users/[userId]">) {
    const [{ userId }, query] = await Promise.all([params, searchParams]);
    const session = await requireAdminPortalSession("admin.users.read");
    const range = parseUsageRange(firstParam(query.range));
    const [profile, policy] = await Promise.all([
        getMemberProfile(userId, range.days),
        getPortalPolicy(),
    ]);

    if (!profile) {
        return (
            <>
                <PageHeader title="Member" />
                <p className="qdb-alert qdb-alert-warn" role="status">
                    No member has that id.{" "}
                    <Link href={ADMIN_HOME} className="qdb-link">
                        Back to every member
                    </Link>
                </p>
            </>
        );
    }

    // Addresses, audit entries and security events are for staff who can read the security logs.
    const canSeeSecurity = hasAdminAccess(session.user, "admin.security.read");
    return (
        <MemberView
            profile={profile}
            rangeId={range.id}
            rangeLabel={range.label}
            showIp={canSeeSecurity}
            trackingOn={policy.usageTracking}
        />
    );
}

function MemberView({
    profile: p,
    rangeId,
    rangeLabel,
    showIp,
    trackingOn,
}: {
    profile: MemberProfile;
    rangeId: string;
    rangeLabel: string;
    showIp: boolean;
    trackingOn: boolean;
}) {
    const { user, usage } = p;
    const staffRole = user.roles.find(r => r !== "user" && r in ROLE_LABELS);
    const usageHref = (range: string | undefined) =>
        `${withQuery(adminMemberPath(user.id), { range })}#usage`;
    const here = p.currentLocation;
    const signIns = usage?.signIns ?? {
        total: 0,
        last30d: 0,
        lastAt: null,
        failed: 0,
    };
    const rangeMs = usage
        ? usage.sessions.reduce((s, x) => s + x.activeMs, 0)
        : 0;
    const activeDevices = p.devices.filter(d => d.active);
    const sub = p.subscription;

    return (
        <>
            <PageHeader
                title={
                    <span className="qdb-member-title">
                        <ProfileAvatar
                            name={user.name || user.email}
                            avatarUrl={user.avatarUrl}
                            size="large"
                        />
                        {user.name || user.email}
                    </span>
                }
                badges={
                    <>
                        {staffRole && (
                            <Badge tone="teal">{ROLE_LABELS[staffRole]}</Badge>
                        )}
                        {!user.isActive && <Badge tone="red">Suspended</Badge>}
                        {!user.onboardingCompleted && (
                            <Badge tone="amber">Onboarding</Badge>
                        )}
                    </>
                }
                description={
                    <>
                        {user.email} · member since {formatDate(user.createdAt)}{" "}
                        · last active {formatRelative(p.lastActiveAt)} ·{" "}
                        <Link href={ADMIN_HOME} className="qdb-link">
                            Every member
                        </Link>
                    </>
                }
                actions={
                    <Link
                        href={adminUserPath(user.id)}
                        className="qdb-btn qdb-btn-ghost"
                    >
                        Manage account
                    </Link>
                }
            />

            <section className="qdb-kpis" aria-label="Member summary">
                <Kpi
                    label="Current location"
                    value={
                        here
                            ? (here.city ?? countryName(here.country))
                            : "Unknown"
                    }
                    note={
                        here
                            ? `${here.city ? `${formatPlace(here.country, here.region, null)} · ` : ""}${here.source} · ${formatRelative(here.at)}`
                            : "Shows once they sign in or open the app"
                    }
                />
                <Kpi
                    label="Sign-ins"
                    value={formatNumber(signIns.total)}
                    note={`${formatNumber(signIns.last30d)} in 30 days · last ${formatRelative(signIns.lastAt)}${signIns.failed ? ` · ${formatNumber(signIns.failed)} failed` : ""}`}
                />
                <Kpi
                    label="Time in tools"
                    value={formatDuration(rangeMs)}
                    note={`In ${rangeLabel} · ${formatDuration(usage?.allTime.activeMs ?? 0)} in all kept sessions`}
                />
                <Kpi
                    label="Plan"
                    value={sub ? sub.planName : "No plan"}
                    note={
                        sub
                            ? `${humanize(sub.status)} · ${sub.priceCents ? `${formatMoney(sub.priceCents, sub.currency)}${sub.interval ? ` / ${sub.interval}` : ""}` : "free"}`
                            : "Not on a plan"
                    }
                />
            </section>

            <div className="qdb-dash-grid">
                <Card
                    title="Location"
                    description="Where this member is now, and every place they signed in from."
                    className="qdb-dash-wide"
                >
                    {p.currentLocation ? (
                        <div className="qdb-member-here">
                            <span className="qdb-eyebrow">Now</span>
                            <Place
                                place={p.currentLocation}
                                ip={p.currentLocation.ip}
                                showIp={showIp}
                            />
                            <span className="qdb-cell-sub">
                                Seen {formatRelative(p.currentLocation.at)} (
                                {formatDateTime(p.currentLocation.at)}) ·{" "}
                                {p.currentLocation.source}
                            </span>
                        </div>
                    ) : (
                        <p className="qdb-hint">
                            No place yet. It shows after their next sign-in or
                            once the app renews its access.
                        </p>
                    )}
                    {p.signInPlaces.length > 0 && (
                        <div className="qdb-table-wrap">
                            <table className="qdb-table qdb-logtable qdb-member-places">
                                <thead>
                                    <tr>
                                        <th scope="col">Signed in from</th>
                                        <th scope="col">Sign-ins</th>
                                        <th scope="col">First</th>
                                        <th scope="col">Last</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {p.signInPlaces.map(pl => (
                                        <tr
                                            key={`${pl.country}|${pl.region}|${pl.city}`}
                                        >
                                            <td data-label="Signed in from">
                                                <Place
                                                    place={pl}
                                                    showIp={false}
                                                />
                                            </td>
                                            <td
                                                data-label="Sign-ins"
                                                className="qdb-mono"
                                            >
                                                {formatNumber(pl.signIns)}
                                            </td>
                                            <td data-label="First">
                                                {formatDate(pl.firstAt)}
                                            </td>
                                            <td data-label="Last">
                                                {formatRelative(pl.lastAt)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    <p className="qdb-hint">
                        {p.countriesSeen > 1
                            ? `${count(p.countriesSeen, "country", "countries")} seen. `
                            : ""}
                        Approximate, from the address: VPNs and some mobile
                        networks show somewhere else.
                    </p>
                </Card>

                <Card title="Profile">
                    <dl className="qdb-facts">
                        <Fact label="Name">{user.name || "—"}</Fact>
                        <Fact label="Email">
                            {user.email}{" "}
                            {user.isVerified ? (
                                <Badge tone="green">Verified</Badge>
                            ) : (
                                <Badge tone="amber">Not verified</Badge>
                            )}
                        </Fact>
                        <Fact label="Job title">{user.designation || "—"}</Fact>
                        <Fact label="Company">
                            {user.onboardingMeta.organization || "—"}
                        </Fact>
                        {user.onboardingMeta.team_size && (
                            <Fact label="Team size">
                                {user.onboardingMeta.team_size}
                            </Fact>
                        )}
                        {user.onboardingMeta.primary_use_case && (
                            <Fact label="Uses it for">
                                {humanize(user.onboardingMeta.primary_use_case)}
                            </Fact>
                        )}
                        <Fact label="Role">
                            {user.roles
                                .map(r => ROLE_LABELS[r] ?? humanize(r))
                                .join(", ") || "Member"}
                        </Fact>
                        <Fact label="Sign-in methods">
                            {p.providers.length
                                ? p.providers
                                      .map(
                                          x =>
                                              PROVIDER_NAMES[x.provider] ??
                                              humanize(x.provider),
                                      )
                                      .join(", ")
                                : "Email link"}
                        </Fact>
                        <Fact label="Two-factor">
                            {user.mfaEnabled ? "On" : "Off"}
                        </Fact>
                        <Fact label="Terms">
                            {user.termsAcceptedAt
                                ? `${user.termsVersion ?? "accepted"} · ${formatDate(user.termsAcceptedAt)}`
                                : "Not accepted"}
                        </Fact>
                        <Fact label="Joined">
                            {formatDateTime(user.createdAt)}
                        </Fact>
                        <Fact label="Last active">
                            {p.lastActiveAt
                                ? formatDateTime(p.lastActiveAt)
                                : "Never"}
                        </Fact>
                    </dl>
                    {staffRole && user.permissions.length > 0 && (
                        <details className="qdb-member-more">
                            <summary>
                                Admin permissions (
                                {formatNumber(user.permissions.length)})
                            </summary>
                            <span className="qdb-member-tags">
                                {[...user.permissions].sort().map(perm => (
                                    <Tag key={perm}>{perm}</Tag>
                                ))}
                            </span>
                        </details>
                    )}
                </Card>

                <Card title="Plan & billing" className="qdb-dash-wide">
                    {sub ? (
                        <dl className="qdb-facts qdb-facts-row">
                            <Fact label="Plan">
                                {sub.planName}{" "}
                                <StatusBadge status={sub.status} />
                            </Fact>
                            <Fact label="Price">
                                {sub.priceCents
                                    ? `${formatMoney(sub.priceCents, sub.currency)}${sub.interval ? ` / ${sub.interval}` : ""}`
                                    : "Free"}
                            </Fact>
                            <Fact label="Since">
                                {formatDate(sub.startedAt)}
                            </Fact>
                            <Fact
                                label={
                                    sub.cancelAtPeriodEnd ? "Ends" : "Renews"
                                }
                            >
                                {sub.periodEnd
                                    ? formatDate(sub.periodEnd)
                                    : "—"}
                            </Fact>
                            {sub.trialEnd && (
                                <Fact label="Trial ends">
                                    {formatDate(sub.trialEnd)}
                                </Fact>
                            )}
                            <Fact label="Billed through">
                                {BILLING_PROVIDERS[sub.provider] ??
                                    sub.provider}
                            </Fact>
                            <Fact label="Paid in all">
                                {formatMoney(
                                    p.lifetime.cents,
                                    p.lifetime.currency,
                                )}
                            </Fact>
                        </dl>
                    ) : (
                        <p className="qdb-hint">
                            Not on a plan. Paid in all:{" "}
                            {formatMoney(p.lifetime.cents, p.lifetime.currency)}
                            .
                        </p>
                    )}
                    {p.payments.length > 0 && (
                        <div className="qdb-table-wrap">
                            <table className="qdb-table qdb-logtable">
                                <thead>
                                    <tr>
                                        <th scope="col">Payment</th>
                                        <th scope="col">Plan</th>
                                        <th scope="col">Amount</th>
                                        <th scope="col">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {p.payments.map(pay => (
                                        <tr key={pay.id}>
                                            <td data-label="Payment">
                                                {formatDateTime(pay.at)}
                                            </td>
                                            <td data-label="Plan">
                                                {pay.planName ?? "—"}
                                            </td>
                                            <td
                                                data-label="Amount"
                                                className="qdb-mono"
                                            >
                                                {formatMoney(
                                                    pay.amountCents,
                                                    pay.currency,
                                                )}
                                            </td>
                                            <td data-label="Status">
                                                <StatusBadge
                                                    status={pay.status}
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    {p.subscriptionHistory.length > 1 && (
                        <details className="qdb-member-more">
                            <summary>
                                Plan history (
                                {formatNumber(p.subscriptionHistory.length)})
                            </summary>
                            <ul className="qdb-member-list">
                                {p.subscriptionHistory.map(h => (
                                    <li key={h.id}>
                                        <span className="qdb-cell-main">
                                            {h.planName}{" "}
                                            <StatusBadge status={h.status} />
                                        </span>
                                        <span className="qdb-cell-sub">
                                            from {formatDate(h.startedAt)}
                                            {h.periodEnd
                                                ? ` · period ends ${formatDate(h.periodEnd)}`
                                                : ""}{" "}
                                            ·{" "}
                                            {BILLING_PROVIDERS[h.provider] ??
                                                h.provider}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </details>
                    )}
                </Card>

                <Card
                    title="Access granted by hand"
                    description="Tools and actions an admin switched on or off for this member alone."
                >
                    {p.overrides.length ? (
                        <ul className="qdb-member-list">
                            {p.overrides.map(o => (
                                <li key={o.key}>
                                    <span className="qdb-cell-main">
                                        {humanize(o.key)}{" "}
                                        <Badge
                                            tone={o.enabled ? "green" : "red"}
                                        >
                                            {o.enabled ? "On" : "Off"}
                                        </Badge>
                                    </span>
                                    <span className="qdb-cell-sub">
                                        {formatDate(o.at)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="qdb-hint">
                            None. Everything follows their plan.
                        </p>
                    )}
                </Card>

                <Card
                    title="What they can use now"
                    description={
                        p.access.via === "plan"
                            ? `From ${p.access.planName ?? "their plan"}, with any access granted by hand and date windows applied. The extension and desktop app open exactly this.`
                            : p.access.via === "default_plan"
                              ? `No plan of their own, so "Login only" gives them ${p.access.planName ?? "the default plan"}.`
                              : "No active plan, so the extension and desktop app open nothing until they choose one."
                    }
                    className="qdb-dash-full"
                >
                    <div className="qdb-member-access">
                        <div>
                            <span className="qdb-eyebrow">
                                {formatNumber(p.access.tools.length)} of{" "}
                                {formatNumber(p.access.toolTotal)} tools
                            </span>
                            <CoverageGrid
                                coverage={coverageFromKeys(
                                    new Set(p.access.keys),
                                )}
                                large
                            />
                            <span className="qdb-hint">
                                Up to {formatNumber(p.access.deviceLimit)}{" "}
                                {p.access.deviceLimit === 1
                                    ? "device"
                                    : "devices"}{" "}
                                at once.
                            </span>
                        </div>
                        <div>
                            <span className="qdb-eyebrow">
                                Actions they can run (
                                {formatNumber(p.access.actions.length)})
                            </span>
                            <span className="qdb-member-tags">
                                {p.access.actions.length ? (
                                    p.access.actions.map(a => (
                                        <Tag key={a} tone="ok">
                                            {a}
                                        </Tag>
                                    ))
                                ) : (
                                    <span className="qdb-hint">None.</span>
                                )}
                            </span>
                            {p.access.actionsOutsideTools > 0 && (
                                <p className="qdb-hint">
                                    {count(
                                        p.access.actionsOutsideTools,
                                        "more action is",
                                        "more actions are",
                                    )}{" "}
                                    switched on in tools their plan doesn&apos;t
                                    include.
                                </p>
                            )}
                            {p.access.locked.length > 0 && (
                                <>
                                    <span className="qdb-eyebrow">
                                        Locked in their tools (
                                        {formatNumber(p.access.locked.length)})
                                    </span>
                                    <span className="qdb-member-tags">
                                        {p.access.locked.map(a => (
                                            <Tag key={a} tone="warn">
                                                {a}
                                            </Tag>
                                        ))}
                                    </span>
                                </>
                            )}
                            {p.access.perks.length > 0 && (
                                <>
                                    <span className="qdb-eyebrow">Extras</span>
                                    <span className="qdb-member-tags">
                                        {p.access.perks.map(a => (
                                            <Tag key={a}>{a}</Tag>
                                        ))}
                                    </span>
                                </>
                            )}
                            {p.access.waiting.length > 0 && (
                                <p className="qdb-hint">
                                    Outside their date window right now:{" "}
                                    {p.access.waiting.join(", ")}.
                                </p>
                            )}
                        </div>
                    </div>
                </Card>

                <Card
                    id="devices"
                    title="Devices"
                    description={`${count(activeDevices.length, "device", "devices")} signed in. Each one's place updates every time the app renews its access.`}
                    className="qdb-dash-full"
                    flush
                >
                    {p.devices.length ? (
                        <div className="qdb-table-wrap">
                            <table className="qdb-table qdb-logtable">
                                <thead>
                                    <tr>
                                        <th scope="col">Device</th>
                                        <th scope="col">App</th>
                                        <th scope="col">Last place</th>
                                        <th scope="col">Last seen</th>
                                        <th scope="col">First seen</th>
                                        <th scope="col">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {p.devices.map(d => (
                                        <tr key={d.id}>
                                            <td data-label="Device">
                                                <span className="qdb-cell-main">
                                                    {d.name}
                                                </span>
                                                <span className="qdb-cell-sub">
                                                    {OS_LABELS[d.os] ?? d.os}
                                                </span>
                                            </td>
                                            <td data-label="App">
                                                <span className="qdb-cell-main">
                                                    {d.app ?? "QuickDB"}
                                                </span>
                                                <span className="qdb-cell-sub qdb-mono">
                                                    {d.version}
                                                </span>
                                            </td>
                                            <td data-label="Last place">
                                                <Place
                                                    place={d.place}
                                                    ip={d.ip}
                                                    showIp={showIp}
                                                />
                                            </td>
                                            <td data-label="Last seen">
                                                <span className="qdb-cell-main">
                                                    {formatRelative(
                                                        d.lastSeenAt,
                                                    )}
                                                </span>
                                                <span className="qdb-cell-sub">
                                                    {formatDateTime(
                                                        d.lastSeenAt,
                                                    )}
                                                </span>
                                            </td>
                                            <td data-label="First seen">
                                                {formatDate(d.firstSeenAt)}
                                            </td>
                                            <td data-label="Status">
                                                {d.active ? (
                                                    <Badge tone="green">
                                                        Signed in
                                                    </Badge>
                                                ) : d.uninstalledAt ? (
                                                    <>
                                                        <Badge tone="amber">
                                                            Uninstalled
                                                        </Badge>
                                                        <span className="qdb-cell-sub">
                                                            {formatDateTime(
                                                                d.uninstalledAt,
                                                            )}
                                                        </span>
                                                    </>
                                                ) : (
                                                    <Badge tone="slate">
                                                        Revoked
                                                    </Badge>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="qdb-hint qdb-usage-empty">
                            No device has signed in to the extension or desktop
                            app yet.
                        </p>
                    )}
                </Card>

                <Card
                    title="App sign-ins"
                    description="Each sign-in to the extension or desktop app, kept alive by token refreshes while they use it."
                    className="qdb-dash-full"
                    flush
                >
                    {p.appSessions.length ? (
                        <div className="qdb-table-wrap">
                            <table className="qdb-table qdb-logtable">
                                <thead>
                                    <tr>
                                        <th scope="col">Device</th>
                                        <th scope="col">Signed in</th>
                                        <th scope="col">Last refresh</th>
                                        <th scope="col">
                                            Stays signed in until
                                        </th>
                                        <th scope="col">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {p.appSessions.map(a => (
                                        <tr key={a.id}>
                                            <td data-label="Device">
                                                <span className="qdb-cell-main">
                                                    {a.device ??
                                                        "Removed device"}
                                                </span>
                                                {a.os && (
                                                    <span className="qdb-cell-sub">
                                                        {OS_LABELS[a.os] ??
                                                            a.os}
                                                    </span>
                                                )}
                                            </td>
                                            <td data-label="Signed in">
                                                {formatDateTime(a.signedInAt)}
                                            </td>
                                            <td data-label="Last refresh">
                                                <span className="qdb-cell-main">
                                                    {formatRelative(
                                                        a.lastRefreshAt,
                                                    )}
                                                </span>
                                                <span className="qdb-cell-sub">
                                                    {count(
                                                        a.refreshes,
                                                        "refresh",
                                                        "refreshes",
                                                    )}
                                                </span>
                                            </td>
                                            <td data-label="Until">
                                                {formatDateTime(a.expiresAt)}
                                            </td>
                                            <td data-label="Status">
                                                {a.live ? (
                                                    <Badge tone="green">
                                                        Signed in
                                                    </Badge>
                                                ) : (
                                                    <Badge tone="slate">
                                                        Ended
                                                    </Badge>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="qdb-hint qdb-usage-empty">
                            They have never signed in to the extension or
                            desktop app.
                        </p>
                    )}
                </Card>

                <Card
                    title="Sign-in history"
                    description="Their latest 30 sign-ins, from the web portal, VS Code and the desktop app."
                    className="qdb-dash-full"
                    flush
                    actions={
                        showIp ? (
                            <Link
                                href={withQuery(ADMIN_LOGINS, {
                                    q: user.email,
                                    range: "all",
                                })}
                                className="qdb-link"
                            >
                                In sign-in history
                            </Link>
                        ) : undefined
                    }
                >
                    {p.signIns.length ? (
                        <div className="qdb-table-wrap">
                            <table className="qdb-table qdb-logtable">
                                <thead>
                                    <tr>
                                        <th scope="col">When</th>
                                        <th scope="col">Method</th>
                                        <th scope="col">Result</th>
                                        <th scope="col">Device</th>
                                        <th scope="col">Place</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {p.signIns.map(s => (
                                        <tr key={s.id}>
                                            <td data-label="When">
                                                <span className="qdb-cell-main">
                                                    {formatRelative(s.at)}
                                                </span>
                                                <span className="qdb-cell-sub">
                                                    {formatDateTime(s.at)}
                                                </span>
                                            </td>
                                            <td data-label="Method">
                                                <ProviderLabel
                                                    provider={s.provider}
                                                />
                                                <span className="qdb-cell-sub">
                                                    {SURFACE_LABELS[
                                                        s.surface
                                                    ] ?? humanize(s.surface)}
                                                </span>
                                            </td>
                                            <td data-label="Result">
                                                <StatusBadge
                                                    status={
                                                        s.status === "success"
                                                            ? "active"
                                                            : "failed"
                                                    }
                                                    label={humanize(s.status)}
                                                />
                                            </td>
                                            <td data-label="Device">
                                                {describeAgent(s.userAgent) ??
                                                    "—"}
                                            </td>
                                            <td data-label="Place">
                                                <span className="qdb-cell-main">
                                                    {formatPlace(
                                                        s.place.country,
                                                        s.place.region,
                                                        s.place.city,
                                                    )}
                                                </span>
                                                {showIp && s.ip && (
                                                    <span className="qdb-cell-sub qdb-mono">
                                                        {s.ip}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="qdb-hint qdb-usage-empty">
                            No sign-ins recorded.
                        </p>
                    )}
                </Card>

                <Card
                    title="Web portal sessions"
                    description="Browsers signed in to this site, newest first."
                    className="qdb-dash-full"
                    flush
                >
                    {p.webSessions.length ? (
                        <div className="qdb-table-wrap">
                            <table className="qdb-table qdb-logtable">
                                <thead>
                                    <tr>
                                        <th scope="col">Browser</th>
                                        <th scope="col">Place</th>
                                        <th scope="col">Signed in</th>
                                        <th scope="col">Last used</th>
                                        <th scope="col">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {p.webSessions.map(w => (
                                        <tr key={w.id}>
                                            <td data-label="Browser">
                                                {describeAgent(w.userAgent) ??
                                                    "—"}
                                            </td>
                                            <td data-label="Place">
                                                <span className="qdb-cell-main">
                                                    {formatPlace(
                                                        w.place.country,
                                                        w.place.region,
                                                        w.place.city,
                                                    )}
                                                </span>
                                                {showIp && w.ip && (
                                                    <span className="qdb-cell-sub qdb-mono">
                                                        {w.ip}
                                                    </span>
                                                )}
                                            </td>
                                            <td data-label="Signed in">
                                                {formatDateTime(w.createdAt)}
                                            </td>
                                            <td data-label="Last used">
                                                {formatRelative(w.lastSeenAt)}
                                            </td>
                                            <td data-label="Status">
                                                {w.live ? (
                                                    <Badge tone="green">
                                                        Active
                                                    </Badge>
                                                ) : (
                                                    <Badge tone="slate">
                                                        Ended
                                                    </Badge>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="qdb-hint qdb-usage-empty">
                            No portal sessions.
                        </p>
                    )}
                </Card>
            </div>

            <section
                id="usage"
                className="qdb-member-section"
                aria-label="Feature usage"
            >
                <PageHeader
                    title="Feature usage"
                    description="Which tools they open, how long each stays in front, and what they run."
                    actions={
                        <UsageRangeSwitch current={rangeId} href={usageHref} />
                    }
                    flat
                />
                <TrackingNotice on={trackingOn} />
                {usage ? (
                    <div className="qdb-dash-grid">
                        <Card
                            title="Time per tool"
                            description={`Summed over ${rangeLabel}.`}
                            className="qdb-dash-wide"
                        >
                            <BarList
                                items={featureItems(usage.tools, "time", 30)}
                                format={formatDuration}
                                empty="No tool visits in this range."
                            />
                        </Card>
                        <Card
                            title="Feature by feature"
                            description={`Every tool they opened in ${rangeLabel}: visits, time in front, the days and app sessions they used it in, and the actions and commands they ran while it was open.`}
                            className="qdb-dash-full"
                        >
                            {usage.byTool.length ? (
                                <div className="qdb-table-wrap">
                                    <table className="qdb-table qdb-logtable qdb-feature-table">
                                        <thead>
                                            <tr>
                                                <th scope="col">Feature</th>
                                                <th scope="col">Visits</th>
                                                <th scope="col">
                                                    Time in front
                                                </th>
                                                <th scope="col">
                                                    Avg per visit
                                                </th>
                                                <th scope="col">Days</th>
                                                <th scope="col">Sessions</th>
                                                <th scope="col">First used</th>
                                                <th scope="col">Last used</th>
                                                <th scope="col">
                                                    Done inside it
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {usage.byTool.map(t => (
                                                <tr key={t.id}>
                                                    <td
                                                        data-label="Feature"
                                                        className="qdb-feature-name"
                                                    >
                                                        {t.label}
                                                    </td>
                                                    <td
                                                        data-label="Visits"
                                                        className="qdb-mono"
                                                    >
                                                        {formatNumber(t.visits)}
                                                    </td>
                                                    <td
                                                        data-label="Time in front"
                                                        className="qdb-mono"
                                                    >
                                                        {formatDuration(
                                                            t.totalMs,
                                                        )}
                                                    </td>
                                                    <td
                                                        data-label="Avg per visit"
                                                        className="qdb-mono"
                                                    >
                                                        {formatDuration(
                                                            t.avgMs,
                                                        )}
                                                    </td>
                                                    <td
                                                        data-label="Days"
                                                        className="qdb-mono"
                                                    >
                                                        {formatNumber(
                                                            t.daysUsed,
                                                        )}
                                                    </td>
                                                    <td
                                                        data-label="Sessions"
                                                        className="qdb-mono"
                                                    >
                                                        {formatNumber(
                                                            t.sessions,
                                                        )}
                                                    </td>
                                                    <td data-label="First used">
                                                        {formatDateTime(
                                                            t.firstAt,
                                                        )}
                                                    </td>
                                                    <td data-label="Last used">
                                                        {formatRelative(
                                                            t.lastAt,
                                                        )}
                                                    </td>
                                                    <td data-label="Done inside it">
                                                        <FeatureSteps
                                                            steps={t.steps}
                                                        />
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <p className="qdb-hint">
                                    No tool visits in {rangeLabel}.
                                </p>
                            )}
                        </Card>
                        <Card
                            title="Actions"
                            description="How often each plan action ran."
                        >
                            <BarList
                                items={featureItems(usage.actions, "uses", 30)}
                                tone="4"
                                empty="No actions in this range."
                            />
                        </Card>
                        <Card
                            title="Commands"
                            description="QuickDB commands this member ran."
                            className="qdb-dash-full"
                        >
                            <BarList
                                items={featureItems(usage.commands, "uses", 30)}
                                tone="5"
                                empty="No commands in this range."
                            />
                        </Card>
                        <Card
                            title="Sessions, step by step"
                            description="Each app run with every tool opened (and how long it stayed in front), action and command, in order. Times are UTC."
                            className="qdb-dash-full"
                        >
                            {usage.sessions.length ? (
                                <div className="qdb-usage-sessions">
                                    {usage.sessions.map((s, i) => (
                                        <SessionTimeline
                                            key={s.id}
                                            session={s}
                                            open={i === 0}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <p className="qdb-hint">
                                    No sessions in {rangeLabel}.
                                </p>
                            )}
                        </Card>
                    </div>
                ) : null}
            </section>

            {/* The audit and security logs are for staff who can read them on their own pages. */}
            {showIp && (
                <div className="qdb-dash-grid">
                    <Card
                        title="Account changes"
                        description="What admins changed on this account, and what this account changed as an admin."
                        className="qdb-dash-wide"
                    >
                        {p.audit.length ? (
                            <ul className="qdb-member-list">
                                {p.audit.map(a => (
                                    <li key={a.id}>
                                        <span className="qdb-cell-main">
                                            {humanize(a.action)}
                                        </span>
                                        <span className="qdb-cell-sub">
                                            {a.byThisMember
                                                ? "by this member"
                                                : `by ${a.actor ?? "the system"}`}{" "}
                                            · {formatDateTime(a.at)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="qdb-hint">
                                No admin changes recorded.
                            </p>
                        )}
                    </Card>
                    <Card
                        title="Security events"
                        description="Rate limits, failed checks and other warnings tied to this account."
                    >
                        {p.security.length ? (
                            <ul className="qdb-member-list">
                                {p.security.map(e => (
                                    <li key={e.id}>
                                        <span className="qdb-cell-main">
                                            {humanize(e.type)}{" "}
                                            <StatusBadge
                                                status={
                                                    e.severity === "high" ||
                                                    e.severity === "critical"
                                                        ? "failed"
                                                        : "pending"
                                                }
                                                label={humanize(e.severity)}
                                            />
                                        </span>
                                        <span className="qdb-cell-sub">
                                            {formatDateTime(e.at)}
                                            {e.ip ? ` · ${e.ip}` : ""}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="qdb-hint">None.</p>
                        )}
                    </Card>
                </div>
            )}
            <GeoAttribution />
        </>
    );
}
