import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extensionUninstallSchema } from "../src/lib/qdb/sanitize";
import {
    isUninstallToken,
    uninstallTokenFor,
} from "../src/lib/qdb/uninstallToken";

// The extension's uninstall hook reports its device with a token the lease
// gave it (uninstallToken.ts): it can sign out that device and no other.
describe("Extension uninstall reports", () => {
    const device = "a34e9556-1e1f-4155-84c5-2bed5edf9ab9";
    const other = "0b8f2c1e-5d0a-4c39-9a51-7e3a3b2f6c10";

    it("ties each token to one device", () => {
        const token = uninstallTokenFor(device);
        assert.match(token, /^[0-9a-f]{64}$/);
        assert.equal(uninstallTokenFor(device), token, "stable across leases");
        assert.notEqual(uninstallTokenFor(other), token);
        assert.ok(isUninstallToken(device, token));
        assert.ok(!isUninstallToken(other, token), "another device's token");
        assert.ok(!isUninstallToken(device, "0".repeat(64)));
        assert.ok(!isUninstallToken(device, token.slice(0, 63)));
        assert.ok(!isUninstallToken(device, ""));
    });

    it("accepts only the hook's body", () => {
        const token = uninstallTokenFor(device);
        assert.ok(
            extensionUninstallSchema.safeParse({
                device_id: device,
                token,
                client_version: "1.2.27",
            }).success,
        );
        assert.ok(
            extensionUninstallSchema.safeParse({ device_id: device, token })
                .success,
            "the version is optional",
        );
        for (const bad of [
            { device_id: "not-a-uuid", token },
            { device_id: device, token: token.toUpperCase() },
            { device_id: device, token: token.slice(1) },
            { device_id: device, token, client_version: "x".repeat(33) },
            { device_id: device, token, user_id: device },
            { token },
        ]) {
            assert.ok(
                !extensionUninstallSchema.safeParse(bad).success,
                JSON.stringify(Object.keys(bad)),
            );
        }
    });
});
