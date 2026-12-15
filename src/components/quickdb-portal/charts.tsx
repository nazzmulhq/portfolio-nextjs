import type { ReactNode } from "react";
import { formatNumber } from "./format";

/**
 * Server-rendered SVG charts for the admin dashboard. The portal CSP allows no
 * inline styles, so geometry is SVG attributes and every colour is a class
 * (`qdb-c-*` series, `qdb-heat-*` intensity) defined in portal.css. Hovering a
 * bar or point shows a native tooltip from its <title>. Charts with text use
 * the default `meet` aspect ratio so labels never stretch.
 */

export type Tone = "1" | "2" | "3" | "4" | "5" | "6" | "ok" | "warn" | "bad" | "muted";

export interface ChartBucket {
    key: string;
    label: string;
    title: string;
}

const TICKS = 4;

/** Axis top for `value` split into TICKS steps of a "nice" size (1, 2, 2.5, 5 × 10ⁿ). */
function niceMax(value: number, minStep = 1): number {
    if (value <= 0) return TICKS * minStep;
    const raw = Math.max(minStep, value / TICKS);
    const exp = Math.pow(10, Math.floor(Math.log10(raw)));
    for (const m of [1, 2, 2.5, 5, 10]) {
        if (raw <= m * exp) return m * exp * TICKS;
    }
    return 10 * exp * TICKS;
}

