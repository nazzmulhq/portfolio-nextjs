import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assertSecureBaseUrl } from "../vscode-extension/src/api/interceptors";
import { startLoopbackCallbackServer } from "../vscode-extension/src/auth/callbackServer";

describe("VS Code Extension Client Security", () => {
    it("enforces HTTPS outside local loopback origins", () => {
        assert.equal(
            assertSecureBaseUrl("http://127.0.0.1:3000/api/quickdb/"),
            "http://127.0.0.1:3000/api/quickdb",
        );
        assert.equal(
            assertSecureBaseUrl("https://auth.example.com/api/quickdb"),
            "https://auth.example.com/api/quickdb",
        );
        assert.throws(() => assertSecureBaseUrl("http://auth.example.com/api/quickdb"));
    });

    it("binds 127.0.0.1 ephemeral loopback port, enforces constant-time state, and serves auto-close CSP HTML", async () => {
        const expectedState = "state_token_1234567890";
        const srv = await startLoopbackCallbackServer(expectedState, 5000);
        try {
            assert.match(srv.redirectUri, /^http:\/\/127\.0\.0\.1:\d+\/callback$/);

            // Reject bad state
            const badRes = await fetch(`${srv.redirectUri}?code=abc&state=wrong_state_0000000000`);
            assert.equal(badRes.status, 400);

            // Accept valid state
            const waitPromise = srv.waitForCallback();
            const goodRes = await fetch(`${srv.redirectUri}?code=one_time_code&state=${expectedState}`);
            assert.equal(goodRes.status, 200);
            const html = await goodRes.text();
            assert.match(html, /window\.close\(\)/);
            assert.match(html, /Return to VS Code/);
            assert.match(html, /Content-Security-Policy/);

            const callback = await waitPromise;
            assert.equal(callback.code, "one_time_code");
            assert.equal(callback.state, expectedState);
        } finally {
            srv.close();
        }
    });
});
