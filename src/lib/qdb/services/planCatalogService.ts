import { z } from "zod";
import { BUILTIN_FEATURE_KEYS } from "../catalog";
import { randomUuid } from "../crypto";
import { VERSION_RE } from "../featureGates";
import { adminRepository, entitlementRepository } from "../repositories";
import type { PlanFeatureInput } from "../repositories/adminRepository";
import { SAFE_TEXT_RE } from "../sanitize";
import { listCustomFeatures } from "./customFeatureService";
import { invalidateEntitlementCache, invalidatePlanCatalogCache } from "./entitlementService";
import { checkPaddlePrice, PADDLE_PRICE_ID_RE } from "./paddleService";
import { editablePolicy, getPlatformPolicy, savePlatformPolicy } from "./platformPolicyService";
import { toBool, toIso, type PlanWithFeatures } from "./types";
import { recordAuditLog } from "./userService";

/** Every feature a plan can switch on: tools, permissions inside tools, and admin-created features. */
async function planFeatureKeys(): Promise<string[]> {
    return [...BUILTIN_FEATURE_KEYS, ...(await listCustomFeatures()).map(f => f.key)];
}
export const PLAN_CURRENCIES = ["usd", "eur", "gbp", "inr", "bdt", "cad", "aud"] as const;
const PLAN_INTERVALS = ["month", "year"] as const;

export interface AdminPlanRow extends PlanWithFeatures {
    activeSubscribers: number;
    /** Every subscription on the plan, past ones included: a plan with any can't be deleted. */
    totalSubscriptions: number;
    isDefault: boolean;
    isTrialPlan: boolean;
}

export async function listPlansForAdmin(): Promise<AdminPlanRow[]> {
    const [rows, counts, totals, policy] = await Promise.all([
        entitlementRepository.listPlans({ includeInactive: true }),
        adminRepository.countActiveSubscribersByPlan(),
        adminRepository.countSubscriptionsByPlan(),
        getPlatformPolicy(),
    ]);
    const features = await entitlementRepository.listFeaturesForPlans(rows.map(r => r.id));
    const countMap = new Map(counts.map(c => [c.plan_id, Number(c.cnt)]));
    const totalMap = new Map(totals.map(c => [c.plan_id, Number(c.cnt)]));

    return rows.map(r => ({
        id: r.id,
        code: r.code,
        name: r.name,
        priceCents: Number(r.price_cents),
        currency: r.currency,
        billingInterval: r.billing_interval,
        stripePriceId: r.stripe_price_id,
        paddlePriceId: r.paddle_price_id ?? null,
        deviceLimit: Number(r.device_limit),
        description: r.description || "",
        isActive: toBool(r.is_active),
        isPublic: toBool(r.is_public),
        sortOrder: Number(r.sort_order ?? 0),
        badgeLabel: r.badge_label || null,
        features: features
            .filter(f => f.plan_id === r.id)
            .map(f => ({
                featureKey: f.feature_key,
                enabled: toBool(f.is_enabled),
                availableFrom: toIso(f.available_from),
                availableUntil: toIso(f.available_until),
                minVersion: f.min_extension_version || null,
            })),
        activeSubscribers: countMap.get(r.id) ?? 0,
        totalSubscriptions: totalMap.get(r.id) ?? 0,
        isDefault: r.code === policy.defaultPlanCode,
        isTrialPlan: r.code === policy.trial.planCode,
    }));
}

export async function getPlanForAdmin(planId: string): Promise<AdminPlanRow | null> {
    const plans = await listPlansForAdmin();
    return plans.find(p => p.id === planId) ?? null;
}

