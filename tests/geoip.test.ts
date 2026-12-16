import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { formatPlace, mapLink } from "../src/lib/qdb/geo";
import { isPrivateIp, locateRequest, lookupIp, normalizeIp, withPlaces } from "../src/lib/qdb/geoip";

// Member locations: the host's geo headers first, else the offline DB-IP
// database (migration 0016). Places are approximate and city-level.

const DB = path.join(process.cwd(), "node_modules", "@ip-location-db", "dbip-city-mmdb", "dbip-city-ipv4.mmdb");
const noDb = !existsSync(DB) && "the DB-IP database isn't installed";
const headers = (h: Record<string, string>) => new Headers(h);
const nfGeo = (geo: object) => Buffer.from(JSON.stringify(geo)).toString("base64");

describe("normalizeIp / isPrivateIp", () => {
    it("unwraps IPv4-mapped IPv6 and rejects non-addresses", () => {
        assert.deepEqual(normalizeIp("::ffff:8.8.8.8"), { ip: "8.8.8.8", family: 4 });
        assert.deepEqual(normalizeIp(" 2001:4860:4860::8888 "), { ip: "2001:4860:4860::8888", family: 6 });
        assert.equal(normalizeIp("unknown"), null);
        assert.equal(normalizeIp("1.2.3.4, 5.6.7.8"), null);
        assert.equal(normalizeIp(null), null);
    });

    it("treats loopback, private, CGNAT, link-local and documentation ranges as private", () => {
        for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "100.64.0.1", "169.254.1.1", "0.0.0.0", "239.1.1.1"]) {
            assert.equal(isPrivateIp(ip, 4), true, ip);
        }
        for (const ip of ["::1", "::", "fd00::1", "fe80::1", "2001:db8::1"]) assert.equal(isPrivateIp(ip, 6), true, ip);
        for (const ip of ["8.8.8.8", "103.4.145.1", "172.32.0.1", "100.128.0.1"]) assert.equal(isPrivateIp(ip, 4), false, ip);
        assert.equal(isPrivateIp("2001:4860:4860::8888", 6), false);
    });
});

describe("formatPlace / mapLink", () => {
    it("drops a region that repeats the city", () => {
        assert.equal(formatPlace("BD", "Dhaka Division", "Dhaka (Cantonment)"), "Dhaka (Cantonment), Bangladesh");
        assert.equal(formatPlace("BD", "Sylhet Division", "Moulvibazar"), "Moulvibazar, Sylhet Division, Bangladesh");
        assert.equal(formatPlace("US", null, null), "United States");
        assert.equal(formatPlace(null, "X", "Y"), "Unknown");
    });

    it("pins coordinates, else searches by name, and needs a country", () => {
        assert.equal(
            mapLink({ country: "BD", city: "Dhaka" }, { latitude: 23.8103, longitude: 90.41254 }),
            "https://www.openstreetmap.org/?mlat=23.8103&mlon=90.4125#map=11/23.8103/90.4125",
        );
        assert.equal(mapLink({ country: "BD", city: "Dhaka" }), "https://www.openstreetmap.org/search?query=Dhaka%2C%20Bangladesh");
        assert.equal(mapLink({ country: null, city: "Dhaka" }), null);
    });
});

describe("lookupIp / locateRequest", { skip: noDb }, () => {
    it("places public addresses and skips private ones", async () => {
        assert.equal((await lookupIp("8.8.8.8"))?.country, "US");
        const dhaka = await lookupIp("103.4.145.1");
        assert.equal(dhaka?.country, "BD");
        assert.ok(dhaka?.city && dhaka.latitude !== null && dhaka.longitude !== null);
        assert.equal(await lookupIp("192.168.1.10"), null);
        assert.equal(await lookupIp("not an ip"), null);
    });

    it("prefers full header places, fills country-only headers from the address, and keeps headers on a mismatch", async () => {
        const full = headers({ "x-nf-geo": nfGeo({ city: "Sylhet", country: { code: "BD" }, subdivision: { name: "Sylhet Division" } }) });
        assert.deepEqual(await locateRequest(full, "8.8.8.8"), { country: "BD", region: "Sylhet Division", city: "Sylhet" });

        const bdOnly = headers({ "cf-ipcountry": "BD" });
        const filled = await locateRequest(bdOnly, "103.4.145.1");
        assert.equal(filled.country, "BD");
        assert.ok(filled.city, "city filled from the address");

        // The header says BD but the database says US: trust the host.
        assert.deepEqual(await locateRequest(bdOnly, "8.8.8.8"), { country: "BD", region: null, city: null });

        // No headers at all (Hostinger, local development behind a proxy).
        assert.equal((await locateRequest(null, "8.8.8.8")).country, "US");
        assert.deepEqual(await locateRequest(null, "127.0.0.1"), { country: null, region: null, city: null });
    });

    it("fills rows saved without a place from their address, and leaves placed rows alone", async () => {
        const rows = await withPlaces([
            { ip_address: "8.8.8.8", country: null, city: null },
            { ip_address: "8.8.8.8", country: "BD", city: "Sylhet", region: "Sylhet Division" },
        ]);
        assert.equal(rows[0].country, "US");
        assert.deepEqual([rows[1].country, rows[1].region, rows[1].city], ["BD", "Sylhet Division", "Sylhet"]);
    });
});
