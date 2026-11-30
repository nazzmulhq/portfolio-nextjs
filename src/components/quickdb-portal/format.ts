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

export function formatInterval(interval: string): string {
    return interval === "year" ? "year" : "month";
}

export function formatStorage(mb: number): string {
    if (mb >= 1024) {
        const gb = mb / 1024;
        return `${Number.isInteger(gb) ? gb : gb.toFixed(1)} GB`;
    }
    return `${mb} MB`;
}

export function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** "csrf_failed" → "Csrf failed" for codes without a curated message. */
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
