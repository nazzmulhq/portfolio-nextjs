const DATE_FMT = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const DATETIME_FMT = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
});
const NUMBER_FMT = new Intl.NumberFormat("en");

export function formatDate(value: Date | string | null | undefined): string {
    if (!value) return "—";
    const d = value instanceof Date ? value : new Date(value);
    return Number.isNaN(d.getTime()) ? "—" : DATE_FMT.format(d);
}

export function formatDateTime(value: Date | string | null | undefined): string {
    if (!value) return "—";
    const d = value instanceof Date ? value : new Date(value);
    return Number.isNaN(d.getTime()) ? "—" : `${DATETIME_FMT.format(d)} UTC`;
}

export function formatRelative(value: Date | string | null | undefined, now = Date.now()): string {
    if (!value) return "—";
    const d = value instanceof Date ? value : new Date(value);
    const diff = Math.round((now - d.getTime()) / 1000);
    if (Number.isNaN(diff)) return "—";
    if (diff < 60) return "just now";
    if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
    if (diff < 86_400) return `${Math.floor(diff / 3600)} h ago`;
    if (diff < 86_400 * 30) return `${Math.floor(diff / 86_400)} d ago`;
    return formatDate(d);
}

export function formatNumber(value: number): string {
    return NUMBER_FMT.format(value);
}

export function formatMoney(cents: number, currency = "usd"): string {
    const code = currency.toUpperCase();
    try {
        return new Intl.NumberFormat("en", {
            style: "currency",
            currency: code,
            minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
        }).format(cents / 100);
    } catch {
        return `${(cents / 100).toFixed(2)} ${code}`;
    }
}

/** A gate's UTC instant as the admin form shows it: "2026-01-01 09:30 UTC". */
export function gateTime(iso: string): string {
    return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

/** A plan tool's availability gate in a few words, e.g. "from 2026-01-01 09:30 UTC · v1.4.0+". */
export function gateSummary(f?: { availableFrom: string | null; availableUntil: string | null; minVersion: string | null }) {
    const parts: string[] = [];
    if (f?.availableFrom) parts.push(`from ${gateTime(f.availableFrom)}`);
    if (f?.availableUntil) parts.push(`until ${gateTime(f.availableUntil)}`);
    if (f?.minVersion) parts.push(`v${f.minVersion}+`);
    return parts.join(" · ");
}

/** "csrf_failed" → "Csrf failed" for codes without a curated message. */
/** A name lowercased to sit mid-sentence; acronyms ("AI agent writes") stay as they are. */
export function lowerFirst(name: string): string {
    return /^[A-Z]{2}/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1);
}

export function humanize(code: string): string {
    const text = code.replace(/[_-]+/g, " ").trim();
    return text.charAt(0).toUpperCase() + text.slice(1);
}

export function initials(nameOrEmail: string): string {
    const parts = nameOrEmail.split(/[\s@.]+/).filter(Boolean);
    return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

export function statusTone(status: string): "green" | "amber" | "red" | "sky" | "slate" {
    switch (status) {
        case "active":
        case "success":
        case "completed":
        case "verified":
        case "paid":
            return "green";
        case "trialing":
            return "sky";
        case "past_due":
        case "pending":
        case "unpaid":
        case "medium":
            return "amber";
        case "canceled":
        case "expired":
        case "revoked":
        case "failed":
        case "suspended":
        case "high":
        case "critical":
            return "red";
        default:
            return "slate";
    }
}
