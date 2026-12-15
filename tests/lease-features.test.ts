import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BUILTIN_FEATURE_KEYS } from "../src/lib/qdb/catalog";
import { allowedToolIds, planToolIds } from "../src/lib/qdb/services/accessPolicyService";
import type { PlatformPolicy } from "../src/lib/qdb/services/platformPolicyService";
import type { EffectiveEntitlements } from "../src/lib/qdb/services/types";

// What the admin switched off on the member's plan.
const OFF = ["data_export", "connection_create", "query_save", "schema_drop"];

function member(status: string): EffectiveEntitlements {
    const features: EffectiveEntitlements["features"] = {};
    for (const k of BUILTIN_FEATURE_KEYS) features[k] = { enabled: !OFF.includes(k), source: "plan" };
    features.custom_priority_support = { enabled: true, source: "plan" };
    return {
        subscription: { id: "s1", plan: "free", planName: "Free", status, expiresAt: null, cancelAtPeriodEnd: false },
        features,
        device: { active: true, device_limit: 1, active_devices_count: 1 },
    };
}
const policy = (planMode: PlatformPolicy["planMode"]) => ({ planMode }) as PlatformPolicy;

describe("lease features", () => {
    for (const mode of ["login_only", "default_plan", "plan_required"] as const) {
        it(`follow the member's plan in ${mode} mode`, () => {
            const ids = allowedToolIds(member("active"), policy(mode));
            for (const k of OFF) assert.ok(!ids.includes(k), `${k} should be off in ${mode}`);
            assert.ok(ids.includes("data_insert"));
            assert.ok(ids.includes("custom_priority_support"));
        });
    }

    it("give a member without a plan nothing, unless the platform is Login only", () => {
        assert.deepEqual(allowedToolIds(member("expired"), policy("plan_required")), []);
        assert.deepEqual(allowedToolIds(member("expired"), policy("default_plan")), []);
    });

    it("give a Login only member without a plan the default plan's ids, or every id without one", () => {
        const defaultPlan = planToolIds({
            features: BUILTIN_FEATURE_KEYS.map(k => ({
                featureKey: k,
                enabled: k !== "data_export",
                availableFrom: null,
                availableUntil: null,
                minVersion: null,
            })),
        });
        const withDefault = allowedToolIds(member("expired"), policy("login_only"), defaultPlan);
        assert.ok(!withDefault.includes("data_export"));
        assert.equal(withDefault.length, BUILTIN_FEATURE_KEYS.length - 1);
        assert.deepEqual(allowedToolIds(member("expired"), policy("login_only"), null), [...BUILTIN_FEATURE_KEYS]);
    });

    it("give a Login only member without a plan only what the default plan's dates and minimum version allow", () => {
        const now = new Date("2026-06-15T12:00:00Z");
        const gates: Record<string, { availableFrom?: string; availableUntil?: string; minVersion?: string }> = {
            erd: { availableFrom: "2026-07-01T00:00:00Z" },
            pivot: { availableUntil: "2026-06-01T00:00:00Z" },
            data_export: { minVersion: "1.4.0" },
        };
        const plan = {
            features: BUILTIN_FEATURE_KEYS.map(k => ({
                featureKey: k,
                enabled: true,
                availableFrom: gates[k]?.availableFrom ?? null,
                availableUntil: gates[k]?.availableUntil ?? null,
                minVersion: gates[k]?.minVersion ?? null,
            })),
        };
        const old = planToolIds(plan, "1.3.0", now);
        assert.ok(!old.includes("erd"), "not started yet");
        assert.ok(!old.includes("pivot"), "ended");
        assert.ok(!old.includes("data_export"), "extension older than the minimum");
        assert.ok(planToolIds(plan, "1.4.0", now).includes("data_export"));
        // The desktop app numbers its versions separately: no version check, dates still apply.
        const desktop = planToolIds(plan, undefined, now);
        assert.ok(desktop.includes("data_export"));
        assert.ok(!desktop.includes("erd"));
        // Once the start passes, it opens.
        assert.ok(planToolIds(plan, "1.4.0", new Date("2026-07-01T00:00:00Z")).includes("erd"));
    });
});
