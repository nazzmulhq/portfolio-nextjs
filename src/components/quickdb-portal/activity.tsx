import Link from "next/link";
import type { ReactNode } from "react";
import type { ActivityQuery, DailyCount } from "@src/lib/qdb/services/activityService";
import { ACTIVITY_PAGE_SIZE, ACTIVITY_RANGES } from "@src/lib/qdb/services/activityService";
import { parseJsonCol } from "@src/lib/qdb/services/types";
import { formatDate, formatDateTime, formatNumber, formatRelative } from "./format";
import { GitHubMark, GoogleMark, Icon } from "./icons";
import { withQuery } from "./ui";

/**
 * Shared pieces of the three Activity pages (Audit logs, Sign-in history,
 * Security events). All server-rendered: filters are links and GET forms, the
 * chart is SVG attributes, row details are a native <details>.
 */

type QueryValues = Record<string, string | number | null | undefined>;

/** The page's filters as URL params, with `overrides` applied and the page reset unless given. */
export function activityHref(base: string, q: ActivityQuery, overrides: QueryValues = {}): string {
    return withQuery(base, {
        range: q.range === "30d" ? undefined : q.range,
        q: q.q,
        category: q.category,
        status: q.status,
        surface: q.surface,
        severity: q.severity,
        page: undefined,
        ...overrides,
    });
}

