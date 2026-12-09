import assert from "node:assert/strict";
import { it } from "node:test";
import { withDbReadRetry } from "../src/lib/qdb/db";

it("retries a read once after a transient database socket failure", async () => {
    let attempts = 0;
    const result = await withDbReadRetry(async () => {
        attempts += 1;
        if (attempts === 1) {
            throw Object.assign(new Error("socket unavailable"), { code: "EADDRNOTAVAIL" });
        }
        return "ok";
    });

    assert.equal(result, "ok");
    assert.equal(attempts, 2);
});

it("does not retry non-connection database errors", async () => {
    let attempts = 0;

    await assert.rejects(
        withDbReadRetry(async () => {
            attempts += 1;
            throw new Error("invalid SQL");
        }),
        /invalid SQL/,
    );

    assert.equal(attempts, 1);
});
