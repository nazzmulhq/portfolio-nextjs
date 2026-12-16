/**
 * The admin's member page (`/quickdb/admin/users/<id>`): one account's profile,
 * where they are now and where they signed in, plan and payments, devices,
 * portal sessions, sign-ins, feature usage step by step, and the audit and
 * security log entries about them.
 *
 * "Current location" is the newest place seen for the member: a device's lease
 * renewal (about every two minutes while the extension or desktop app is open,
 * migration 0016), a sign-in or an app session. Places come from the host's geo
 * headers or the offline IP database (geoip.ts), so they are approximate.
 */

import { mapLink, type RequestGeo } from "../geo";
import { lookupIp, withPlaces } from "../geoip";
import { billingRepository, memberRepository, userRepository } from "../repositories";
import { getMemberUsage } from "./usageService";
import { toSafeUserDto } from "./userService";

const PAID = new Set(["paid", "succeeded", "completed"]);
const LIVE_SUBSCRIPTION = new Set(["active", "trialing", "past_due"]);
const CLIENT_LABELS: Record<string, string> = { vscode: "VS Code", desktop: "Desktop app" };
const SURFACE_LABELS: Record<string, string> = { web: "web portal", vscode: "VS Code" };

export interface MemberPlace extends RequestGeo {
    /** OpenStreetMap: a pin from the IP database, else a search for the place's name. */
    mapUrl: string | null;
}

export interface CurrentLocation extends MemberPlace {
    at: string;
    /** Where it was seen: "VS Code on Work laptop", "Sign-in (web portal)", "Desktop app session". */
    source: string;
    ip: string | null;
}