/** Search box plus the time-range switch; hidden inputs keep the other filters. */
export function ActivityToolbar({
    base,
    query,
    placeholder,
    children,
}: {
    base: string;
    query: ActivityQuery;
    placeholder: string;
    children?: ReactNode;
}) {
    const keep: Record<string, string | null> = {
        range: query.range === "30d" ? null : query.range,
        category: query.category,
        status: query.status,
        surface: query.surface,
        severity: query.severity,
    };
    return (
        <div className="qdb-logbar">
            <div className="qdb-logbar-row">
                <form method="get" action={base} className="qdb-search qdb-logbar-search" role="search">
                    <Icon name="search" />
                    {Object.entries(keep).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
                    <input
                        className="qdb-input"
                        type="search"
                        name="q"
                        defaultValue={query.q}
                        placeholder={placeholder}
                        aria-label={placeholder}
                    />
                </form>
                <nav className="qdb-seg" aria-label="Time range">
                    {ACTIVITY_RANGES.map(r => (
                        <Link
                            key={r.id}
                            href={activityHref(base, query, { range: r.id === "30d" ? undefined : r.id })}
                            aria-current={query.range === r.id ? "true" : undefined}
                            scroll={false}
                        >
                            {r.label}
                        </Link>
                    ))}
                </nav>
            </div>
            {children && <div className="qdb-logbar-row">{children}</div>}
        </div>
    );
}

/** A labelled group of filter chips; the active one links back to "all". */
export function ChipGroup({
    label,
    items,
}: {
    label: string;
    items: { href: string; label: ReactNode; active: boolean; tone?: string }[];
}) {
    return (
        <nav className="qdb-chipgroup" aria-label={label}>
            <span className="qdb-chipgroup-label">{label}</span>
            <span className="qdb-chips">
                {items.map(item => (
                    <Link
                        key={item.href}
                        href={item.href}
                        className="qdb-chip"
                        data-tone={item.tone}
                        aria-current={item.active ? "true" : undefined}
                        scroll={false}
                    >
                        {item.label}
                    </Link>
                ))}
            </span>
        </nav>
    );
}

/** 14 daily bars; the `alert` share of each bar is drawn in the warning colour. */
export function ActivityChart({
    data,
    label,
    alertLabel,
    totalLabel = "Total",
}: {
    data: DailyCount[];
    label: string;
    alertLabel: string;
    totalLabel?: string;
}) {
    const W = 560;
    const H = 96;
    const gap = 6;
    const bw = (W - gap * (data.length - 1)) / data.length;
    const max = Math.max(1, ...data.map(d => d.total));
    const sum = data.reduce((n, d) => n + d.total, 0);
    const alerts = data.reduce((n, d) => n + d.alert, 0);
    const bars = data.map((d, i) => {
        const x = i * (bw + gap);
        const h = d.total ? Math.max(3, (d.total / max) * (H - 4)) : 0;
        const ah = d.total ? (d.alert / d.total) * h : 0;
        return { d, x, h, ah };
    });
    return (
        <figure className="qdb-logchart">
            <figcaption className="qdb-logchart-head">
                <span className="qdb-eyebrow">{label}</span>
                <span className="qdb-logchart-legend">
                    <span>
                        <i className="qdb-dot qdb-dot-base" /> {totalLabel} {formatNumber(sum)}
                    </span>
                    <span>
                        <i className="qdb-dot qdb-dot-alert" /> {alertLabel} {formatNumber(alerts)}
                    </span>
                </span>
            </figcaption>
            <svg
                viewBox={`0 0 ${W} ${H}`}
                className="qdb-logchart-svg"
                role="img"
                aria-label={`${label}: ${formatNumber(sum)} in the last ${data.length} days, ${formatNumber(alerts)} ${alertLabel.toLowerCase()}`}
                preserveAspectRatio="none"
            >
                <line x1={0} x2={W} y1={H} y2={H} className="qdb-logchart-axis" />
                {bars.map(({ d, x, h, ah }) => (
                    <g key={d.day}>
                        <title>{`${formatDate(`${d.day}T00:00:00Z`)}: ${d.total} (${d.alert} ${alertLabel.toLowerCase()})`}</title>
                        <rect x={x} y={0} width={bw} height={H} className="qdb-logchart-hit" />
                        {h > 0 && <rect x={x} y={H - h} width={bw} height={h - ah} rx={2} className="qdb-logchart-bar" />}
                        {ah > 0 && <rect x={x} y={H - ah} width={bw} height={ah} rx={2} className="qdb-logchart-alert" />}
                    </g>
                ))}
            </svg>
            <div className="qdb-logchart-ticks" aria-hidden="true">
                <span>{formatDate(`${data[0]?.day}T00:00:00Z`)}</span>
                <span>Today</span>
            </div>
        </figure>
    );
}

/** "5 min ago" with the exact UTC time under it. */
export function WhenCell({ value }: { value: Date | string }) {
    return (
        <>
            <time className="qdb-cell-main" dateTime={new Date(value).toISOString()} title={formatDateTime(value)}>
                {formatRelative(value)}
            </time>
            <span className="qdb-cell-sub">{formatDateTime(value)}</span>
        </>
    );
}

/** JSON column as a key/value list inside a native disclosure; nothing when it's empty. */
export function DetailsDisclosure({ raw, extra }: { raw: unknown; extra?: Record<string, string | null | undefined> }) {
    const data = parseJsonCol<Record<string, unknown>>(raw, {});
    const entries: [string, string][] = [
        ...Object.entries(extra ?? {}).filter((e): e is [string, string] => Boolean(e[1])),
        ...Object.entries(data).map(([k, v]): [string, string] => [k, typeof v === "object" && v !== null ? JSON.stringify(v) : String(v)]),
    ];
    if (entries.length === 0) return null;
    return (
        <details className="qdb-logdetails">
            <summary>
                <Icon name="chevron" />
                {entries.length} detail{entries.length === 1 ? "" : "s"}
            </summary>
            <dl>
                {entries.map(([k, v]) => (
                    <div key={k}>
                        <dt>{k.replace(/_/g, " ")}</dt>
                        <dd>{v}</dd>
                    </div>
                ))}
            </dl>
        </details>
    );
}

/** "Chrome on macOS", "VS Code on Windows", or the first words of an unknown agent. */
export function describeAgent(ua: string | null | undefined): string | null {
    if (!ua) return null;
    const os = /Windows/.test(ua)
        ? "Windows"
        : /iPhone|iPad/.test(ua)
          ? "iOS"
          : /Android/.test(ua)
            ? "Android"
            : /Mac OS X|Macintosh/.test(ua)
              ? "macOS"
              : /Linux/.test(ua)
                ? "Linux"
                : null;
    const app = /Code\/|VSCode|vscode/i.test(ua)
        ? "VS Code"
        : /Edg\//.test(ua)
          ? "Edge"
          : /Firefox\//.test(ua)
            ? "Firefox"
            : /Chrome\//.test(ua)
              ? "Chrome"
              : /Safari\//.test(ua)
                ? "Safari"
                : /curl|python|node|axios|undici/i.test(ua)
                  ? "Script"
                  : null;
    if (app && os) return `${app} on ${os}`;
    return app ?? os ?? ua.slice(0, 40);
}

const PROVIDERS: Record<string, { label: string; mark: ReactNode }> = {
    email_magic_link: { label: "Email link", mark: <Icon name="mail" /> },
    google: { label: "Google", mark: <GoogleMark /> },
    github: { label: "GitHub", mark: <GitHubMark /> },
    google_dev: { label: "Google (dev)", mark: <GoogleMark /> },
    github_dev: { label: "GitHub (dev)", mark: <GitHubMark /> },
    vscode_pkce: { label: "VS Code", mark: <Icon name="monitor" /> },
};

export function ProviderLabel({ provider }: { provider: string }) {
    const p = PROVIDERS[provider] ?? { label: provider, mark: <Icon name="key" /> };
    return (
        <span className="qdb-logprov">
            <span className="qdb-logprov-mark">{p.mark}</span>
            {p.label}
        </span>
    );
}

export function ActivityPager({
    base,
    query,
    page,
    pageCount,
    total,
    noun,
}: {
    base: string;
    query: ActivityQuery;
    page: number;
    pageCount: number;
    total: number;
    noun: string;
}) {
    if (total === 0) return null;
    const from = (page - 1) * ACTIVITY_PAGE_SIZE + 1;
    const to = Math.min(total, page * ACTIVITY_PAGE_SIZE);
    return (
        <nav className="qdb-pager" aria-label="Pages">
            <span>
                {formatNumber(from)}–{formatNumber(to)} of {formatNumber(total)} {noun}
            </span>
            {pageCount > 1 && (
                <span className="qdb-btn-row">
                    {page > 1 && (
                        <Link href={activityHref(base, query, { page: page - 1 })} className="qdb-btn qdb-btn-secondary qdb-btn-sm">
                            Newer
                        </Link>
                    )}
                    {page < pageCount && (
                        <Link href={activityHref(base, query, { page: page + 1 })} className="qdb-btn qdb-btn-secondary qdb-btn-sm">
                            Older
                        </Link>
                    )}
                </span>
            )}
        </nav>
    );
}

/** Empty state that says whether filters are hiding rows. */
export function ActivityEmpty({ filtered, base, children }: { filtered: boolean; base: string; children: ReactNode }) {
    return (
        <div className="qdb-logempty">
            <Icon name={filtered ? "search" : "clock"} />
            <strong>{filtered ? "Nothing matches these filters" : "Nothing recorded yet"}</strong>
            <span>{filtered ? "Try a wider time range or clear the search." : children}</span>
            {filtered && (
                <Link href={base} className="qdb-btn qdb-btn-secondary qdb-btn-sm">
                    Clear filters
                </Link>
            )}
        </div>
    );
}
