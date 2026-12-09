import Link from "next/link";
import type { ReactNode } from "react";
import { humanize, statusTone } from "./format";
import { Icon, type IconName } from "./icons";

/** Title with inline badges and description on the left, page actions on the right. */
export function PageHeader({
    title,
    badges,
    description,
    actions,
    flat = false,
}: {
    title: ReactNode;
    badges?: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
    flat?: boolean;
}) {
    return (
        <header className={`qdb-page-head${flat ? " qdb-page-head-flat" : ""}`}>
            <div>
                <div className="qdb-title-row">
                    <h1 className="qdb-h1">{title}</h1>
                    {badges}
                </div>
                {description && <p className="qdb-lede">{description}</p>}
            </div>
            {actions && <div className="qdb-head-actions">{actions}</div>}
        </header>
    );
}

export function Card({
    title,
    description,
    actions,
    icon,
    children,
    flush = false,
    tone,
    id,
    className,
}: {
    title?: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
    icon?: IconName;
    children: ReactNode;
    flush?: boolean;
    tone?: "danger";
    id?: string;
    className?: string;
}) {
    const classes = ["qdb-card"];
    if (flush) classes.push("qdb-card-flush");
    if (tone === "danger") classes.push("qdb-card-danger");
    if (className) classes.push(className);
    return (
        <section className={classes.join(" ")} id={id}>
            {(title || actions || icon) && (
                <div className="qdb-card-head">
                    <div>
                        {title && <h2 className="qdb-h2">{title}</h2>}
                        {description && <p className="qdb-lede qdb-small">{description}</p>}
                    </div>
                    {actions ? <div className="qdb-btn-row">{actions}</div> : icon && <Icon name={icon} />}
                </div>
            )}
            {children}
        </section>
    );
}

export function Kpi({
    label,
    value,
    side,
    sideAccent = false,
    note,
}: {
    label: string;
    value: ReactNode;
    side?: ReactNode;
    sideAccent?: boolean;
    note?: ReactNode;
}) {
    return (
        <div className="qdb-kpi">
            <span className="qdb-eyebrow">{label}</span>
            <div className="qdb-kpi-row">
                <span className="qdb-kpi-value">{value}</span>
                {side && <span className={`qdb-kpi-side${sideAccent ? " qdb-kpi-side-accent" : ""}`}>{side}</span>}
            </div>
            {note && <span className="qdb-kpi-note">{note}</span>}
        </div>
    );
}

/**
 * A capacity meter turns amber near the limit and red at it. `included` meters
 * (how much of the product a plan unlocks) stay green however full they are.
 */
export function UsageMeter({
    value,
    max,
    label,
    included = false,
}: {
    value: number;
    max: number;
    label: string;
    included?: boolean;
}) {
    const safeMax = Math.max(1, max);
    return (
        <meter
            className="qdb-meter"
            min={0}
            max={safeMax}
            low={included ? 0 : safeMax * 0.75}
            high={included ? safeMax : safeMax * 0.9}
            optimum={included ? safeMax : 0}
            value={Math.min(value, safeMax)}
            aria-label={`${label}: ${value} of ${max}`}
        />
    );
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
    return <span className={`qdb-badge qdb-badge-${statusTone(status)}`}>{label ?? humanize(status)}</span>;
}

export type BadgeTone = "green" | "amber" | "red" | "sky" | "slate" | "teal";

export function Badge({
    tone = "slate",
    children,
    plain = false,
    className,
}: {
    tone?: BadgeTone;
    children: ReactNode;
    plain?: boolean;
    className?: string;
}) {
    return (
        <span className={`qdb-badge qdb-badge-${tone}${plain ? " qdb-badge-plain" : ""}${className ? ` ${className}` : ""}`}>
            {children}
        </span>
    );
}

/** Mono chip for plan codes, counts and versions. */
export function Tag({ children, tone }: { children: ReactNode; tone?: "ok" | "warn" }) {
    return <span className={`qdb-tag${tone ? ` qdb-tag-${tone}` : ""}`}>{children}</span>;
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

/** A setting row: title and description, with a toggle switch on the right. */
export function Switch({
    name,
    title,
    description,
    defaultChecked,
    disabled,
}: {
    name: string;
    title: string;
    description?: ReactNode;
    defaultChecked?: boolean;
    disabled?: boolean;
}) {
    return (
        <label className="qdb-switch">
            <span className="qdb-switch-text">
                <span className="qdb-switch-title">{title}</span>
                {description && <span className="qdb-hint">{description}</span>}
            </span>
            <input
                type="checkbox"
                role="switch"
                className="qdb-toggle"
                name={name}
                defaultChecked={defaultChecked}
                disabled={disabled}
            />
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
    label = "Filter",
}: {
    items: { href: string; label: string; active: boolean }[];
    label?: string;
}) {
    return (
        <nav className="qdb-chips" aria-label={label}>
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

export function SearchForm({
    action,
    name = "q",
    defaultValue,
    placeholder,
    hidden,
}: {
    action: string;
    name?: string;
    defaultValue?: string;
    placeholder: string;
    hidden?: Record<string, string | undefined>;
}) {
    return (
        <form method="get" action={action} className="qdb-search" role="search">
            <Icon name="search" />
            {Object.entries(hidden ?? {}).map(([k, v]) =>
                v ? <input key={k} type="hidden" name={k} value={v} /> : null,
            )}
            <input
                className="qdb-input"
                type="search"
                name={name}
                defaultValue={defaultValue}
                placeholder={placeholder}
                aria-label={placeholder}
            />
        </form>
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
