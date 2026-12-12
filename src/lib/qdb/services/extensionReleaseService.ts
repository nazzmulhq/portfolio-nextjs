import { compareVersions, VERSION_RE } from "../featureGates";
import { qdbLogger } from "../logger";

/**
 * The newest QuickDB extension version members can install: VS Code reads the
 * Visual Studio Marketplace, Cursor, Windsurf and VSCodium read Open VSX. A
 * version counts as published only once both stores have it, so requiring it
 * never locks out an editor that can't update yet.
 */
export interface PublishedVersions {
    marketplace: string | null;
    openVsx: string | null;
    /** The lower of the two; null unless both stores answered. */
    both: string | null;
}

const MARKETPLACE_QUERY = "https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery";
const MARKETPLACE_ID = "QuickDB.quickdb";
const OPEN_VSX_URL = "https://open-vsx.org/api/QuickDB/quickdb";
const PRE_RELEASE_KEY = "Microsoft.VisualStudio.Code.PreRelease";

const TIMEOUT_MS = 3_000;
/** A good answer is kept an hour: a new release starts being required within that. */
const OK_TTL_MS = 60 * 60_000;
/** A store that didn't answer is asked again after five minutes. */
const FAIL_TTL_MS = 5 * 60_000;

const globalForReleases = globalThis as unknown as {
    __qdbPublished?: { value: PublishedVersions; expiresAt: number };
    __qdbPublishedPending?: Promise<PublishedVersions>;
};

type MarketplaceVersion = { version?: string; properties?: { key?: string; value?: string }[] };

/** The newest stable version in a Marketplace query answer (versions come newest first). */
export function newestMarketplaceVersion(body: unknown): string | null {
    const ext = (body as { results?: { extensions?: { versions?: MarketplaceVersion[] }[] }[] })?.results?.[0]
        ?.extensions?.[0];
    for (const v of ext?.versions ?? []) {
        const preRelease = v.properties?.some(p => p.key === PRE_RELEASE_KEY && p.value === "true");
        if (!preRelease && typeof v.version === "string" && VERSION_RE.test(v.version)) return v.version;
    }
    return null;
}

/** Open VSX's default answer is the latest stable version. */
export function newestOpenVsxVersion(body: unknown): string | null {
    const version = (body as { version?: unknown })?.version;
    return typeof version === "string" && VERSION_RE.test(version) ? version : null;
}

export function lowerVersion(a: string | null, b: string | null): string | null {
    if (!a || !b) return null;
    return (compareVersions(a, b) ?? 0) <= 0 ? a : b;
}

async function fetchJson(url: string, init?: RequestInit): Promise<unknown> {
    const res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`${url} answered ${res.status}`);
    return res.json();
}

async function fetchPublishedVersions(): Promise<PublishedVersions> {
    const [marketplace, openVsx] = await Promise.all([
        fetchJson(MARKETPLACE_QUERY, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json;api-version=7.2-preview.1" },
            // filterType 7 = extension name; flags 0x1 | 0x10 = versions with their properties.
            body: JSON.stringify({ filters: [{ criteria: [{ filterType: 7, value: MARKETPLACE_ID }] }], flags: 0x11 }),
        })
            .then(newestMarketplaceVersion)
            .catch(err => {
                qdbLogger.warn("marketplace_version_unavailable", { message: String(err) });
                return null;
            }),
        fetchJson(OPEN_VSX_URL)
            .then(newestOpenVsxVersion)
            .catch(err => {
                qdbLogger.warn("open_vsx_version_unavailable", { message: String(err) });
                return null;
            }),
    ]);
    return { marketplace, openVsx, both: lowerVersion(marketplace, openVsx) };
}

/** The published versions, cached; never throws (a store that fails reads as null). */
export async function getPublishedVersions(): Promise<PublishedVersions> {
    const cached = globalForReleases.__qdbPublished;
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    globalForReleases.__qdbPublishedPending ??= fetchPublishedVersions()
        .then(value => {
            globalForReleases.__qdbPublished = {
                value,
                expiresAt: Date.now() + (value.both ? OK_TTL_MS : FAIL_TTL_MS),
            };
            return value;
        })
        .finally(() => {
            globalForReleases.__qdbPublishedPending = undefined;
        });
    return globalForReleases.__qdbPublishedPending;
}
