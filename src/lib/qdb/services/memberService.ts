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

import { EXTENSION_TOOLS, PLAN_PERMISSIONS } from "../catalog";
import { mapLink, type RequestGeo } from "../geo";
import { lookupIp, withPlaces } from "../geoip";
import {
    billingRepository,
    memberRepository,
    userRepository,
} from "../repositories";
import { allowedToolIds, planToolIds } from "./accessPolicyService";
import { listCustomFeatures } from "./customFeatureService";
import { findActivePlan, getEffectiveEntitlements } from "./entitlementService";
import { getPlatformPolicy } from "./platformPolicyService";
import { getMemberUsage } from "./usageService";
import { toSafeUserDto } from "./userService";

const PAID = new Set(["paid", "succeeded", "completed"]);
const LIVE_SUBSCRIPTION = new Set(["active", "trialing", "past_due"]);
const CLIENT_LABELS: Record<string, string> = {
    vscode: "VS Code",
    desktop: "Desktop app",
};
const SURFACE_LABELS: Record<string, string> = {
    web: "web portal",
    vscode: "VS Code",
};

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
async function placeWithMap(
    place: RequestGeo,
    ip: string | null | undefined,
): Promise<MemberPlace> {
    if (!place.country) return { ...place, mapUrl: null };
    const found = ip ? await lookupIp(ip) : null;
    const coords = found && found.country === place.country ? found : null;
    return { ...place, mapUrl: mapLink(place, coords) };
}

/**
 * What the member's next lease would list, worked out as `issueClientLease`
 * does (version gates aside): their plan's tools and actions with admin
 * overrides and date windows, or in "Login only" mode without a plan, the
 * default plan's.
 */
async function memberAccess(userId: string) {
    const [entitlements, policy, custom] = await Promise.all([
        getEffectiveEntitlements(userId),
        getPlatformPolicy(),
        listCustomFeatures(),
    ]);
    const status = entitlements.subscription.status;
    const onPlan = status === "active" || status === "trialing";
    let via: "plan" | "default_plan" | "none" = onPlan ? "plan" : "none";
    let planName: string | null = onPlan
        ? entitlements.subscription.planName || null
        : null;
    let fallback: string[] | null = null;
    if (!onPlan && policy.planMode === "login_only") {
        const plan = await findActivePlan(policy.defaultPlanCode);
        fallback = plan ? planToolIds(plan) : null;
        planName = plan?.name ?? null;
        via = "default_plan";
    }
    const on = new Set(allowedToolIds(entitlements, policy, fallback));
    // An action is usable only inside a tool they have; the rest of the
    // switched-on actions are counted apart so the list isn't overstated.
    const inTheirTools = (p: (typeof PLAN_PERMISSIONS)[number]) =>
        p.tools.length === 0 || p.tools.some(t => on.has(t));
    const actionsOn = PLAN_PERMISSIONS.filter(p => on.has(p.key));
    return {
        via,
        planName,
        keys: [...on],
        tools: EXTENSION_TOOLS.filter(t => on.has(t.key)).map(t => t.name),
        toolTotal: EXTENSION_TOOLS.length,
        actions: actionsOn.filter(inTheirTools).map(p => p.name),
        actionsOutsideTools: actionsOn.filter(p => !inTheirTools(p)).length,
        // Actions inside tools they have that the plan withholds: the ones they see locked.
        locked: PLAN_PERMISSIONS.filter(
            p => !on.has(p.key) && p.tools.some(t => on.has(t)),
        ).map(p => p.name),
        perks: custom.filter(f => on.has(f.key)).map(f => f.name),
        // Switched on in the plan but outside their date window right now.
        waiting: Object.entries(entitlements.features)
            .filter(([, f]) => f.gated)
            .map(
                ([key]) =>
                    EXTENSION_TOOLS.find(t => t.key === key)?.name ??
                    PLAN_PERMISSIONS.find(p => p.key === key)?.name ??
                    key,
            ),
        deviceLimit: entitlements.device.device_limit,
    };
}

