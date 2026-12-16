import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countryName, geoFromHeaders } from "../src/lib/qdb/geo";
import { usageEventsSchema } from "../src/lib/qdb/sanitize";
import { timelineSteps } from "../src/lib/qdb/services/usageService";
import type { UsageEventRow } from "../src/lib/qdb/repositories";
import { formatDuration, usageLabel } from "../src/lib/qdb/usage";

// Feature usage: where a request came from (the host's geo headers only) and
// what the extension and desktop app may send (ids and times, nothing else).

const headers = (h: Record<string, string>) => new Headers(h);

describe("geoFromHeaders", () => {
    it("reads Netlify's x-nf-geo", () => {
        const raw = Buffer.from(JSON.stringify({ city: "Dhaka", country: { code: "BD", name: "Bangladesh" } })).toString("base64");
        assert.deepEqual(geoFromHeaders(headers({ "x-nf-geo": raw })), { country: "BD", region: null, city: "Dhaka" });
    });

    it("reads Vercel's country and URL-encoded city", () => {
        const geo = geoFromHeaders(headers({ "x-vercel-ip-country": "de", "x-vercel-ip-city": "M%C3%BCnchen" }));
        assert.deepEqual(geo, { country: "DE", region: null, city: "München" });
    });

    it("falls back to x-country and Cloudflare's cf-ipcountry", () => {
        assert.deepEqual(geoFromHeaders(headers({ "x-country": "US" })), { country: "US", region: null, city: null });
        assert.deepEqual(geoFromHeaders(headers({ "cf-ipcountry": "GB" })), { country: "GB", region: null, city: null });
    });

    it("ignores unknown, Tor and malformed values, and has nothing without headers", () => {
        assert.deepEqual(geoFromHeaders(headers({ "cf-ipcountry": "XX" })), { country: null, region: null, city: null });
        assert.deepEqual(geoFromHeaders(headers({ "cf-ipcountry": "T1" })), { country: null, region: null, city: null });
        assert.deepEqual(geoFromHeaders(headers({ "x-country": "<script>" })), { country: null, region: null, city: null });
        assert.deepEqual(geoFromHeaders(headers({ "x-nf-geo": "not base64 json" })), { country: null, region: null, city: null });
        assert.deepEqual(geoFromHeaders(headers({})), { country: null, region: null, city: null });
    });

    it("strips markup from a city", () => {
        const geo = geoFromHeaders(headers({ "x-vercel-ip-country": "FR", "x-vercel-ip-city": "<b>Paris</b>" }));
        assert.equal(geo.city, "bParisb");
    });

    it("names countries", () => {
        assert.equal(countryName("BD"), "Bangladesh");
        assert.equal(countryName(null), "Unknown");
    });
});

describe("usageEventsSchema", () => {
    const session = { id: "abcdefgh12345678", client: "vscode", client_version: "1.2.27", os: "linux", started_at: 1_765_000_000_000 };

    it("accepts tool visits, actions and commands", () => {
        const parsed = usageEventsSchema.safeParse({
            session,
            events: [
                { seq: 0, kind: "tool", id: "table_viewer", at: 1_765_000_001_000, ms: 42_000 },
                { seq: 1, kind: "action", id: "data_insert", at: 1_765_000_002_000 },
                { seq: 2, kind: "command", id: "quickdb.openTableViewer", at: 1_765_000_003_000 },
                { seq: 3, kind: "tool", id: "panel:table-manager", at: 1_765_000_004_000, ms: 1000 },
            ],
        });
        assert.equal(parsed.success, true);
    });

    it("drops unknown keys instead of refusing the batch", () => {
        const parsed = usageEventsSchema.safeParse({ session: { ...session, extra: 1 }, events: [], newer: true });
        assert.equal(parsed.success, true);
        assert.equal("newer" in (parsed.data ?? {}), false);
    });

    it("refuses anything that isn't a plain id", () => {
        for (const id of ["SELECT * FROM users", "a/b", "x".repeat(65), ""]) {
            const parsed = usageEventsSchema.safeParse({ session, events: [{ seq: 0, kind: "command", id, at: 1 }] });
            assert.equal(parsed.success, false, id);
        }
        assert.equal(usageEventsSchema.safeParse({ session, events: [{ seq: 0, kind: "query", id: "x", at: 1 }] }).success, false);
        assert.equal(usageEventsSchema.safeParse({ session: { ...session, id: "short" }, events: [] }).success, false);
        assert.equal(usageEventsSchema.safeParse({ session: { ...session, client: "web" }, events: [] }).success, false);
    });

    it("caps a batch at 200 events", () => {
        const events = Array.from({ length: 201 }, (_, i) => ({ seq: i, kind: "action", id: "data_copy", at: 1 }));
        assert.equal(usageEventsSchema.safeParse({ session, events }).success, false);
    });
});

describe("labels and timeline", () => {
    it("names tools, actions and commands for the admin page", () => {
        assert.equal(usageLabel("tool", "table_viewer"), "Table Viewer");
        assert.equal(usageLabel("tool", "panel:table-manager"), "Table manager");
        assert.equal(usageLabel("action", "data_insert"), "Add rows");
        assert.equal(usageLabel("command", "quickdb.openTableViewer"), "Open Table Viewer");
    });

    it("formats durations", () => {
        assert.equal(formatDuration(12_400), "12 s");
        assert.equal(formatDuration(250_000), "4 m 10 s");
        assert.equal(formatDuration(3_900_000), "1 h 05 m");
    });

    it("joins back-to-back visits to the same tool", () => {
        const row = (seq: number, kind: string, feature: string, ms: number | null): UsageEventRow => ({
            session_id: "s",
            seq,
            kind,
            feature,
            at: new Date(1_765_000_000_000 + seq * 1000),
            duration_ms: ms,
        });
        const steps = timelineSteps([
            row(0, "tool", "table_viewer", 5000),
            row(1, "tool", "table_viewer", 3000),
            row(2, "action", "data_insert", null),
            row(3, "tool", "table_viewer", 2000),
            row(4, "tool", "query_console", 1000),
        ]);
        assert.deepEqual(
            steps.map(s => [s.kind, s.id, s.ms]),
            [
                ["tool", "table_viewer", 8000],
                ["action", "data_insert", null],
                ["tool", "table_viewer", 2000],
                ["tool", "query_console", 1000],
            ],
        );
    });
});
