import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { plain } from "../src/components/quickdb-docs/Inline";
import { LEGAL_PAGES, findLegalPage } from "../src/components/quickdb-docs/legalPages";
import { ALL_PAGES, docHref } from "../src/components/quickdb-docs/nav";
import type { Block } from "../src/components/quickdb-docs/types";
import {
    PRIVACY_PAGE,
    REFUND_DAYS,
    REFUND_PAGE,
    SELLER,
    TERMS_PAGE,
} from "../src/lib/qdb/legal";
import { PUBLIC_PLANS } from "../src/lib/qdb/portalPaths";

// Paddle's seller review reads these pages: it rejects Terms without the seller's
// name or the Merchant of Record line, and refund windows under 14 days or "all
// sales final". The portal links to them through the paths in legal.ts.

function blockText(b: Block): string[] {
    switch (b.t) {
        case "p":
        case "h2":
        case "h3":
        case "note":
        case "tip":
        case "warn":
            return [b.text];
        case "list":
            return b.items;
        case "table":
            return [...b.head, ...b.rows.flat()];
        default:
            return [];
    }
}

const textOf = (slug: string): string => {
    const page = LEGAL_PAGES.find(p => p.slug === slug);
    assert.ok(page, slug);
    return [page.lead, ...page.blocks.flatMap(blockText)].join("\n");
};

describe("QuickDB legal pages", () => {
    it("live at the paths the portal links to", () => {
        assert.deepEqual(
            LEGAL_PAGES.map(p => docHref(p.slug)),
            [TERMS_PAGE, PRIVACY_PAGE, REFUND_PAGE],
        );
        assert.equal(findLegalPage("terms")?.title, "Terms of Service");
        assert.equal(findLegalPage("nope"), undefined);
    });

    it("the Terms name the seller and Paddle as Merchant of Record", () => {
        const terms = plain(textOf("legal/terms"));
        assert.ok(terms.includes(SELLER.name));
        assert.ok(terms.includes(SELLER.email));
        assert.ok(
            terms.includes(
                "Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our orders.",
            ),
        );
    });

    it("the Privacy Policy names the controller and Paddle as a recipient", () => {
        const privacy = plain(textOf("legal/privacy"));
        assert.ok(privacy.includes(SELLER.name));
        assert.ok(privacy.includes("Paddle"));
        assert.ok(privacy.includes(SELLER.email));
    });

    it("the refund window passes Paddle's review", () => {
        assert.ok(REFUND_DAYS >= 14 && REFUND_DAYS <= 90);
        const refunds = plain(textOf("legal/refunds")).toLowerCase();
        assert.ok(refunds.includes(`${REFUND_DAYS} days`));
        assert.ok(!refunds.includes("all sales are final"));
        assert.ok(!refunds.includes("non-refundable"));
    });

    it("every site link points at a real page", () => {
        const known = new Set([
            ...ALL_PAGES.map(p => docHref(p.slug)),
            ...LEGAL_PAGES.map(p => docHref(p.slug)),
            PUBLIC_PLANS,
        ]);
        for (const page of LEGAL_PAGES) {
            const text = textOf(page.slug);
            for (const [, href] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
                if (href.startsWith("/")) {
                    assert.ok(known.has(href), `${page.slug} links to ${href}`);
                } else {
                    assert.match(href, /^(https:\/\/|mailto:)/, `${page.slug}: ${href}`);
                }
            }
        }
    });
});
