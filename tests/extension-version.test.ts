import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
    lowerVersion,
    newestMarketplaceVersion,
    newestOpenVsxVersion,
} from "../src/lib/qdb/services/extensionReleaseService";
import {
    extensionUpdateRequired,
    requiredExtensionVersion,
} from "../src/lib/qdb/services/platformPolicyService";

const policy = (mode: "latest" | "version" | "any", version = "") => ({ minExtension: { mode, version } });

describe("Required extension version", () => {
    it("latest: the newest version on both stores, else the env floor", () => {
        assert.equal(requiredExtensionVersion(policy("latest"), "1.2.26", "1.2.20"), "1.2.26");
        assert.equal(requiredExtensionVersion(policy("latest"), null, "1.2.20"), "1.2.20");
        assert.equal(requiredExtensionVersion(policy("latest"), null, ""), null);
    });

    it("version: the admin's version; any: none", () => {
        assert.equal(requiredExtensionVersion(policy("version", "1.2.24"), "1.2.26", "1.2.20"), "1.2.24");
        assert.equal(requiredExtensionVersion(policy("version"), "1.2.26", "1.2.20"), null);
        assert.equal(requiredExtensionVersion(policy("any"), "1.2.26", "1.2.20"), null);
    });

    it("locks older extensions, not the required version, newer ones or the desktop app", () => {
        const required = "1.2.26";
        assert.equal(extensionUpdateRequired({ clientVersion: "1.2.25", required }), true);
        assert.equal(extensionUpdateRequired({ clientVersion: "1.1.99", required }), true);
        assert.equal(extensionUpdateRequired({ clientVersion: "1.2.26", required }), false);
        assert.equal(extensionUpdateRequired({ clientVersion: "1.2.27", required }), false);
        assert.equal(extensionUpdateRequired({ clientVersion: "1.10.0", required }), false);
        assert.equal(extensionUpdateRequired({ clientVersion: "0.1.0", client: "desktop", required }), false);
        assert.equal(extensionUpdateRequired({ clientVersion: "1.2.0", required: null }), false);
    });

    it("treats a missing or odd version as outdated", () => {
        assert.equal(extensionUpdateRequired({ clientVersion: undefined, required: "1.2.26" }), true);
        assert.equal(extensionUpdateRequired({ clientVersion: "0.0.0", required: "1.2.26" }), true);
        assert.equal(extensionUpdateRequired({ clientVersion: "1.2.26-beta", required: "1.2.26" }), true);
    });
});

describe("Published extension versions", () => {
    it("reads the newest stable Marketplace version", () => {
        const body = {
            results: [
                {
                    extensions: [
                        {
                            versions: [
                                {
                                    version: "1.3.0",
                                    properties: [{ key: "Microsoft.VisualStudio.Code.PreRelease", value: "true" }],
                                },
                                { version: "1.2.26", properties: [] },
                                { version: "1.2.25" },
                            ],
                        },
                    ],
                },
            ],
        };
        assert.equal(newestMarketplaceVersion(body), "1.2.26");
        assert.equal(newestMarketplaceVersion({ results: [{ extensions: [] }] }), null);
        assert.equal(newestMarketplaceVersion(null), null);
    });

    it("reads Open VSX and needs both stores to agree on a floor", () => {
        assert.equal(newestOpenVsxVersion({ version: "1.2.26" }), "1.2.26");
        assert.equal(newestOpenVsxVersion({ version: "latest" }), null);
        assert.equal(lowerVersion("1.2.27", "1.2.26"), "1.2.26");
        assert.equal(lowerVersion("1.2.26", "1.2.27"), "1.2.26");
        assert.equal(lowerVersion("1.2.27", null), null);
    });
});
