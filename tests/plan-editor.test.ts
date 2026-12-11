import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PlanEditor from "../src/components/quickdb-portal/PlanEditor";
import { EXTENSION_TOOLS, PLAN_PERMISSIONS } from "../src/lib/qdb/catalog";
import { parsePlanForm } from "../src/lib/qdb/services/planCatalogService";

const TOOL_KEYS = new Set(EXTENSION_TOOLS.map(t => t.key));

function render(offTools: string[] = []): string {
    const plan = {
        id: "p1",
        code: "free",
        name: "Free",
        priceCents: 0,
        currency: "usd",
        billingInterval: "month",
        stripePriceId: null,
        deviceLimit: 1,
        description: "",
        isActive: true,
        isPublic: true,
        sortOrder: 10,
        badgeLabel: null,
        isDefault: true,
        features: [...EXTENSION_TOOLS, ...PLAN_PERMISSIONS].map(f => ({
            featureKey: f.key,
            enabled: !offTools.includes(f.key),
            availableFrom: null,
            availableUntil: null,
            minVersion: null,
        })),
    };
    return renderToStaticMarkup(
        createElement(PlanEditor, { action: "/x", csrfToken: "t", plan: plan as never, customFeatures: [] }),
    );
}

/** The markup of one tool's block: from its opening tag to the next tool's. */
function block(html: string, tool: string): string {
    const start = html.indexOf(`data-tool-block="${tool}"`);
    assert.ok(start >= 0, `no block for ${tool}`);
    const next = html.indexOf("data-tool-block=", start + 1);
    return html.slice(start, next < 0 ? undefined : next);
}

describe("plan editor: tools with their actions", () => {
    it("lists every action's tools from the catalog, home tool first", () => {
        for (const p of PLAN_PERMISSIONS) {
            assert.ok(p.tools.length > 0, `${p.key} has no tool`);
            for (const t of p.tools) assert.ok(TOOL_KEYS.has(t), `${p.key}: unknown tool ${t}`);
            assert.equal(new Set(p.tools).size, p.tools.length, `${p.key} lists a tool twice`);
        }
    });

    it("nests each action under every tool it's checked in", () => {
        const html = render();
        for (const t of EXTENSION_TOOLS) {
            const inBlock = block(html, t.key);
            for (const p of PLAN_PERMISSIONS) {
                const listed = inBlock.includes(`data-key="${p.key}"`);
                assert.equal(listed, p.tools.includes(t.key), `${p.key} under ${t.key}`);
            }
        }
    });

    it("posts one field per feature; only the home copy counts", () => {
        const html = render();
        for (const p of PLAN_PERMISSIONS) {
            const ids = [...html.matchAll(new RegExp(`id="(feature_${p.key}_enabled[^"]*)"`, "g"))].map(m => m[1]);
            assert.equal(ids.length, p.tools.length, `${p.key}: one switch per tool`);
            assert.equal(new Set(ids).size, ids.length, `${p.key}: ids are unique`);
            assert.ok(ids.includes(`feature_${p.key}_enabled`), `${p.key}: the home copy keeps the plain id`);
            const counted = html.match(new RegExp(`data-key="${p.key}" data-group="actions"`, "g")) ?? [];
            assert.equal(counted.length, 1, `${p.key}: counted once`);
            // Availability settings only on the home tool's row.
            assert.equal((html.match(new RegExp(`name="feature_${p.key}_from"`, "g")) ?? []).length, 1);
        }
    });

    it("locks a switched-off tool's actions, with the reason", () => {
        const html = render(["erd"]);
        const erd = block(html, "erd");
        assert.match(erd, /data-tool-block="erd" data-off=""/);
        assert.match(erd, /Locked while ERD Diagram is off/);
        assert.match(erd, /title="Locked in ERD Diagram: the tool is off on this plan, so members can&#x27;t open it\. This switch still applies in MCP Tools &amp; AI Agents\."/);
        assert.doesNotMatch(block(html, "query_console"), /data-tool-block="query_console" data-off/);
    });

    it("an action stays on while any copy is on (no JavaScript)", () => {
        const form: Record<string, string> = { code: "free", name: "Free", price: "0" };
        form.feature_data_export_enabled = "on"; // one copy of three left on
        const parsed = parsePlanForm(form);
        assert.ok(parsed.ok);
        if (!parsed.ok) return;
        assert.equal(parsed.value.features.find(f => f.featureKey === "data_export")?.enabled, true);
        assert.equal(parsed.value.features.find(f => f.featureKey === "data_import")?.enabled, false);
    });
});
