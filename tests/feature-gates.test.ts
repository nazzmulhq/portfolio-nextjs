import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
    compareVersions,
    evaluateGate,
    hasGate,
    passedGateTimes,
} from "../src/lib/qdb/featureGates";
import { BUILTIN_FEATURE_KEYS, EXTENSION_TOOLS, PLAN_PERMISSIONS } from "../src/lib/qdb/catalog";
import { parsePlanForm } from "../src/lib/qdb/services/planCatalogService";

const NOW = new Date("2026-06-15T12:00:00Z");
const base = {
    code: "pro",
    name: "Pro",
    price: "19",
    device_limit: "3",
};

describe("feature gates", () => {
    it("compares versions numerically, not as text", () => {
        assert.equal(compareVersions("1.10.0", "1.9.0"), 1);
        assert.equal(compareVersions("1.2.26", "1.2.26"), 0);
        assert.equal(compareVersions("0.9.9", "1.0.0"), -1);
        assert.equal(compareVersions("1.2", "1.0.0"), null);
        assert.equal(compareVersions("v1.2.3", "1.0.0"), null);
    });

    it("counts the start and end times that have passed, so a window opening or closing moves the access revision", () => {
        const gates = [
            { availableFrom: "2026-06-01T00:00:00Z", availableUntil: "2026-07-01T00:00:00Z", minVersion: null },
            { availableFrom: "2026-06-15T12:00:00Z", availableUntil: null, minVersion: "1.0.0" },
            { availableFrom: null, availableUntil: null, minVersion: "2.0.0" },
        ];
        assert.equal(passedGateTimes(gates, new Date("2026-05-01T00:00:00Z")), 0);
        assert.equal(passedGateTimes(gates, new Date("2026-06-15T11:59:59Z")), 1);
        assert.equal(passedGateTimes(gates, NOW), 2);
        assert.equal(passedGateTimes(gates, new Date("2026-07-01T00:00:00Z")), 3);
        assert.equal(passedGateTimes([], NOW), 0);
    });

    it("no gate means open", () => {
        assert.equal(hasGate(null), false);
        assert.equal(
            hasGate({
                availableFrom: null,
                availableUntil: null,
                minVersion: null,
            }),
            false,
        );
        assert.equal(evaluateGate(null, NOW, "0.0.1"), null);
    });

    it("opens and closes on its dates (until is exclusive)", () => {
        const g = {
            availableFrom: "2026-07-01T00:00:00.000Z",
            availableUntil: "2026-08-01T00:00:00.000Z",
            minVersion: null,
        };
        assert.equal(evaluateGate(g, NOW), "not_started");
        assert.equal(evaluateGate(g, new Date("2026-07-01T00:00:00Z")), null);
        assert.equal(evaluateGate(g, new Date("2026-07-31T23:59:59Z")), null);
        assert.equal(
            evaluateGate(g, new Date("2026-08-01T00:00:00Z")),
            "ended",
        );
    });

    it("version gate: older or unknown extensions are held back, the portal is not", () => {
        const g = {
            availableFrom: null,
            availableUntil: null,
            minVersion: "1.4.0",
        };
        assert.equal(evaluateGate(g, NOW, "1.3.9"), "version");
        assert.equal(evaluateGate(g, NOW, "1.4.0"), null);
        assert.equal(evaluateGate(g, NOW, "1.10.0"), null);
        assert.equal(
            evaluateGate(g, NOW, null),
            "version",
            "an extension that sends no version fails closed",
        );
        assert.equal(evaluateGate(g, NOW, "not-a-version"), "version");
        assert.equal(
            evaluateGate(g, NOW, undefined),
            null,
            "the member portal has no client version",
        );
    });

    it("a closed window wins over a satisfied version", () => {
        const g = {
            availableFrom: null,
            availableUntil: "2026-01-01T00:00:00.000Z",
            minVersion: "1.0.0",
        };
        assert.equal(evaluateGate(g, NOW, "9.9.9"), "ended");
    });
});

