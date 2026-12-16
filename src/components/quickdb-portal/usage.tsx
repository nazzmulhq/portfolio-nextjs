import Link from "next/link";
import { formatDateTime, formatNumber, formatRelative } from "./format";
import { Badge, withQuery, type BadgeTone } from "./ui";
import { formatPlace } from "@src/lib/qdb/geo";
import { ADMIN_PLANS } from "@src/lib/qdb/portalPaths";
import { USAGE_RANGES, type FeatureFigure, type TimelineSession } from "@src/lib/qdb/services/usageService";
import { formatDuration, usageKindLabel } from "@src/lib/qdb/usage";

/** Pieces shared by the Feature usage page and the member page. */

export const CLIENT_LABELS: Record<string, string> = { vscode: "VS Code extension", desktop: "Desktop app" };
export const OS_LABELS: Record<string, string> = { darwin: "macOS", win32: "Windows", linux: "Linux" };
const KIND_TONES: Record<string, BadgeTone> = { tool: "teal", action: "amber", command: "slate" };

// 24-hour clock so a step's time never wraps ("21:17:16", not "9:17:16 / PM").
const TIME_FMT = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: "UTC" });

/** "1 member", "3 members". */
export function count(n: number, one: string, many: string): string {
    return `${formatNumber(n)} ${n === 1 ? one : many}`;
}

export function UsageRangeSwitch({ current, href }: { current: string; href: (range: string | undefined) => string }) {
    return (
        <nav className="qdb-seg" aria-label="Time range">
            {USAGE_RANGES.map(r => (
                <Link key={r.id} href={href(r.id === "30d" ? undefined : r.id)} aria-current={current === r.id ? "true" : undefined} scroll={false}>
                    {r.label}
                </Link>
            ))}
        </nav>
    );
}

export function TrackingNotice({ on }: { on: boolean }) {
    if (on) return null;
    return (
        <p className="qdb-alert qdb-alert-warn" role="status">
            Collecting feature usage is switched off, so the extension and desktop app send nothing new. Turn on{" "}
            <Link href={withQuery(ADMIN_PLANS, { panel: "access" })} className="qdb-link">
                Collect feature usage
            </Link>{" "}
            in Access &amp; sign-in.
        </p>
    );
}

export function featureItems(figures: FeatureFigure[], by: "time" | "uses", limit = 15) {
    return figures
        .filter(f => (by === "time" ? f.totalMs > 0 : f.uses > 0))
        .slice(0, limit)
        .map(f => ({
            name: f.label,
            value: by === "time" ? f.totalMs : f.uses,
            hint:
                by === "time"
                    ? `${count(f.uses, "visit", "visits")} · ${count(f.members, "member", "members")}`
                    : `${count(f.members, "member", "members")} · last ${formatRelative(f.lastAt)}`,
        }));
}

/** One app run: every tool opened (and how long it stayed in front), action and command, in order. */
export function SessionTimeline({ session: s, open }: { session: TimelineSession; open: boolean }) {
    const app = [CLIENT_LABELS[s.client] ?? s.client, s.appVersion, s.os ? (OS_LABELS[s.os] ?? s.os) : null].filter(Boolean).join(" · ");
    return (
        <details className="qdb-usage-session" open={open}>
            <summary>
                <span className="qdb-cell-main">{formatDateTime(s.startedAt)}</span>
                <span className="qdb-cell-sub">
                    {app} · {formatPlace(s.country, s.region, s.city)}
                </span>
                <span className="qdb-usage-session-figs">
                    <Badge tone="teal">{formatDuration(s.activeMs)}</Badge>
                    <Badge tone="slate" plain>
                        {count(s.eventCount, "step", "steps")}
                    </Badge>
                </span>
            </summary>
            {s.steps.length ? (
                <ol className="qdb-usage-steps">
                    {s.steps.map((step, i) => (
                        <li key={`${i}-${step.at}`} data-kind={step.kind}>
                            <time dateTime={step.at} className="qdb-mono">
                                {TIME_FMT.format(new Date(step.at))}
                            </time>
                            <Badge tone={KIND_TONES[step.kind] ?? "slate"} plain>
                                {usageKindLabel(step.kind)}
                            </Badge>
                            <span className="qdb-usage-step-name">
                                {step.kind === "tool" ? "Opened " : step.kind === "action" ? "Ran " : ""}
                                <strong>{step.label}</strong>
                            </span>
                            {step.ms !== null && <span className="qdb-usage-step-ms">stayed {formatDuration(step.ms)}</span>}
                        </li>
                    ))}
                </ol>
            ) : (
                <p className="qdb-hint">This session reported no steps.</p>
            )}
            <p className="qdb-hint">
                Started {formatDateTime(s.startedAt)} · last step {formatDateTime(s.lastAt)}
            </p>
        </details>
    );
}

/** DB-IP's licence (CC BY 4.0) asks for this link wherever its results are shown. */
export function GeoAttribution() {
    return (
        <p className="qdb-hint qdb-geo-credit">
            Places are approximate: from the host&apos;s location headers or the address.{" "}
            <a href="https://db-ip.com" className="qdb-link" target="_blank" rel="noopener noreferrer">
                IP Geolocation by DB-IP
            </a>
        </p>
    );
}
