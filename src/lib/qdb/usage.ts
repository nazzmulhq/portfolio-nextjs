import { EXTENSION_TOOLS, PLAN_PERMISSIONS } from "./catalog";

/**
 * Feature usage from the extension and desktop app: what they send and how the
 * admin pages name it. Each event is a kind and an id, never content:
 *   tool    — a tool's panel was the one in front for `ms` (a tool id from
 *             `EXTENSION_TOOLS`, or `panel:<view id>` for a panel no plan gates);
 *   action  — an action a plan can lock ran (a `PLAN_PERMISSIONS` id);
 *   command — a QuickDB command ran (`quickdb.<id>`).
 */

export const USAGE_KINDS = ["tool", "action", "command"] as const;
export type UsageKind = (typeof USAGE_KINDS)[number];

/** Sessions and their events older than this are deleted. */
export const USAGE_RETENTION_DAYS = 180;

/** Ids are short machine names; anything else is refused. */
export const USAGE_ID_RE = /^[A-Za-z0-9_.:-]{1,64}$/;

/** A batch may hold events this far in the past (offline time) or ahead (clock skew). */
export const USAGE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const USAGE_MAX_SKEW_MS = 5 * 60 * 1000;

/** One tool visit counts at most this long, so a panel left open overnight doesn't dominate. */
export const USAGE_MAX_VISIT_MS = 4 * 60 * 60 * 1000;

const TOOL_NAMES = new Map(EXTENSION_TOOLS.map(t => [t.key, t.name]));
const ACTION_NAMES = new Map(PLAN_PERMISSIONS.map(p => [p.key, p.name]));

function humanize(id: string): string {
    const words = id
        .replace(/^quickdb\./, "")
        .replace(/^panel:/, "")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/[._:-]+/g, " ")
        .trim();
    return words ? words.charAt(0).toUpperCase() + words.slice(1) : id;
}

/** "Table Viewer", "Delete rows", "Open table" — what an admin reads for an event id. */
export function usageLabel(kind: string, id: string): string {
    if (kind === "tool") return TOOL_NAMES.get(id) ?? humanize(id);
    if (kind === "action") return ACTION_NAMES.get(id) ?? humanize(id);
    return humanize(id);
}

export function usageKindLabel(kind: string): string {
    if (kind === "tool") return "Tool";
    if (kind === "action") return "Action";
    if (kind === "command") return "Command";
    return kind;
}

/** "1 h 05 m", "4 m 10 s", "12 s". */
export function formatDuration(ms: number): string {
    const total = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return `${h} h ${String(m).padStart(2, "0")} m`;
    if (m > 0) return `${m} m ${String(s).padStart(2, "0")} s`;
    return `${s} s`;
}