describe("plan form: feature availability fields", () => {
    const ok = (extra: Record<string, string>) =>
        parsePlanForm({ ...base, ...extra });

    it("a plan has a row for every extension tool and action, ticked or not", () => {
        const r = ok({ feature_query_console_enabled: "on" });
        assert.ok(r.ok);
        if (r.ok) {
            assert.deepEqual(
                r.value.features.map(f => f.featureKey),
                [...EXTENSION_TOOLS.map(t => t.key), ...PLAN_PERMISSIONS.map(p => p.key)],
            );
            for (const f of r.value.features) {
                assert.equal(f.enabled, f.featureKey === "query_console");
            }
        }
    });

    it("blank gate fields mean no gate", () => {
        const r = ok({});
        assert.ok(r.ok);
        if (r.ok) {
            for (const f of r.value.features) {
                assert.equal(f.availableFrom, null);
                assert.equal(f.availableUntil, null);
                assert.equal(f.minVersion, null);
            }
        }
    });

    it("reads dates as UTC and a minimum version", () => {
        const key = EXTENSION_TOOLS[0].key;
        const r = ok({
            [`feature_${key}_from`]: "2026-07-01T09:30",
            [`feature_${key}_until`]: "2026-08-01T00:00",
            [`feature_${key}_minver`]: " 1.4.0 ",
        });
        assert.ok(r.ok);
        if (r.ok) {
            const f = r.value.features.find(x => x.featureKey === key)!;
            assert.equal(
                f.availableFrom?.toISOString(),
                "2026-07-01T09:30:00.000Z",
            );
            assert.equal(
                f.availableUntil?.toISOString(),
                "2026-08-01T00:00:00.000Z",
            );
            assert.equal(f.minVersion, "1.4.0");
        }
    });

    it("rejects an end before the start, a bad date and a bad version", () => {
        const key = EXTENSION_TOOLS[0].key;
        const endBeforeStart = ok({
            [`feature_${key}_from`]: "2026-08-01T00:00",
            [`feature_${key}_until`]: "2026-07-01T00:00",
        });
        assert.equal(endBeforeStart.ok, false);
        assert.equal(ok({ [`feature_${key}_from`]: "next tuesday" }).ok, false);
        assert.equal(ok({ [`feature_${key}_minver`]: "1.4" }).ok, false);
        assert.equal(ok({ [`feature_${key}_minver`]: "1.4.0-beta" }).ok, false);
    });
});

describe("plan permissions", () => {
    it("match the extension's permission ids, in order", () => {
        // The extension's PERMISSIONS (src/core/licensing/features.ts) reads these ids from the
        // lease; renaming one here would silently lock or unlock it there.
        assert.deepEqual(
            PLAN_PERMISSIONS.map(p => p.key),
            [
                "schema_create",
                "schema_alter",
                "schema_drop",
                "data_insert",
                "data_update",
                "data_delete",
                "data_import",
                "data_export",
                "visualization",
                "export_image",
                "mcp_write",
                "session_kill",
                "data_clone",
                "data_paste",
                "data_filter",
                "data_copy",
                "schema_script",
                "query_save",
                "query_edit",
                "query_delete",
                "dashboard_create",
                "dashboard_edit",
                "dashboard_delete",
                "connection_create",
                "connection_edit",
                "connection_delete",
                "user_manage",
                "privilege_manage",
                "job_create",
                "job_edit",
                "job_delete",
                "job_run",
                "monitor_edit",
                "monitor_delete",
                "chart_save",
                "chart_delete",
                "diagram_save",
                "diagram_edit",
                "diagram_delete",
            ],
        );
    });

    it("never share a key with a tool, and every parent tool exists", () => {
        const tools = new Set(EXTENSION_TOOLS.map(t => t.key));
        assert.equal(new Set(BUILTIN_FEATURE_KEYS).size, BUILTIN_FEATURE_KEYS.length);
        for (const p of PLAN_PERMISSIONS) {
            assert.equal(tools.has(p.key), false, p.key);
            assert.ok(p.tools.length > 0, p.key);
            for (const t of p.tools) assert.ok(tools.has(t), `${p.key} → ${t}`);
        }
    });

    it("a plan form reads custom features when they are passed in", () => {
        const keys = [...BUILTIN_FEATURE_KEYS, "custom_priority_support"];
        const r = parsePlanForm({ ...base, feature_custom_priority_support_enabled: "on" }, keys);
        assert.ok(r.ok);
        if (r.ok) {
            const custom = r.value.features.find(f => f.featureKey === "custom_priority_support");
            assert.equal(custom?.enabled, true);
            assert.equal(r.value.features.length, keys.length);
        }
    });
});