export function compact(value: number): string {
    const abs = Math.abs(value);
    if (abs >= 1_000_000) return `${+(value / 1_000_000).toFixed(1)}M`;
    if (abs >= 10_000) return `${Math.round(value / 1000)}k`;
    if (abs >= 1000) return `${+(value / 1000).toFixed(1)}k`;
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** Which x labels to print so they never collide (about eight across). */
function labelEvery(count: number): number {
    return Math.max(1, Math.ceil(count / 8));
}

export interface BarSeries {
    name: string;
    tone: Tone;
    values: number[];
}

export interface LineSeries {
    name: string;
    tone: Tone;
    values: number[];
    /** Draw on its own right-hand axis. */
    rightAxis?: boolean;
    /** Fill the area under the line. */
    area?: boolean;
    dashed?: boolean;
}

const H = 260;
const PAD = { top: 14, right: 46, bottom: 30, left: 46 };

/**
 * Stacked bars and/or lines over time buckets, with a left axis, an optional
 * right axis for lines, gridlines and one tooltip per bucket.
 */
export function TimeChart({
    buckets,
    bars = [],
    lines = [],
    format = compact,
    rightFormat = compact,
    label,
    negativeBars = [],
    wide = false,
    minStep = 1,
}: {
    buckets: ChartBucket[];
    bars?: BarSeries[];
    lines?: LineSeries[];
    format?: (v: number) => string;
    rightFormat?: (v: number) => string;
    label: string;
    /** Bars drawn downward from zero (e.g. churn), sharing the left axis. */
    negativeBars?: BarSeries[];
    /** A full-width card: a wider canvas so text keeps its size. */
    wide?: boolean;
    /** Smallest axis step (e.g. 100 cents, so money axes step in whole units). */
    minStep?: number;
}) {
    const W = wide ? 1100 : 720;
    const n = buckets.length;
    const plotW = W - PAD.left - PAD.right;
    const plotH = H - PAD.top - PAD.bottom;
    const slot = plotW / Math.max(1, n);
    const barW = Math.max(2, Math.min(36, slot * 0.66));

    const leftLines = lines.filter(l => !l.rightAxis);
    const rightLines = lines.filter(l => l.rightAxis);
    const stackTop = buckets.map((_, i) => bars.reduce((s, b) => s + (b.values[i] ?? 0), 0));
    const stackBottom = buckets.map((_, i) => negativeBars.reduce((s, b) => s + (b.values[i] ?? 0), 0));
    const posMax = Math.max(0, ...stackTop, ...leftLines.flatMap(l => l.values));
    const negMax = Math.max(0, ...stackBottom, ...leftLines.flatMap(l => l.values.map(v => -v)));
    // With bars below zero, one step size serves both sides so gridlines line up.
    const step = negativeBars.length ? niceMax(Math.max(posMax, negMax) / 2, minStep) / TICKS : niceMax(posMax, minStep) / TICKS;
    const upSteps = negativeBars.length ? Math.max(1, Math.ceil(posMax / step)) : TICKS;
    const downSteps = negativeBars.length ? Math.max(1, Math.ceil(negMax / step)) : 0;
    const leftMax = step * upSteps;
    const leftMin = -step * downSteps;
    const rightMax = niceMax(Math.max(0, ...rightLines.flatMap(l => l.values)), minStep);
    const hasRight = rightLines.length > 0;

    const yL = (v: number) => PAD.top + plotH - ((v - leftMin) / (leftMax - leftMin)) * plotH;
    const yR = (v: number) => PAD.top + plotH - (v / rightMax) * plotH;
    const cx = (i: number) => PAD.left + slot * i + slot / 2;
    const zeroY = yL(0);

    const gridValues = Array.from({ length: upSteps + downSteps + 1 }, (_, k) => leftMin + step * k);
    const every = labelEvery(n);

    const linePath = (values: number[], y: (v: number) => string | number) =>
        values.map((v, i) => `${i ? "L" : "M"}${cx(i).toFixed(1)},${Number(y(v)).toFixed(1)}`).join("");

    const allSeries = [...bars, ...negativeBars, ...lines];

    return (
        <figure className="qdb-chart">
            <svg viewBox={`0 0 ${W} ${H}`} className="qdb-chart-svg" role="img" aria-label={label}>
                {gridValues.map(v => (
                    <g key={`g${v}`}>
                        <line
                            x1={PAD.left}
                            x2={W - PAD.right}
                            y1={yL(v)}
                            y2={yL(v)}
                            className={v === 0 ? "qdb-chart-zero" : "qdb-chart-grid"}
                        />
                        <text x={PAD.left - 8} y={yL(v) + 4} textAnchor="end" className="qdb-chart-tick">
                            {format(v)}
                        </text>
                    </g>
                ))}
                {hasRight &&
                    Array.from({ length: TICKS + 1 }, (_, k) => k).map(k => {
                            const v = (rightMax * k) / TICKS;
                            return (
                                <text
                                    key={`r${k}`}
                                    x={W - PAD.right + 8}
                                    y={yR(v) + 4}
                                    className="qdb-chart-tick"
                                >
                                    {rightFormat(v)}
                                </text>
                            );
                        })}

                {buckets.map((b, i) =>
                    (n - 1 - i) % every === 0 ? (
                        <text key={b.key} x={cx(i)} y={H - 8} textAnchor="middle" className="qdb-chart-tick">
                            {b.label}
                        </text>
                    ) : null,
                )}

                {/* Area fills sit under the bars. */}
                {lines
                    .filter(l => l.area)
                    .map(l => {
                        const y = l.rightAxis ? yR : yL;
                        const base = l.rightAxis ? yR(0) : zeroY;
                        const d = `${linePath(l.values, y)}L${cx(n - 1).toFixed(1)},${base}L${cx(0).toFixed(1)},${base}Z`;
                        return <path key={`a${l.name}`} d={d} className={`qdb-chart-area qdb-c-${l.tone}`} />;
                    })}

                {buckets.map((b, i) => {
                    let top = zeroY;
                    let bottom = zeroY;
                    return (
                        <g key={`b${b.key}`}>
                            {bars.map(s => {
                                const v = s.values[i] ?? 0;
                                if (v <= 0) return null;
                                const h = zeroY - yL(v);
                                top -= h;
                                return (
                                    <rect
                                        key={s.name}
                                        x={cx(i) - barW / 2}
                                        y={top}
                                        width={barW}
                                        height={Math.max(1, h)}
                                        rx={2}
                                        className={`qdb-chart-bar qdb-c-${s.tone}`}
                                    />
                                );
                            })}
                            {negativeBars.map(s => {
                                const v = s.values[i] ?? 0;
                                if (v <= 0) return null;
                                const h = yL(-v) - zeroY;
                                const y = bottom;
                                bottom += h;
                                return (
                                    <rect
                                        key={s.name}
                                        x={cx(i) - barW / 2}
                                        y={y}
                                        width={barW}
                                        height={Math.max(1, h)}
                                        rx={2}
                                        className={`qdb-chart-bar qdb-c-${s.tone}`}
                                    />
                                );
                            })}
                        </g>
                    );
                })}

                {lines.map(l => (
                    <path
                        key={`l${l.name}`}
                        d={linePath(l.values, l.rightAxis ? yR : yL)}
                        className={`qdb-chart-line qdb-c-${l.tone}${l.dashed ? " qdb-chart-dashed" : ""}`}
                    />
                ))}
                {n <= 40 &&
                    lines.map(l =>
                        l.values.map((v, i) => (
                            <circle
                                key={`p${l.name}${i}`}
                                cx={cx(i)}
                                cy={(l.rightAxis ? yR : yL)(v)}
                                r={2.6}
                                className={`qdb-chart-point qdb-c-${l.tone}`}
                            />
                        )),
                    )}

                {/* One hover target per bucket with every series in its tooltip. */}
                {buckets.map((b, i) => (
                    <rect
                        key={`h${b.key}`}
                        x={PAD.left + slot * i}
                        y={PAD.top}
                        width={slot}
                        height={plotH}
                        className="qdb-chart-hit"
                    >
                        <title>
                            {[
                                b.title,
                                ...bars.map(s => `${s.name}: ${format(s.values[i] ?? 0)}`),
                                ...negativeBars.map(s => `${s.name}: −${format(s.values[i] ?? 0)}`),
                                ...lines.map(
                                    l => `${l.name}: ${(l.rightAxis ? rightFormat : format)(l.values[i] ?? 0)}`,
                                ),
                            ].join("\n")}
                        </title>
                    </rect>
                ))}
            </svg>
            {allSeries.length > 1 && <Legend items={allSeries.map(s => ({ name: s.name, tone: s.tone }))} />}
        </figure>
    );
}

export function Legend({ items }: { items: { name: string; tone: Tone; value?: ReactNode }[] }) {
    return (
        <figcaption className="qdb-chart-legend">
            {items.map(it => (
                <span key={it.name}>
                    <i className={`qdb-chart-key qdb-c-${it.tone}`} aria-hidden="true" />
                    {it.name}
                    {it.value !== undefined && <b>{it.value}</b>}
                </span>
            ))}
        </figcaption>
    );
}

/** A tiny trend line for KPI tiles; stretches to its box, so it has no text. */
export function Sparkline({ values, tone = "1" }: { values: number[]; tone?: Tone }) {
    if (values.length < 2) return null;
    const w = 100;
    const h = 28;
    const max = Math.max(...values);
    const min = Math.min(...values);
    const span = max - min || 1;
    const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 2 - ((v - min) / span) * (h - 4)]);
    const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`).join("");
    return (
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="qdb-spark" aria-hidden="true">
            <path d={`${d}L${w},${h}L0,${h}Z`} className={`qdb-spark-area qdb-c-${tone}`} />
            <path d={d} className={`qdb-spark-line qdb-c-${tone}`} />
        </svg>
    );
}

export interface Slice {
    name: string;
    value: number;
    tone: Tone;
    note?: string;
}

/** Donut with the total (or a chosen figure) in the middle and a value legend beside it. */
export function Donut({
    slices,
    centerValue,
    centerLabel,
    format = formatNumber,
    label,
}: {
    slices: Slice[];
    centerValue?: ReactNode;
    centerLabel: string;
    format?: (v: number) => string;
    label: string;
}) {
    const total = slices.reduce((s, x) => s + x.value, 0);
    const r = 42;
    const c = 2 * Math.PI * r;
    let offset = 0;
    return (
        <div className="qdb-donut">
            <svg viewBox="0 0 120 120" className="qdb-donut-svg" role="img" aria-label={label}>
                <circle cx={60} cy={60} r={r} className="qdb-donut-track" />
                {total > 0 &&
                    slices
                        .filter(s => s.value > 0)
                        .map(s => {
                            const len = (s.value / total) * c;
                            const gap = slices.filter(x => x.value > 0).length > 1 ? 1.2 : 0;
                            const el = (
                                <circle
                                    key={s.name}
                                    cx={60}
                                    cy={60}
                                    r={r}
                                    className={`qdb-donut-seg qdb-c-${s.tone}`}
                                    strokeDasharray={`${Math.max(0, len - gap)} ${c}`}
                                    strokeDashoffset={-offset}
                                    transform="rotate(-90 60 60)"
                                >
                                    <title>{`${s.name}: ${format(s.value)} (${((s.value / total) * 100).toFixed(1)}%)`}</title>
                                </circle>
                            );
                            offset += len;
                            return el;
                        })}
                <text x={60} y={58} textAnchor="middle" className="qdb-donut-value">
                    {centerValue ?? format(total)}
                </text>
                <text x={60} y={74} textAnchor="middle" className="qdb-donut-label">
                    {centerLabel}
                </text>
            </svg>
            <ul className="qdb-donut-legend">
                {slices.map(s => (
                    <li key={s.name}>
                        <i className={`qdb-chart-key qdb-c-${s.tone}`} aria-hidden="true" />
                        <span className="qdb-donut-name">
                            {s.name}
                            {s.note && <small>{s.note}</small>}
                        </span>
                        <span className="qdb-mono">{format(s.value)}</span>
                        <span className="qdb-donut-pct">{total ? `${Math.round((s.value / total) * 100)}%` : "—"}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** Ranked horizontal bars with a value and share on each row. */
export function BarList({
    items,
    format = formatNumber,
    tone = "1",
    empty = "Nothing yet.",
    stacked = false,
}: {
    items: { name: string; value: number; tone?: Tone; hint?: string }[];
    format?: (v: number) => string;
    tone?: Tone;
    empty?: string;
    /** Put each hint on its own line under the name (long hints in a narrow card). */
    stacked?: boolean;
}) {
    if (!items.length) return <p className="qdb-hint">{empty}</p>;
    const max = Math.max(1, ...items.map(i => i.value));
    const total = items.reduce((s, i) => s + i.value, 0);
    return (
        <ul className={stacked ? "qdb-barlist qdb-barlist-stacked" : "qdb-barlist"}>
            {items.map(it => (
                <li key={it.name}>
                    <div className="qdb-barlist-head">
                        <span className="qdb-barlist-name">
                            {it.name}
                            {it.hint && <small>{it.hint}</small>}
                        </span>
                        <span className="qdb-mono">{format(it.value)}</span>
                        <span className="qdb-barlist-pct">{total ? `${Math.round((it.value / total) * 100)}%` : ""}</span>
                    </div>
                    <svg viewBox="0 0 100 6" preserveAspectRatio="none" className="qdb-barlist-svg" aria-hidden="true">
                        <rect x={0} y={0} width={100} height={6} rx={3} className="qdb-barlist-track" />
                        <rect
                            x={0}
                            y={0}
                            width={Math.max(1, (it.value / max) * 100)}
                            height={6}
                            rx={3}
                            className={`qdb-c-${it.tone ?? tone}`}
                        />
                    </svg>
                </li>
            ))}
        </ul>
    );
}

/** Intensity class 0–5 for a value against the largest one. */
export function heatLevel(value: number, max: number): number {
    if (value <= 0 || max <= 0) return 0;
    return Math.min(5, Math.max(1, Math.ceil((value / max) * 5)));
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Weekday × hour grid (UTC); rows Monday to Sunday. */
export function Heatmap({ grid, label }: { grid: number[][]; label: string }) {
    const cell = 22;
    const gap = 3;
    const left = 36;
    const top = 18;
    const max = Math.max(0, ...grid.flat());
    const w = left + 24 * (cell + gap);
    const h = top + 7 * (cell + gap);
    return (
        <figure className="qdb-chart qdb-heatmap">
            <svg viewBox={`0 0 ${w} ${h}`} className="qdb-chart-svg" role="img" aria-label={label}>
                {[0, 3, 6, 9, 12, 15, 18, 21].map(hr => (
                    <text key={hr} x={left + hr * (cell + gap) + cell / 2} y={12} textAnchor="middle" className="qdb-chart-tick">
                        {String(hr).padStart(2, "0")}
                    </text>
                ))}
                {grid.map((row, d) => (
                    <g key={WEEKDAYS[d]}>
                        <text x={left - 8} y={top + d * (cell + gap) + cell / 2 + 4} textAnchor="end" className="qdb-chart-tick">
                            {WEEKDAYS[d]}
                        </text>
                        {row.map((v, hr) => (
                            <rect
                                key={hr}
                                x={left + hr * (cell + gap)}
                                y={top + d * (cell + gap)}
                                width={cell}
                                height={cell}
                                rx={4}
                                className={`qdb-heat-${heatLevel(v, max)}`}
                            >
                                <title>{`${WEEKDAYS[d]} ${String(hr).padStart(2, "0")}:00–${String(hr).padStart(2, "0")}:59 UTC: ${formatNumber(v)}`}</title>
                            </rect>
                        ))}
                    </g>
                ))}
            </svg>
            <figcaption className="qdb-chart-legend qdb-heat-scale">
                <span>Less</span>
                {[0, 1, 2, 3, 4, 5].map(l => (
                    <i key={l} className={`qdb-heat-key qdb-heat-${l}`} aria-hidden="true" />
                ))}
                <span>More</span>
            </figcaption>
        </figure>
    );
}

/** Steps with bars sized to the first step and the conversion from the step before. */
export function Funnel({ steps }: { steps: { name: string; value: number; hint?: string }[] }) {
    const first = steps[0]?.value ?? 0;
    return (
        <ol className="qdb-funnel">
            {steps.map((s, i) => {
                const prev = i ? steps[i - 1].value : null;
                const share = first ? s.value / first : 0;
                return (
                    <li key={s.name}>
                        <div className="qdb-funnel-head">
                            <span className="qdb-funnel-name">
                                <b>{i + 1}</b> {s.name}
                                {s.hint && <small>{s.hint}</small>}
                            </span>
                            <span className="qdb-mono">{formatNumber(s.value)}</span>
                            <span className="qdb-funnel-pct">{first ? `${Math.round(share * 100)}%` : "—"}</span>
                        </div>
                        <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="qdb-funnel-svg" aria-hidden="true">
                            <rect x={0} y={0} width={100} height={10} rx={3} className="qdb-barlist-track" />
                            <rect x={0} y={0} width={Math.max(0.5, share * 100)} height={10} rx={3} className="qdb-c-1" />
                        </svg>
                        {prev !== null && (
                            <span className="qdb-funnel-step">
                                {prev ? `${Math.round((s.value / prev) * 100)}% of the step before` : "—"}
                            </span>
                        )}
                    </li>
                );
            })}
        </ol>
    );
}

/** Retention triangle: one row per weekly sign-up cohort, one column per week since. */
export function CohortTable({
    cohorts,
}: {
    cohorts: { label: string; size: number; retention: (number | null)[] }[];
}) {
    const weeks = Math.max(0, ...cohorts.map(c => c.retention.length));
    return (
        <div className="qdb-table-wrap">
            <table className="qdb-cohort">
                <thead>
                    <tr>
                        <th scope="col">Cohort</th>
                        <th scope="col">Members</th>
                        {Array.from({ length: weeks }, (_, k) => (
                            <th key={k} scope="col">
                                {k === 0 ? "Week 0" : `+${k}`}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {cohorts.map(c => (
                        <tr key={c.label}>
                            <th scope="row">{c.label}</th>
                            <td className="qdb-mono">{formatNumber(c.size)}</td>
                            {Array.from({ length: weeks }, (_, k) => {
                                const v = c.retention[k];
                                if (v === undefined) return <td key={k} className="qdb-cohort-na" />;
                                if (v === null) return <td key={k} className="qdb-cohort-na">—</td>;
                                return (
                                    <td key={k} className={`qdb-heat-${heatLevel(v, 1)} qdb-cohort-cell`}>
                                        {Math.round(v * 100)}%
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
