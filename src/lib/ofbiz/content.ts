import fs from "node:fs";
import path from "node:path";
import type {
    OfbizCompactSearchEntry,
    OfbizDomainData,
    OfbizMeta,
    OfbizTableDetail,
} from "./types";

export const OFBIZ_BASE = "/ofbiz";

const CONTENT_DIR = path.join(process.cwd(), "src", "content", "ofbiz");
const DOMAINS_DIR = path.join(CONTENT_DIR, "domains");

let metaCache: OfbizMeta | null = null;
const domainCache = new Map<string, OfbizDomainData>();

export function getOfbizMeta(): OfbizMeta {
    if (!metaCache) {
        metaCache = JSON.parse(
            fs.readFileSync(path.join(CONTENT_DIR, "meta.json"), "utf8"),
        ) as OfbizMeta;
    }
    return metaCache;
}

export function getAllDomainKeys(): string[] {
    return getOfbizMeta().domains.map(d => d.key);
}

export function isDomainKey(key: string): boolean {
    return getOfbizMeta().domains.some(d => d.key === key);
}

export function getOfbizDomain(key: string): OfbizDomainData | null {
    if (!isDomainKey(key)) return null;
    let data = domainCache.get(key);
    if (!data) {
        data = JSON.parse(
            fs.readFileSync(path.join(DOMAINS_DIR, `${key}.json`), "utf8"),
        ) as OfbizDomainData;
        domainCache.set(key, data);
    }
    return data;
}

export function getOfbizTable(
    domainKey: string,
    tableName: string,
): OfbizTableDetail | null {
    const domain = getOfbizDomain(domainKey);
    if (!domain) return null;
    return domain.tables.find(t => t.name === tableName) ?? null;
}

export function getAllTableParams(): { domain: string; table: string }[] {
    return getOfbizMeta().searchIndex.map(entry => ({
        domain: entry.d,
        table: entry.t,
    }));
}

export function getCompactSearchIndex(): OfbizCompactSearchEntry[] {
    return getOfbizMeta().searchIndex.map(e => ({
        t: e.t,
        m: e.m,
        d: e.d,
        dt: e.dt,
        r: e.r,
        k: e.k,
    }));
}

export function getDomainNeighbors(domainKey: string) {
    const domains = getOfbizMeta().domains;
    const idx = domains.findIndex(d => d.key === domainKey);
    return {
        prev: idx > 0 ? domains[idx - 1] : null,
        next: idx >= 0 && idx < domains.length - 1 ? domains[idx + 1] : null,
    };
}

export function getTableNeighbors(domainKey: string, tableName: string) {
    const domain = getOfbizDomain(domainKey);
    if (!domain) return { prev: null, next: null };
    const idx = domain.tableSummaries.findIndex(t => t.name === tableName);
    return {
        prev: idx > 0 ? domain.tableSummaries[idx - 1] : null,
        next:
            idx >= 0 && idx < domain.tableSummaries.length - 1
                ? domain.tableSummaries[idx + 1]
                : null,
    };
}

export function ofbizDomainHref(domainKey: string): string {
    return `${OFBIZ_BASE}/${domainKey}`;
}

export function ofbizTableHref(domainKey: string, tableName: string): string {
    return `${OFBIZ_BASE}/${domainKey}/${tableName}`;
}

export function toBnNumber(n: number | string): string {
    return String(n).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[Number(d)]);
}

export function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