function iso(value: Date | string | null | undefined): string | null {
    if (!value) return null;
    const d = value instanceof Date ? value : new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** A place with its map link; coordinates only when the IP database puts the address in the same country. */
async function placeWithMap(place: RequestGeo, ip: string | null | undefined): Promise<MemberPlace> {
    if (!place.country) return { ...place, mapUrl: null };
    const found = ip ? await lookupIp(ip) : null;
    const coords = found && found.country === place.country ? found : null;
    return { ...place, mapUrl: mapLink(place, coords) };
}

export async function getMemberProfile(userId: string, days: number, now: number = Date.now()) {
    const userRow = await userRepository.findById(userId);
    if (!userRow) return null;

    const [user, providers, subscriptions, payments, overrides, deviceRows, webRows, signInRows, placeRows, latestSession, audit, security, usage] =
        await Promise.all([
            toSafeUserDto(userRow),
            memberRepository.oauthProviders(userId),
            memberRepository.subscriptions(userId),
            billingRepository.listPaymentsForUser(userId, 25),
            memberRepository.entitlementOverrides(userId),
            memberRepository.devices(userId),
            memberRepository.webSessions(userId),
            memberRepository.signIns(userId, 30),
            memberRepository.signInPlaces(userId),
            memberRepository.latestPlacedUsageSession(userId),
            memberRepository.auditEntries(userId),
            memberRepository.securityEvents(userId),
            getMemberUsage(userId, days),
        ]);

    // ── devices, with the place of their last renewal ──
    const devices = await Promise.all(
        deviceRows.map(async d => {
            let place: RequestGeo = { country: d.last_country, region: d.last_region, city: d.last_city };
            if (!place.country && d.last_ip) {
                const found = await lookupIp(d.last_ip);
                if (found) place = { country: found.country, region: found.region, city: found.city };
            }
            const active = Boolean(Number(d.is_active)) && !d.revoked_at;
            return {
                id: d.id,
                name: d.device_name,
                os: d.platform,
                version: d.extension_version,
                app: d.client ? (CLIENT_LABELS[d.client] ?? d.client) : null,
                active,
                firstSeenAt: iso(d.created_at),
                lastSeenAt: iso(d.last_seen_at),
                revokedAt: iso(d.revoked_at),
                ip: d.last_ip,
                locatedAt: iso(d.last_located_at),
                place: await placeWithMap(place, d.last_ip),
            };
        }),
    );

    // ── sign-ins and portal sessions, filled in from their IP where no place was saved ──
    const signIns = (await withPlaces(signInRows)).map(r => ({
        id: r.id,
        provider: r.provider,
        surface: r.surface,
        status: r.status,
        ip: r.ip_address,
        userAgent: r.user_agent,
        place: { country: r.country, region: r.region, city: r.city },
        at: iso(r.created_at) as string,
    }));

    const webSessions = await Promise.all(
        webRows.map(async w => {
            const found = await lookupIp(w.ip_address);
            return {
                id: w.id,
                ip: w.ip_address,
                userAgent: w.user_agent,
                createdAt: iso(w.created_at),
                lastSeenAt: iso(w.last_seen_at),
                expiresAt: iso(w.expires_at),
                live: !w.revoked_at && new Date(w.expires_at).getTime() > now,
                place: found ? { country: found.country, region: found.region, city: found.city } : { country: null, region: null, city: null },
            };
        }),
    );

    // Sign-in places: rows kept their address when no place was saved; look those up and merge.
    const placeMap = new Map<string, { country: string | null; region: string | null; city: string | null; signIns: number; firstAt: string; lastAt: string; ip: string | null }>();
    for (const p of await withPlaces(placeRows)) {
        const key = `${p.country ?? ""}|${p.region ?? ""}|${p.city ?? ""}`;
        const firstAt = iso(p.first_at) as string;
        const lastAt = iso(p.last_at) as string;
        const prev = placeMap.get(key);
        if (prev) {
            prev.signIns += Number(p.sign_ins);
            if (firstAt < prev.firstAt) prev.firstAt = firstAt;
            if (lastAt > prev.lastAt) prev.lastAt = lastAt;
        } else {
            placeMap.set(key, { country: p.country, region: p.region, city: p.city, signIns: Number(p.sign_ins), firstAt, lastAt, ip: p.ip_address });
        }
    }
    const signInPlaces = await Promise.all(
        [...placeMap.values()]
            .sort((a, b) => b.lastAt.localeCompare(a.lastAt))
            .slice(0, 15)
            .map(async p => ({ ...p, ...(await placeWithMap(p, p.ip)) })),
    );

    // ── current location: the newest place seen anywhere ──
    const candidates: Omit<CurrentLocation, "mapUrl">[] = [];
    for (const d of devices) {
        if (d.place.country && d.locatedAt) {
            candidates.push({
                ...d.place,
                at: d.locatedAt,
                source: `${d.app ?? "App"} on ${d.name}`,
                ip: d.ip,
            });
        }
    }
    const placedSignIn = signIns.find(s => s.status === "success" && s.place.country);
    if (placedSignIn) {
        candidates.push({
            ...placedSignIn.place,
            at: placedSignIn.at,
            source: `Sign-in (${SURFACE_LABELS[placedSignIn.surface] ?? placedSignIn.surface})`,
            ip: placedSignIn.ip,
        });
    }
    if (latestSession) {
        candidates.push({
            country: latestSession.country,
            region: latestSession.region,
            city: latestSession.city,
            at: iso(latestSession.last_event_at) as string,
            source: `${CLIENT_LABELS[latestSession.client] ?? latestSession.client} session`,
            ip: null,
        });
    }
    candidates.sort((a, b) => b.at.localeCompare(a.at));
    const newest = candidates[0];
    const currentLocation: CurrentLocation | null = newest ? { ...newest, ...(await placeWithMap(newest, newest.ip)) } : null;
    const countries = new Set([...signInPlaces.map(p => p.country), ...devices.map(d => d.place.country)].filter(Boolean));

    // ── plan and money ──
    const current = subscriptions.find(s => LIVE_SUBSCRIPTION.has(s.status)) ?? null;
    const lifetimeCents = payments.filter(p => PAID.has(p.status)).reduce((sum, p) => sum + Number(p.amount_cents), 0);
    const currency = payments.find(p => PAID.has(p.status))?.currency ?? current?.currency ?? "usd";

    return {
        user,
        providers: providers.map(p => ({ provider: p.provider, linkedAt: iso(p.created_at) })),
        currentLocation,
        countriesSeen: countries.size,
        signInPlaces,
        signIns,
        webSessions,
        devices,
        subscription: current
            ? {
                  planName: current.plan_name,
                  planCode: current.plan_code,
                  priceCents: Number(current.price_cents),
                  currency: current.currency,
                  interval: current.billing_interval,
                  status: current.status,
                  startedAt: iso(current.created_at),
                  periodEnd: iso(current.current_period_end),
                  trialEnd: iso(current.trial_end),
                  cancelAtPeriodEnd: Boolean(Number(current.cancel_at_period_end)),
                  provider: current.provider,
              }
            : null,
        subscriptionHistory: subscriptions.map(s => ({
            id: s.id,
            planName: s.plan_name,
            status: s.status,
            startedAt: iso(s.created_at),
            periodEnd: iso(s.current_period_end),
            provider: s.provider,
        })),
        payments: payments.map(p => ({
            id: p.id,
            amountCents: Number(p.amount_cents),
            currency: p.currency,
            status: p.status,
            planName: p.plan_name,
            at: iso(p.paid_at ?? p.created_at),
        })),
        lifetime: { cents: lifetimeCents, currency },
        overrides: overrides.map(o => ({ key: o.feature_key, enabled: Boolean(Number(o.is_enabled)), at: iso(o.updated_at) })),
        audit: audit.map(a => ({
            id: a.id,
            action: a.action,
            resource: a.resource_type,
            byThisMember: a.actor_user_id === userId,
            actor: a.actor_name || a.actor_email,
            at: iso(a.created_at) as string,
        })),
        security: security.map(e => ({
            id: e.id,
            type: e.event_type,
            severity: e.severity,
            ip: e.ip_address,
            path: e.request_path,
            at: iso(e.created_at) as string,
        })),
        usage,
    };
}

export type MemberProfile = NonNullable<Awaited<ReturnType<typeof getMemberProfile>>>;
