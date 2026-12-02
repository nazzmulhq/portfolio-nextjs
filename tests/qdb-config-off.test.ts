import assert from "node:assert/strict";
import crypto from "node:crypto";
import { describe, it } from "node:test";
import { NextRequest } from "next/server";

// A production server with no QuickDB keys (as on a fresh deployment): the site
// must still start, and only QuickDB's pages and APIs may refuse (503). Each test
// file runs in its own process, so these environment changes stay here.
process.env.QUICKDB_APP_ENV = "production";
for (const name of [
    "QUICKDB_AUTH_SIGNING_KEY",
    "QUICKDB_LEASE_SIGNING_KEY",
    "QUICKDB_AUTH_SIGNING_KEY_ID",
    "QUICKDB_LEASE_SIGNING_KEY_ID",
    "QUICKDB_FIELD_ENCRYPTION_KEY",
]) {
    delete process.env[name];
}
process.env.QUICKDB_SITE_URL = "https://example.test";
process.env.QUICKDB_DATABASE_URL = "mysql://nobody@127.0.0.1:1/none";

describe("QuickDB backend without its production keys", () => {
    it("startup logs the problem instead of throwing", async () => {
        const { registerNodeInstrumentation } =
            await import("../src/instrumentation-node");
        await assert.doesNotReject(registerNodeInstrumentation());
    });

    it("QuickDB pages and APIs answer 503; nothing runs on development keys", async () => {
        const { proxy } = await import("../src/proxy");
        const page = proxy(
            new NextRequest("https://example.test/quickdb/login"),
        );
        assert.equal(page.status, 503);
        const html = await page.text();
        assert.match(html, /href="\/quickdb"/);
        assert.ok(
            !/QUICKDB_|signing key/i.test(html),
            "the page leaks configuration details",
        );
        assert.equal(page.headers.get("set-cookie"), null);

        const api = proxy(
            new NextRequest("https://example.test/api/quickdb/healthz"),
        );
        assert.equal(api.status, 503);
        assert.equal((await api.json()).error.code, "SERVICE_UNAVAILABLE");
    });

    it("accepts the generated keys, quotes included, once they are set", async () => {
        const { getQdbConfig, qdbConfigProblem } =
            await import("../src/lib/qdb/config");
        assert.match(qdbConfigProblem() ?? "", /QUICKDB_AUTH_SIGNING_KEY/);

        // As `npm run qdb:generate-keys` prints them: escaped newlines, in quotes.
        const pem = () =>
            `"${crypto
                .generateKeyPairSync("ed25519")
                .privateKey.export({ type: "pkcs8", format: "pem" })
                .toString()
                .replace(/\n/g, "\\n")}"`;
        process.env.QUICKDB_AUTH_SIGNING_KEY = pem();
        process.env.QUICKDB_LEASE_SIGNING_KEY = pem();
        process.env.QUICKDB_AUTH_SIGNING_KEY_ID = "auth-2026-12";
        process.env.QUICKDB_LEASE_SIGNING_KEY_ID = "lease-2026-12";
        process.env.QUICKDB_FIELD_ENCRYPTION_KEY = crypto
            .randomBytes(32)
            .toString("hex");

        assert.equal(qdbConfigProblem(), null);
        const cfg = getQdbConfig(true);
        assert.doesNotThrow(() =>
            crypto.createPrivateKey(cfg.authSigningKeyPem),
        );
        assert.doesNotThrow(() =>
            crypto.createPrivateKey(cfg.leaseSigningKeyPem),
        );
    });
});