const planFormSchema = z.object({
    code: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9][a-z0-9_-]{1,31}$/, "Plan code: 2–32 lowercase letters, digits, - or _."),
    name: z
        .string()
        .trim()
        .min(2, "Plan name must be at least 2 characters.")
        .max(60, "Plan name must be at most 60 characters.")
        .refine(v => SAFE_TEXT_RE.test(v), "Plan name contains disallowed characters."),
    description: z.string().trim().max(300, "Description must be at most 300 characters."),
    price: z
        .string()
        .trim()
        .regex(/^\d{1,7}(\.\d{1,2})?$/, "Price must be a number like 0, 19 or 19.99.")
        .transform(v => Math.round(Number(v) * 100)),
    currency: z.enum(PLAN_CURRENCIES),
    billing_interval: z.enum(PLAN_INTERVALS),
    device_limit: z.coerce.number().int().min(1, "Device limit must be at least 1.").max(1000),
    stripe_price_id: z
        .string()
        .trim()
        .refine(v => v === "" || /^price_[A-Za-z0-9]{6,}$/.test(v), "Stripe price IDs look like price_123ABC.")
        .transform(v => v || null),
    paddle_price_id: z
        .string()
        .trim()
        .refine(v => v === "" || PADDLE_PRICE_ID_RE.test(v), "Paddle price IDs look like pri_01h8xce4x86pq3eppcmsch3nx.")
        .transform(v => v || null),
    badge_label: z
        .string()
        .trim()
        .max(40, "Badge must be at most 40 characters.")
        .refine(v => v === "" || SAFE_TEXT_RE.test(v), "Badge contains disallowed characters.")
        .transform(v => v || null),
    sort_order: z.coerce.number().int().min(-1000).max(1000),
    is_public: z.boolean(),
});

type PlanFormResult =
    | {
          ok: true;
          value: z.infer<typeof planFormSchema> & {
              features: PlanFeatureInput[];
          };
      }
    | { ok: false; message: string };

/** The datetime-local inputs send "YYYY-MM-DDTHH:mm" in UTC; blank means no gate. */
function parseGateDate(raw: string): Date | null | "invalid" {
    const v = raw.trim();
    if (!v) return null;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return "invalid";
    const d = new Date(`${v}:00.000Z`);
    return Number.isNaN(d.getTime()) ? "invalid" : d;
}

function parseGateFields(
    key: string,
    form: Record<string, string>,
):
    | { ok: true; value: Pick<PlanFeatureInput, "availableFrom" | "availableUntil" | "minVersion"> }
    | { ok: false; message: string } {
    const from = parseGateDate(form[`feature_${key}_from`] ?? "");
    const until = parseGateDate(form[`feature_${key}_until`] ?? "");
    if (from === "invalid" || until === "invalid") {
        return { ok: false, message: `${key}: use a valid start and end date.` };
    }
    if (from && until && until.getTime() <= from.getTime()) {
        return { ok: false, message: `${key}: the end date must be after the start date.` };
    }
    const minVersion = (form[`feature_${key}_minver`] ?? "").trim();
    if (minVersion && !VERSION_RE.test(minVersion)) {
        return { ok: false, message: `${key}: minimum version looks like 1.4.0.` };
    }
    return { ok: true, value: { availableFrom: from, availableUntil: until, minVersion: minVersion || null } };
}

/**
 * `featureKeys` are the features the form lists (tools, permissions and custom
 * features); a key the form doesn't send is saved as off.
 */
export function parsePlanForm(
    form: Record<string, string>,
    featureKeys: readonly string[] = BUILTIN_FEATURE_KEYS,
): PlanFormResult {
    const parsed = planFormSchema.safeParse({
        code: form.code ?? "",
        name: form.name ?? "",
        description: form.description ?? "",
        price: form.price ?? "0",
        currency: form.currency || "usd",
        billing_interval: form.billing_interval || "month",
        device_limit: form.device_limit || "1",
        stripe_price_id: form.stripe_price_id ?? "",
        paddle_price_id: form.paddle_price_id ?? "",
        badge_label: form.badge_label ?? "",
        sort_order: form.sort_order || "0",
        is_public: form.is_public === "on" || form.is_public === "true",
    });
    if (!parsed.success) {
        return { ok: false, message: parsed.error.issues[0]?.message || "Invalid plan details." };
    }

    const features: PlanFeatureInput[] = [];
    for (const key of featureKeys) {
        const gate = parseGateFields(key, form);
        if (!gate.ok) return gate;
        features.push({
            featureKey: key,
            enabled: form[`feature_${key}_enabled`] === "on",
            ...gate.value,
        });
    }
    return { ok: true, value: { ...parsed.data, features } };
}

async function refreshSubscriberCaches(userIds: string[]) {
    // One access-revision bump (in invalidatePlanCatalogCache) covers them all.
    await invalidatePlanCatalogCache();
    for (const id of userIds) {
        await invalidateEntitlementCache(id, { notifyClients: false });
    }
}

