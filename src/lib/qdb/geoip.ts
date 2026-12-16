/**
 * Approximate place of an IP address from an offline database: DB-IP's free
 * "IP to City Lite" (CC BY 4.0, npm `@ip-location-db/dbip-city-mmdb`). Nothing
 * is sent anywhere. It is city-level at best and wrong behind VPNs, proxies and
 * some mobile networks, so it is for the admin's information, never for access.
 *
 * The database is two files (IPv4 63 MB, IPv6 71 MB), each read into memory the
 * first time an address of that family is looked up. `QUICKDB_GEOIP_DIR` points
 * at another folder holding `dbip-city-ipv4.mmdb` / `dbip-city-ipv6.mmdb` (a
 * fresher monthly download); `QUICKDB_GEOIP=off` turns lookups off. When the
 * files are missing (a host that doesn't ship node_modules, like a serverless
 * bundle) every lookup answers null and the host's geo headers are all there is.
 *
 * DB-IP's licence asks for a link to db-ip.com wherever its results are shown:
 * `GeoAttribution` in the admin pages.
 */

import { readFile } from "node:fs/promises";
import { isIP } from "node:net";
import path from "node:path";
import { Reader, type Response } from "mmdb-lib";
import { geoFromHeaders, type RequestGeo } from "./geo";

interface DbipRecord {
    country_code?: string;
    state1?: string;
    city?: string;
    latitude?: number;
    longitude?: number;
}

export interface IpPlace extends RequestGeo {
    latitude: number | null;
    longitude: number | null;
}

type Family = 4 | 6;

// mmdb-lib types records as MaxMind's shapes; DB-IP's are flat (`DbipRecord`), cast on read.
const readers = new Map<Family, Promise<Reader<Response> | null>>();
let warned = false;

function dbDir(): string | null {
    if ((process.env.QUICKDB_GEOIP || "").trim().toLowerCase() === "off") return null;
    const custom = (process.env.QUICKDB_GEOIP_DIR || "").trim();
    return custom || path.join(process.cwd(), "node_modules", "@ip-location-db", "dbip-city-mmdb");
}

function reader(family: Family): Promise<Reader<Response> | null> {
    let pending = readers.get(family);
    if (!pending) {
        const dir = dbDir();
        pending = dir
            ? readFile(path.join(dir, `dbip-city-ipv${family}.mmdb`))
                  .then(buf => new Reader<Response>(buf))
                  .catch((err: unknown) => {
                      if (!warned) {
                          warned = true;
                          console.warn(`[quickdb] IP location lookups are off: ${err instanceof Error ? err.message : String(err)}`);
                      }
                      return null;
                  })
            : Promise.resolve(null);
        readers.set(family, pending);
    }
    return pending;
}

/** `::ffff:1.2.3.4` → `1.2.3.4`; anything that isn't an IP → null. */
export function normalizeIp(raw: string | null | undefined): { ip: string; family: Family } | null {
    if (!raw) return null;
    let ip = raw.trim();
    const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip);
    if (mapped) ip = mapped[1];
    const family = isIP(ip);
    return family === 4 || family === 6 ? { ip, family } : null;
}

/** Loopback, private, link-local, CGNAT and documentation ranges: no place to find. */
export function isPrivateIp(ip: string, family: Family): boolean {
    if (family === 4) {
        const [a, b] = ip.split(".").map(Number);
        return (
            a === 0 ||
            a === 10 ||
            a === 127 ||
            (a === 100 && b >= 64 && b <= 127) ||
            (a === 169 && b === 254) ||
            (a === 172 && b >= 16 && b <= 31) ||
            (a === 192 && b === 168) ||
            a >= 224
        );
    }
    const lower = ip.toLowerCase();
    return lower === "::" || lower === "::1" || /^f[cd]/.test(lower) || /^fe[89ab]/.test(lower) || lower.startsWith("2001:db8");
}

function clean(value: unknown, max: number): string | null {
    if (typeof value !== "string") return null;
    const text = value.replace(/[^\p{L}\p{M}\p{N} .,'()-]/gu, "").trim().slice(0, max);
    return text || null;
}

/** The place an IP address belongs to, or null (private address, no database, not found). */
export async function lookupIp(raw: string | null | undefined): Promise<IpPlace | null> {
    const parsed = normalizeIp(raw);
    if (!parsed || isPrivateIp(parsed.ip, parsed.family)) return null;
    const db = await reader(parsed.family);
    if (!db) return null;
    let rec: DbipRecord | null = null;
    try {
        rec = db.get(parsed.ip) as unknown as DbipRecord | null;
    } catch {
        return null;
    }
    const country = typeof rec?.country_code === "string" && /^[A-Z]{2}$/.test(rec.country_code) ? rec.country_code : null;
    if (!rec || !country || country === "ZZ") return null;
    const lat = typeof rec.latitude === "number" && Number.isFinite(rec.latitude) ? rec.latitude : null;
    const lon = typeof rec.longitude === "number" && Number.isFinite(rec.longitude) ? rec.longitude : null;
    return { country, region: clean(rec.state1, 96), city: clean(rec.city, 96), latitude: lat, longitude: lon };
}

type HeaderSource = { get(name: string): string | null };

/**
 * Where a request came from: the host's geo headers when it sends them, else
 * the IP database. When the header names only the country, the database fills
 * in region and city if it places the address in that same country.
 */
export async function locateRequest(headers: HeaderSource | null, ip: string | null | undefined): Promise<RequestGeo> {
    const fromHeaders = headers ? geoFromHeaders(headers) : { country: null, region: null, city: null };
    if (fromHeaders.country && fromHeaders.city) return fromHeaders;
    const fromIp = await lookupIp(ip);
    if (!fromIp) return fromHeaders;
    if (!fromHeaders.country) return { country: fromIp.country, region: fromIp.region, city: fromIp.city };
    if (fromIp.country !== fromHeaders.country) return fromHeaders;
    return { country: fromHeaders.country, region: fromHeaders.region ?? fromIp.region, city: fromIp.city };
}

/**
 * Fills in rows saved without a place (before this lookup existed, or from a
 * host without geo headers) from their stored IP address. Read-only: nothing is
 * written back.
 */
export async function withPlaces<T extends { ip_address?: string | null; country: string | null; city: string | null }>(
    rows: T[],
): Promise<(T & { region: string | null })[]> {
    return Promise.all(
        rows.map(async row => {
            const region = (row as { region?: string | null }).region ?? null;
            if (row.country) return { ...row, region };
            const found = await lookupIp(row.ip_address);
            return found ? { ...row, country: found.country, region: found.region, city: found.city } : { ...row, region };
        }),
    );
}
