import { randomBytes } from "node:crypto";
import { kvGet, kvSetEx } from "../redis";

/**
 * A value that changes whenever something that decides a member's lease
 * changes: a plan's tools and actions, a member's plan or overrides, the
 * platform policy, a suspension or a revoked device. `/access/policy`
 * publishes it and the extension checks it every few seconds (and when its
 * window gets focus), renewing its lease as soon as it differs, so an admin's
 * change reaches open editors within seconds instead of at the next scheduled
 * renewal.
 *
 * The per-instance caches (plan catalog, platform policy) and the shared
 * entitlement cache remember the revision they were built under and rebuild
 * when it moves, so the renewal it triggers never meets a stale copy on
 * another instance. Read the revision before the data it tags: a copy read
 * before a change is then always tagged with an older revision.
 *
 * It only says "ask again": the lease itself still comes from the database.
 * Losing it (a Redis flush, the key expiring) just makes every client renew
 * once.
 */
const KEY = "access_revision";
const TTL_SECONDS = 400 * 24 * 60 * 60;
// A lease request reads it for the policy, the catalog and the entitlements;
// they share one KV read.
const MEMO_MS = 1_000;

const globalForRevision = globalThis as unknown as {
    __qdbAccessRevision?: { value: string; at: number };
};

export async function getAccessRevision(): Promise<string> {
    const memo = globalForRevision.__qdbAccessRevision;
    if (memo && Date.now() - memo.at < MEMO_MS) return memo.value;
    let value: string;
    try {
        value = (await kvGet(KEY)) ?? "";
    } catch {
        // The store is down: keep the last value, so the caches keep serving.
        return memo?.value ?? "";
    }
    globalForRevision.__qdbAccessRevision = { value, at: Date.now() };
    return value;
}

/** Call after the change is saved. Never throws: a missed bump only delays clients to their next renewal. */
export async function bumpAccessRevision(): Promise<void> {
    const value = `${Date.now().toString(36)}.${randomBytes(4).toString("hex")}`;
    try {
        await kvSetEx(KEY, value, TTL_SECONDS);
        globalForRevision.__qdbAccessRevision = { value, at: Date.now() };
    } catch {
        // Clients pick the change up at their next scheduled renewal.
    }
}
