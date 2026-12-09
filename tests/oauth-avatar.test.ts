import assert from "node:assert/strict";
import test from "node:test";
import { normalizeOAuthAvatarUrl } from "../src/lib/qdb/oauthAvatar";

test("accepts HTTPS profile photos from Google and GitHub", () => {
    assert.equal(
        normalizeOAuthAvatarUrl("https://lh3.googleusercontent.com/a/profile.png"),
        "https://lh3.googleusercontent.com/a/profile.png",
    );
    assert.equal(
        normalizeOAuthAvatarUrl("https://avatars.githubusercontent.com/u/123?v=4"),
        "https://avatars.githubusercontent.com/u/123?v=4",
    );
});

test("rejects non-HTTPS and untrusted profile image URLs", () => {
    assert.equal(normalizeOAuthAvatarUrl("http://avatars.githubusercontent.com/u/123"), null);
    assert.equal(normalizeOAuthAvatarUrl("https://avatars.githubusercontent.com.evil.test/u/123"), null);
    assert.equal(normalizeOAuthAvatarUrl("https://example.com/avatar.png"), null);
    assert.equal(normalizeOAuthAvatarUrl(null), null);
});
