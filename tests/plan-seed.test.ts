import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PLAN_CATALOG } from "../src/lib/qdb/catalog";
import type { QueryExecutor } from "../src/lib/qdb/db";
import { seedPlans } from "../src/lib/qdb/seed";

/** An in-memory stand-in for the plan tables: enough SQL for seedPlans. */
function fakeDb(planCodes: string[]) {
    const plans = new Map(planCodes.map(code => [code, `id-${code}`]));
    const features = new Set<string>();
    const inserted: string[] = [];
    const tx: QueryExecutor = {
        async queryRows<T>(sql: string, params: unknown[] = []): Promise<T[]> {
            if (sql.includes("COUNT(*)")) return [{ cnt: plans.size }] as T[];
            if (sql.includes("FROM subscription_plans WHERE code")) {
                const id = plans.get(String(params[0]));
                return (id ? [{ id }] : []) as T[];
            }
            if (sql.includes("FROM plan_features")) {
                return (features.has(`${params[0]}:${params[1]}`) ? [{ id: "f" }] : []) as T[];
            }
            throw new Error(`unexpected query: ${sql}`);
        },
        async executeSql(sql: string, params: unknown[] = []) {
            if (sql.includes("INSERT INTO subscription_plans")) {
                plans.set(String(params[2]), String(params[0]));
                inserted.push(String(params[2]));
            } else if (sql.includes("INSERT INTO plan_features")) {
                features.add(`${params[1]}:${params[2]}`);
            }
            return { affectedRows: 1, insertId: 0 };
        },
    };
    return { tx, plans, inserted };
}

describe("Plan seed", () => {
    it("creates every catalog plan on a new install", async () => {
        const db = fakeDb([]);
        await seedPlans(db.tx, {});
        assert.deepEqual(db.inserted, PLAN_CATALOG.map(p => p.code));
    });

    it("never brings back a catalog plan the admin deleted", async () => {
        // The admin deleted "pro"; "enterprise" was renamed and repriced but keeps its code.
        const db = fakeDb(["free", "enterprise"]);
        await seedPlans(db.tx, {});
        assert.deepEqual(db.inserted, []);
        assert.deepEqual([...db.plans.keys()].sort(), ["enterprise", "free"]);
    });

    it("keeps the catalog out of a catalog of the admin's own plans", async () => {
        const db = fakeDb(["starter"]);
        await seedPlans(db.tx, {});
        assert.deepEqual(db.inserted, []);
    });
});
