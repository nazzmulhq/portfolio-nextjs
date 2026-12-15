/**
 * Per-feature gates on a plan: a time window and a minimum extension version.
 * Pure functions, so the admin form, the entitlement service and the tests all
 * share one definition.
 */

type GateReason = "not_started" | "ended" | "version";

export interface FeatureGate {
    /** UTC ISO instant the feature switches on; null = already on. */
    availableFrom: string | null;
    /** UTC ISO instant the feature switches off; null = never. */
    availableUntil: string | null;
    /** Lowest extension version that gets the feature (x.y.z); null = any. */
    minVersion: string | null;
}

export const VERSION_RE = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/;

/** Compares "x.y.z" strings; null when either is not a plain version. */
export function compareVersions(a: string, b: string): number | null {
    if (!VERSION_RE.test(a) || !VERSION_RE.test(b)) return null;
    const pa = a.split(".").map(Number);
    const pb = b.split(".").map(Number);
    for (let i = 0; i < 3; i++) {
        if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
    }
    return 0;
}

export function hasGate(g: FeatureGate | undefined | null): boolean {
    return Boolean(g && (g.availableFrom || g.availableUntil || g.minVersion));
}

/**
 * Why a plan-enabled feature is off right now, or null when it is open.
 *
 * `clientVersion`: undefined = not applicable (the member portal shows what the
 * plan includes and does not know a version); null/blank = an extension that did
 * not say which version it is, which cannot satisfy a minimum version.
 */
export function evaluateGate(
    gate: FeatureGate | undefined | null,
    now: Date,
    clientVersion?: string | null,
): GateReason | null {
    if (!gate) return null;
    const t = now.getTime();
    if (gate.availableFrom && t < new Date(gate.availableFrom).getTime())
        return "not_started";
    if (gate.availableUntil && t >= new Date(gate.availableUntil).getTime())
        return "ended";
    if (gate.minVersion && clientVersion !== undefined) {
        const cmp = clientVersion
            ? compareVersions(clientVersion, gate.minVersion)
            : null;
        if (cmp === null || cmp < 0) return "version";
    }
    return null;
}

/**
 * How many of these gates' start and end times have passed by `now`. It grows
 * by one each time a window opens or closes, so `/access/policy` adds it to the
 * access revision: open editors renew their lease within seconds of a window
 * opening or closing instead of at their next scheduled renewal. The bounds
 * match evaluateGate's (a window is open from its start, closed from its end).
 */
export function passedGateTimes(gates: Iterable<FeatureGate>, now: Date): number {
    const t = now.getTime();
    let n = 0;
    for (const g of gates) {
        if (g.availableFrom && new Date(g.availableFrom).getTime() <= t) n++;
        if (g.availableUntil && new Date(g.availableUntil).getTime() <= t) n++;
    }
    return n;
}