export async function getMemberProfile(
    userId: string,
    days: number,
    now: number = Date.now(),
) {
    const userRow = await userRepository.findById(userId);
    if (!userRow) return null;

    const [
        user,
        providers,
        subscriptions,
        payments,
        overrides,
        deviceRows,
        webRows,
        signInRows,
        placeRows,
        latestSession,
        audit,
        security,
        usage,
        access,
        appRows,
    ] = await Promise.all([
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
        memberAccess(userId),
        memberRepository.appSessions(userId),
    ]);

    // ── devices, with the place of their last renewal ──
    const devices = await Promise.all(
        deviceRows.map(async d => {
            let place: RequestGeo = {
                country: d.last_country,
                region: d.last_region,
                city: d.last_city,
            };
            if (!place.country && d.last_ip) {
                const found = await lookupIp(d.last_ip);
                if (found)
                    place = {
                        country: found.country,
                        region: found.region,
                        city: found.city,
                    };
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
                uninstalledAt: iso(d.uninstalled_at),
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
                place: found
                    ? {
                          country: found.country,
                          region: found.region,
                          city: found.city,
                      }
                    : { country: null, region: null, city: null },
            };
        }),
    );

    // Sign-in places: rows kept their address when no place was saved; look those up and merge.
    const placeMap = new Map<
        string,
        {
            country: string | null;
            region: string | null;
            city: string | null;
            signIns: number;
            firstAt: string;
            lastAt: string;
            ip: string | null;
        }
    >();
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
            placeMap.set(key, {
                country: p.country,
                region: p.region,
                city: p.city,
                signIns: Number(p.sign_ins),
                firstAt,
                lastAt,
                ip: p.ip_address,
            });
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
    const placedSignIn = signIns.find(
        s => s.status === "success" && s.place.country,
    );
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
    const currentLocation: CurrentLocation | null = newest
        ? { ...newest, ...(await placeWithMap(newest, newest.ip)) }
        : null;
    const countries = new Set(
        [
            ...signInPlaces.map(p => p.country),
            ...devices.map(d => d.place.country),
        ].filter(Boolean),
    );

    // ── plan and money ──
    const current =
        subscriptions.find(s => LIVE_SUBSCRIPTION.has(s.status)) ?? null;
    const lifetimeCents = payments
        .filter(p => PAID.has(p.status))
        .reduce((sum, p) => sum + Number(p.amount_cents), 0);
    const currency =
        payments.find(p => PAID.has(p.status))?.currency ??
        current?.currency ??
        "usd";

    const appSessions = appRows.map(a => ({
        id: a.family_id,
        device: a.device_name,
        os: a.platform,
        signedInAt: iso(a.signed_in_at),
        lastRefreshAt: iso(a.last_refresh_at),
        expiresAt: iso(a.expires_at),
        refreshes: Number(a.refreshes),
        live: Boolean(Number(a.live)),
    }));

    // Last active: the newest moment any app, browser or usage batch was seen.
    const lastActiveAt =
        [
            ...devices.map(d => d.lastSeenAt),
            ...webSessions.map(w => w.lastSeenAt),
            usage?.allTime.lastAt ?? null,
            signIns[0]?.at ?? null,
        ]
            .filter((v): v is string => Boolean(v))
            .sort()
            .at(-1) ?? null;

    return {
        user,
        lastActiveAt,
        access,
        appSessions,
        providers: providers.map(p => ({
            provider: p.provider,
            linkedAt: iso(p.created_at),
        })),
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
                  cancelAtPeriodEnd: Boolean(
                      Number(current.cancel_at_period_end),
                  ),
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
        overrides: overrides.map(o => ({
            key: o.feature_key,
            enabled: Boolean(Number(o.is_enabled)),
            at: iso(o.updated_at),
        })),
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

export type MemberProfile = NonNullable<
    Awaited<ReturnType<typeof getMemberProfile>>
>;
