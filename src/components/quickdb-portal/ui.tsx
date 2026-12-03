import Link from "next/link";
import type { ReactNode } from "react";
import { humanize, statusTone } from "./format";

export function PageHeader({
    title,
    description,
    actions,
    crumbs,
    eyebrow,
}: {
    title: string;
    description?: ReactNode;
    actions?: ReactNode;
    crumbs?: { href: string; label: string }[];
    eyebrow?: string;
}) {
    return (
        <header className={`qdb-page-head${eyebrow ? " qdb-page-head-admin" : ""}`}>
            <div>
                {crumbs && crumbs.length > 0 && (
                    <nav className="qdb-crumbs" aria-label="Breadcrumb">
                        {crumbs.map(c => (
                            <span key={c.href}>
                                <Link href={c.href}>{c.label}</Link>
                            </span>
                        ))}
                    </nav>
                )}
                {eyebrow && <span className="qdb-page-eyebrow">{eyebrow}</span>}
                <h1 className="qdb-h1">{title}</h1>
                {description && <p className="qdb-lede">{description}</p>}
            </div>
            {actions && <div className="qdb-btn-row">{actions}</div>}
        </header>
    );
}

export function Panel({
    title,
    description,
    actions,
    children,
    footer,
    flush = false,
    tone,
    id,
}: {
    title?: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
    children: ReactNode;
    footer?: ReactNode;
    flush?: boolean;
    tone?: "danger";
    id?: string;
}) {
    return (
        <section className={`qdb-panel${tone === "danger" ? " qdb-panel-danger" : ""}`} id={id}>
            {(title || actions) && (
                <div className="qdb-panel-head">
                    <div>
                        {title && <h2 className="qdb-h2">{title}</h2>}
                        {description && <p className="qdb-lede">{description}</p>}
                    </div>
                    {actions && <div className="qdb-btn-row">{actions}</div>}
                </div>
            )}
            <div className={flush ? "qdb-panel-flush" : "qdb-panel-body"}>{children}</div>
            {footer && <div className="qdb-panel-foot">{footer}</div>}
        </section>
    );
}

export function Readout({ children, label }: { children: ReactNode; label: string }) {
    return (
        <section className="qdb-readout" aria-label={label}>
            {children}
        </section>
    );
}

export function ReadoutCell({
    label,
    value,
    unit,
    note,
    meter,
}: {
    label: string;
    value: ReactNode;
    unit?: string;
    note?: ReactNode;
    meter?: { value: number; max: number };
}) {
    return (
        <div className="qdb-readout-cell">
            <span className="qdb-readout-label">{label}</span>
            <span className="qdb-readout-value">
                {value}
                {unit && <small> {unit}</small>}
            </span>
            {meter && <UsageMeter value={meter.value} max={meter.max} label={label} />}
            {note && <span className="qdb-readout-note">{note}</span>}
        </div>
    );
}

export function UsageMeter({ value, max, label }: { value: number; max: number; label: string }) {
    const safeMax = Math.max(1, max);
    return (
        <meter
            className="qdb-meter"
            min={0}
            max={safeMax}
            low={safeMax * 0.75}
            high={safeMax * 0.9}
            optimum={0}
            value={Math.min(value, safeMax)}
            aria-label={`${label}: ${value} of ${max}`}
        />
    );
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
    return <span className={`qdb-badge qdb-badge-${statusTone(status)}`}>{label ?? humanize(status)}</span>;
}

export function Badge({
    tone = "slate",
    children,
    plain = false,
}: {
    tone?: "green" | "amber" | "red" | "sky" | "slate";
    children: ReactNode;
    plain?: boolean;
}) {
    return <span className={`qdb-badge qdb-badge-${tone}${plain ? " qdb-badge-plain" : ""}`}>{children}</span>;
}

export function Field({
    label,
    htmlFor,
    hint,
    children,
    className,
}: {
    label: string;
    htmlFor: string;
    hint?: ReactNode;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={`qdb-field${className ? ` ${className}` : ""}`}>
            <label htmlFor={htmlFor} className="qdb-label">
                {label}
            </label>
            {children}
            {hint && <span className="qdb-hint">{hint}</span>}
        </div>
    );
}

export function Switch({
    name,
    title,
    description,
    defaultChecked,
}: {
    name: string;
    title: string;
    description?: ReactNode;
    defaultChecked?: boolean;
}) {
    return (
        <label className="qdb-switch">
            <span className="qdb-switch-text">
                <span className="qdb-switch-title">{title}</span>
                {description && <span className="qdb-hint">{description}</span>}
            </span>
            <input type="checkbox" role="switch" name={name} defaultChecked={defaultChecked} />
        </label>
    );
}

export function CsrfInput({ token }: { token: string }) {
    return <input type="hidden" name="csrf_token" value={token} />;
}

export function EmptyRow({ colSpan, title, children }: { colSpan: number; title: string; children?: ReactNode }) {
    return (
        <tr>
            <td colSpan={colSpan}>
                <div className="qdb-empty">
                    <strong>{title}</strong>
                    {children && <span>{children}</span>}
                </div>
            </td>
        </tr>
    );
}

export function FilterChips({
    items,
}: {
    items: { href: string; label: string; active: boolean }[];
}) {
    return (
        <nav className="qdb-chips" aria-label="Filter">
            {items.map(item => (
                <Link
                    key={item.href}
                    href={item.href}
                    className="qdb-chip"
                    aria-current={item.active ? "true" : undefined}
                    scroll={false}
                >
                    {item.label}
                </Link>
            ))}
        </nav>
    );
}

/** Builds a query string, dropping empty values. */
export function withQuery(path: string, params: Record<string, string | number | undefined | null>): string {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    }
    const s = qs.toString();
    return s ? `${path}?${s}` : path;
}