export async function createPlan(input: {
    form: Record<string, string>;
    actorUserId: string;
    ipAddress?: string;
}): Promise<{ ok: true; planId: string } | { ok: false; message: string }> {
    const parsed = parsePlanForm(input.form, await planFeatureKeys());
    if (!parsed.ok) return parsed;
    const v = parsed.value;

    if (await entitlementRepository.findPlanByCode(v.code)) {
        return { ok: false, message: `A plan with code "${v.code}" already exists.` };
    }
    if (v.paddle_price_id) {
        const mismatch = await checkPaddlePrice(v.paddle_price_id, {
            priceCents: v.price,
            currency: v.currency,
            billingInterval: v.billing_interval,
        });
        if (mismatch) return { ok: false, message: mismatch };
    }

    const planId = randomUuid();
    await adminRepository.insertPlan({
        id: planId,
        code: v.code,
        name: v.name,
        priceCents: v.price,
        currency: v.currency,
        billingInterval: v.billing_interval,
        stripePriceId: v.stripe_price_id,
        paddlePriceId: v.paddle_price_id,
        deviceLimit: v.device_limit,
        description: v.description,
        isPublic: v.is_public,
        sortOrder: v.sort_order,
        badgeLabel: v.badge_label,
        features: v.features,
    });
    await invalidatePlanCatalogCache();
    await recordAuditLog({
        actorUserId: input.actorUserId,
        action: "ADMIN_PLAN_CREATED",
        resourceType: "subscription_plans",
        resourceId: planId,
        details: { code: v.code, price_cents: v.price, interval: v.billing_interval },
        ipAddress: input.ipAddress,
    });
    if (input.form.make_default === "on") {
        await makeDefaultPlan({ planId, actorUserId: input.actorUserId, ipAddress: input.ipAddress });
    }
    return { ok: true, planId };
}

