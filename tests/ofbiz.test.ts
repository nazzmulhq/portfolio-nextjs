import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
    getAllDomainKeys,
    getAllTableParams,
    getOfbizDomain,
    getOfbizMeta,
    getOfbizTable,
} from "../src/lib/ofbiz/content";
import { OFBIZ_DOMAIN_MODULE_MAP } from "../src/lib/ofbiz/official";

describe("OFBiz 860-table knowledge & live PostgreSQL data", () => {
    it("exposes all 17 domains, 860 tables, and 9,061 fields with live metrics", () => {
        const meta = getOfbizMeta();
        assert.equal(meta.domains.length, 17);
        assert.equal(meta.searchIndex.length, 860);
        assert.equal(meta.blueprints.length, 5);
        assert.equal(meta.summary.totalTables, 860);
        assert.equal(meta.summary.totalColumns, 9061);
        assert.equal(meta.summary.populatedTables, 451);
        assert.equal(meta.summary.totalLiveRows, 20185);
        assert.equal(meta.summary.totalForeignKeys, 1955);

        const tableParams = getAllTableParams();
        assert.equal(tableParams.length, 860);

        let domainTableSum = 0;
        let domainFieldSum = 0;
        for (const key of getAllDomainKeys()) {
            const domain = getOfbizDomain(key);
            assert.ok(domain, `Missing domain ${key}`);
            assert.ok(OFBIZ_DOMAIN_MODULE_MAP[key], `Missing official mapping for ${key}`);
            domainTableSum += domain.tables.length;
            for (const tbl of domain.tables) {
                domainFieldSum += tbl.fields.length;
                assert.equal(tbl.fields.length, tbl.live.columnCount);
            }
        }
        assert.equal(domainTableSum, 860);
        assert.equal(domainFieldSum, 9061);
    });

    it("resolves untruncated foreign keys and live table telemetry for hub tables", () => {
        const party = getOfbizTable("party", "party");
        assert.ok(party);
        assert.equal(party.fksIn.length, 155);
        assert.equal(party.fksOut.length, 6);
        assert.ok(party.live.rows > 0);
        assert.ok(party.fields.length >= 16);

        const orderHeader = getOfbizTable("order", "order_header");
        assert.ok(orderHeader);
        assert.ok(orderHeader.indexes.length > 0);
        assert.ok(orderHeader.useCases.length > 0);
    });
});
