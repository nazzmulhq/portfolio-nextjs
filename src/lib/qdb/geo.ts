/**
 * Where a request came from, from the geolocation headers the hosting platform
 * adds (Netlify `x-nf-geo` / `x-country`, Cloudflare `cf-ipcountry`, Vercel
 * `x-vercel-ip-country` / `x-vercel-ip-city`). No IP lookup service is called
 * and no IP is sent anywhere. Without such a header (local development, another
 * host) all are null, and `locateRequest()` in geoip.ts falls back to the
 * offline IP database. The headers are only as trustworthy as the proxy in
 * front of the app, so this is for display and counts, never for access.
 */

export interface RequestGeo {
    /** ISO 3166-1 alpha-2, upper case. */
    country: string | null;
    /** State, province or division, when known. */
    region: string | null;
    city: string | null;
}

/** A request's address and place, saved on a device at each lease renewal. */
export interface DeviceLocation extends RequestGeo {
    ip: string | null;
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

function cleanPlace(value: unknown): string | null {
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

/** Netlify's `x-nf-geo`: base64 JSON like {"city":"Dhaka","country":{"code":"BD"},"subdivision":{"name":"Dhaka Division"}}. */
function netlifyGeo(raw: string | null): RequestGeo | null {
    if (!raw || raw.length > 4096) return null;
    try {
        const parsed = JSON.parse(Buffer.from(raw, "base64").toString("utf8")) as {
            city?: unknown;
            country?: { code?: unknown } | unknown;
            subdivision?: { name?: unknown } | unknown;
        };
        const country =
            parsed.country && typeof parsed.country === "object"
                ? cleanCountry((parsed.country as { code?: unknown }).code)
                : cleanCountry(parsed.country);
        const region =
            parsed.subdivision && typeof parsed.subdivision === "object"
                ? cleanPlace((parsed.subdivision as { name?: unknown }).name)
                : null;
        return country ? { country, region, city: cleanPlace(parsed.city) } : null;
    } catch {
        return null;
    }
}

export function geoFromHeaders(headers: HeaderSource): RequestGeo {
    const netlify = netlifyGeo(headers.get("x-nf-geo"));
    if (netlify) return netlify;
    const vercel = cleanCountry(headers.get("x-vercel-ip-country"));
    if (vercel) return { country: vercel, region: null, city: cleanPlace(headers.get("x-vercel-ip-city")) };
    const country = cleanCountry(headers.get("x-country")) ?? cleanCountry(headers.get("cf-ipcountry"));
    return { country, region: null, city: null };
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

/** "Dhaka, Dhaka Division, Bangladesh"; repeats dropped ("Dhaka, Bangladesh" when the region is the city's name). */
export function formatPlace(country: string | null | undefined, region?: string | null, city?: string | null): string {
    if (!country) return "Unknown";
    const parts: string[] = [];
    if (city) parts.push(city);
    if (region && !(city && region.toLowerCase().startsWith(city.toLowerCase().replace(/\s*\(.*\)$/, "")))) parts.push(region);
    parts.push(countryName(country));
    return parts.join(", ");
}

/**
 * An OpenStreetMap link for a place: a pin on the coordinates when the IP
 * database gave them, else a search for the place's name. Null without a country.
 */
export function mapLink(
    place: { country: string | null; region?: string | null; city?: string | null },
    coords?: { latitude: number | null; longitude: number | null } | null,
): string | null {
    if (!place.country) return null;
    if (coords && coords.latitude !== null && coords.longitude !== null) {
        const lat = coords.latitude.toFixed(4);
        const lon = coords.longitude.toFixed(4);
        return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=11/${lat}/${lon}`;
    }
    return `https://www.openstreetmap.org/search?query=${encodeURIComponent(formatPlace(place.country, place.region, place.city))}`;
}