export async function updatePlan(input: {
    planId: string;
    form: Record<string, string>;
    actorUserId: string;
    ipAddress?: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
    const existing = await entitlementRepository.findPlanById(input.planId);
    if (!existing) return { ok: false, message: "Plan not found." };

    const parsed = parsePlanForm({ ...input.form, code: existing.code }, await planFeatureKeys());
    if (!parsed.ok) return parsed;
    const v = parsed.value;

    // Paddle charges its own price, so it must match what the plan shows. Checked
    // when the price, currency, interval or Paddle price changes (not on every
    // feature toggle, so an unreachable Paddle doesn't block other edits).
    const paddleChanged =
        v.paddle_price_id !== (existing.paddle_price_id ?? null) ||
        v.price !== Number(existing.price_cents) ||
        v.currency !== existing.currency ||
        v.billing_interval !== existing.billing_interval;
    if (v.paddle_price_id && paddleChanged) {
        const mismatch = await checkPaddlePrice(v.paddle_price_id, {
            priceCents: v.price,
            currency: v.currency,
            billingInterval: v.billing_interval,
        });
        if (mismatch) return { ok: false, message: mismatch };
    }

    const policy = await getPlatformPolicy();
    if (!v.is_public && existing.code === policy.trial.planCode && policy.trial.enabled) {
        return { ok: false, message: "This plan is used for free trials; disable trials or pick another trial plan before hiding it." };
    }

    const affected = await adminRepository.updatePlan({
        id: input.planId,
        name: v.name,
        priceCents: v.price,
        currency: v.currency,
        billingInterval: v.billing_interval,
        stripePriceId: v.stripe_price_id,
        paddlePriceId: v.paddle_price_id,
        deviceLimit: v.device_limit,
        description: v.description,
        isPublic: v.is_public,
        sortOrder: v.sort_order,
        badgeLabel: v.badge_label,
        features: v.features,
    });
    await refreshSubscriberCaches(affected);

    await recordAuditLog({
        actorUserId: input.actorUserId,
        action: "ADMIN_PLAN_UPDATED",
        resourceType: "subscription_plans",
        resourceId: input.planId,
        details: {
            code: existing.code,
            price_cents: { from: Number(existing.price_cents), to: v.price },
            subscribers_updated: affected.length,
        },
        ipAddress: input.ipAddress,
    });
    // Unticking the box doesn't clear the default: there must always be one,
    // so it moves only when another plan is made the default.
    if (input.form.make_default === "on" && existing.code !== policy.defaultPlanCode) {
        const made = await makeDefaultPlan({ planId: input.planId, actorUserId: input.actorUserId, ipAddress: input.ipAddress });
        if (!made.ok) return made;
    }
    return { ok: true };
}

/**
 * Deletes a plan for good. Only a plan nobody has ever subscribed to can go:
 * the subscription and billing history point at it. Otherwise the message
 * says who is on it and to archive it (or move its members) instead.
 */
export async function deletePlan(input: {
    planId: string;
    actorUserId: string;
    ipAddress?: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
    const plan = await entitlementRepository.findPlanById(input.planId);
    if (!plan) return { ok: false, message: "Plan not found." };
    const block = await planDeleteBlocker(plan.id, plan.code);
    if (block) return { ok: false, message: block };

    if (!(await adminRepository.deletePlan(plan.id))) {
        return { ok: false, message: "Someone subscribed to this plan a moment ago, so it was not deleted. Archive it instead." };
    }
    await invalidatePlanCatalogCache();
    await recordAuditLog({
        actorUserId: input.actorUserId,
        action: "ADMIN_PLAN_DELETED",
        resourceType: "subscription_plans",
        resourceId: plan.id,
        details: { code: plan.code, name: plan.name },
        ipAddress: input.ipAddress,
    });
    return { ok: true };
}

/** Why a plan can't be deleted right now, or null when it can. Shown on the plan page before anyone tries. */
export async function planDeleteBlocker(planId: string, code: string): Promise<string | null> {
    const policy = await getPlatformPolicy();
    if (code === policy.defaultPlanCode) {
        return "This is the default plan for new sign-ups. Make another plan the default before deleting it.";
    }
    if (code === policy.trial.planCode && policy.trial.enabled) {
        return "This plan is used for free trials. Choose another trial plan on Access & sign-in first.";
    }
    const subs = await adminRepository.countSubscriptionsForPlan(planId);
    if (subs.current > 0) {
        const who = subs.current === 1 ? "1 member is" : `${subs.current} members are`;
        return `${who} on this plan. Move them to another plan from their user page, or archive the plan so nobody new can choose it.`;
    }
    if (subs.total > 0) {
        const n = subs.total === 1 ? "1 past subscription" : `${subs.total} past subscriptions`;
        return `This plan has ${n} in its billing history, so it can't be deleted. Archive it instead.`;
    }
    return null;
}

export async function setPlanArchived(input: {
    planId: string;
    archived: boolean;
    actorUserId: string;
    ipAddress?: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
    const plan = await entitlementRepository.findPlanById(input.planId);
    if (!plan) return { ok: false, message: "Plan not found." };
    const policy = await getPlatformPolicy();
    if (input.archived && plan.code === policy.defaultPlanCode) {
        return { ok: false, message: "The default plan cannot be archived. Choose another default first." };
    }
    if (input.archived && plan.code === policy.trial.planCode && policy.trial.enabled) {
        return { ok: false, message: "This plan is used for free trials. Change the trial plan first." };
    }

    await adminRepository.setPlanActive(input.planId, !input.archived);
    await invalidatePlanCatalogCache();
    await recordAuditLog({
        actorUserId: input.actorUserId,
        action: input.archived ? "ADMIN_PLAN_ARCHIVED" : "ADMIN_PLAN_RESTORED",
        resourceType: "subscription_plans",
        resourceId: input.planId,
        details: { code: plan.code },
        ipAddress: input.ipAddress,
    });
    return { ok: true };
}

export async function makeDefaultPlan(input: {
    planId: string;
    actorUserId: string;
    ipAddress?: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
    const plan = await entitlementRepository.findPlanById(input.planId);
    if (!plan || !toBool(plan.is_active)) {
        return { ok: false, message: "Only an active plan can be the default." };
    }
    const policy = await getPlatformPolicy();
    await savePlatformPolicy({
        next: { ...editablePolicy(policy), defaultPlanCode: plan.code },
        actorUserId: input.actorUserId,
        ipAddress: input.ipAddress,
    });
    return { ok: true };
}
