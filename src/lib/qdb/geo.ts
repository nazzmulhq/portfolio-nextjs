/**
 * Where a request came from, from the geolocation headers the hosting platform
 * adds (Netlify `x-nf-geo` / `x-country`, Cloudflare `cf-ipcountry`, Vercel
 * `x-vercel-ip-country` / `x-vercel-ip-city`). No IP lookup service is called
 * and no IP is sent anywhere. Without such a header (local development, another
 * host) both are null. The headers are only as trustworthy as the proxy in
 * front of the app, so this is for display and counts, never for access.
 */

export interface RequestGeo {
    /** ISO 3166-1 alpha-2, upper case. */
    country: string | null;
    city: string | null;
}

type HeaderSource = { get(name: string): string | null };

const COUNTRY_RE = /^[A-Z]{2}$/;
// Cloudflare's "unknown" and "Tor" codes.
const NOT_A_COUNTRY = new Set(["XX", "T1"]);

function cleanCountry(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const code = value.trim().toUpperCase();
    return COUNTRY_RE.test(code) && !NOT_A_COUNTRY.has(code) ? code : null;
}

function cleanCity(value: unknown): string | null {
    if (typeof value !== "string") return null;
    let city = value.trim();
    try {
        city = decodeURIComponent(city);
    } catch {
        // Keep it as sent.
    }
    // Letters, marks, spaces and the punctuation place names use.
    city = city.replace(/[^\p{L}\p{M}\p{N} .,'()-]/gu, "").trim().slice(0, 96);
    return city || null;
}

/** Netlify's `x-nf-geo`: base64 JSON like {"city":"Dhaka","country":{"code":"BD"}}. */
function netlifyGeo(raw: string | null): RequestGeo | null {
    if (!raw || raw.length > 4096) return null;
    try {
        const parsed = JSON.parse(Buffer.from(raw, "base64").toString("utf8")) as {
            city?: unknown;
            country?: { code?: unknown } | unknown;
        };
        const country =
            parsed.country && typeof parsed.country === "object"
                ? cleanCountry((parsed.country as { code?: unknown }).code)
                : cleanCountry(parsed.country);
        return country ? { country, city: cleanCity(parsed.city) } : null;
    } catch {
        return null;
    }
}

export function geoFromHeaders(headers: HeaderSource): RequestGeo {
    const netlify = netlifyGeo(headers.get("x-nf-geo"));
    if (netlify) return netlify;
    const vercel = cleanCountry(headers.get("x-vercel-ip-country"));
    if (vercel) return { country: vercel, city: cleanCity(headers.get("x-vercel-ip-city")) };
    const country = cleanCountry(headers.get("x-country")) ?? cleanCountry(headers.get("cf-ipcountry"));
    return { country, city: null };
}

/** A country's English name ("Bangladesh"), or the code when the runtime has no name for it. */
export function countryName(code: string | null | undefined): string {
    if (!code) return "Unknown";
    try {
        return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
    } catch {
        return code;
    }
}
