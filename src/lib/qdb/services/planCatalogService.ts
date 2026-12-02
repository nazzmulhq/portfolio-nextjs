import { z } from "zod";
import { FEATURE_DESCRIPTIONS } from "../catalog";
import { randomUuid } from "../crypto";
import { VERSION_RE } from "../featureGates";
import { adminRepository, entitlementRepository } from "../repositories";
import type { PlanFeatureInput } from "../repositories/adminRepository";
import { SAFE_TEXT_RE } from "../sanitize";
import { invalidateEntitlementCache, invalidatePlanCatalogCache } from "./entitlementService";
import { editablePolicy, getPlatformPolicy, savePlatformPolicy } from "./platformPolicyService";
import { toBool, toIso, type PlanWithFeatures } from "./types";
import { recordAuditLog } from "./userService";

export const PLAN_FEATURE_KEYS = Object.keys(FEATURE_DESCRIPTIONS);
export const PLAN_CURRENCIES = ["usd", "eur", "gbp", "inr", "bdt", "cad", "aud"] as const;
export const PLAN_INTERVALS = ["month", "year"] as const;

export interface AdminPlanRow extends PlanWithFeatures {
    activeSubscribers: number;
    isDefault: boolean;
    isTrialPlan: boolean;
}

export async function listPlansForAdmin(): Promise<AdminPlanRow[]> {
    const [rows, counts, policy] = await Promise.all([
        entitlementRepository.listPlans({ includeInactive: true }),
        adminRepository.countActiveSubscribersByPlan(),
        getPlatformPolicy(),
    ]);
    const features = await entitlementRepository.listFeaturesForPlans(rows.map(r => r.id));
    const countMap = new Map(counts.map(c => [c.plan_id, Number(c.cnt)]));

    return rows.map(r => ({
        id: r.id,
        code: r.code,
        name: r.name,
        priceCents: Number(r.price_cents),
        currency: r.currency,
        billingInterval: r.billing_interval,
        stripePriceId: r.stripe_price_id,
        deviceLimit: Number(r.device_limit),
        storageLimitMb: Number(r.storage_limit_mb),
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
                limitValue: f.limit_value === null ? null : Number(f.limit_value),
                availableFrom: toIso(f.available_from),
                availableUntil: toIso(f.available_until),
                minVersion: f.min_extension_version || null,
            })),
        activeSubscribers: countMap.get(r.id) ?? 0,
        isDefault: r.code === policy.defaultPlanCode,
        isTrialPlan: r.code === policy.trial.planCode,
    }));
}

export async function getPlanForAdmin(planId: string): Promise<AdminPlanRow | null> {
    const plans = await listPlansForAdmin();
    return plans.find(p => p.id === planId) ?? null;
}

const optionalInt = (min: number, max: number) =>
    z
        .string()
        .trim()
        .transform(v => (v === "" ? null : Number(v)))
        .refine(v => v === null || (Number.isInteger(v) && v >= min && v <= max), {
            message: `Must be a whole number between ${min} and ${max}, or blank for unlimited.`,
        });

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
    storage_limit_mb: z.coerce.number().int().min(0).max(10_000_000),
    stripe_price_id: z
        .string()
        .trim()
        .refine(v => v === "" || /^price_[A-Za-z0-9]{6,}$/.test(v), "Stripe price IDs look like price_123ABC.")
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

export type PlanFormResult =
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

export function parsePlanForm(form: Record<string, string>): PlanFormResult {
    const parsed = planFormSchema.safeParse({
        code: form.code ?? "",
        name: form.name ?? "",
        description: form.description ?? "",
        price: form.price ?? "0",
        currency: form.currency || "usd",
        billing_interval: form.billing_interval || "month",
        device_limit: form.device_limit || "1",
        storage_limit_mb: form.storage_limit_mb || "0",
        stripe_price_id: form.stripe_price_id ?? "",
        badge_label: form.badge_label ?? "",
        sort_order: form.sort_order || "0",
        is_public: form.is_public === "on" || form.is_public === "true",
    });
    if (!parsed.success) {
        return { ok: false, message: parsed.error.issues[0]?.message || "Invalid plan details." };
    }

    const limitSchema = optionalInt(0, 10_000_000);
    const features: PlanFeatureInput[] = [];
    for (const key of PLAN_FEATURE_KEYS) {
        const limit = limitSchema.safeParse(form[`feature_${key}_limit`] ?? "");
        if (!limit.success) {
            return { ok: false, message: `${key}: ${limit.error.issues[0]?.message}` };
        }
        const gate = parseGateFields(key, form);
        if (!gate.ok) return gate;
        features.push({
            featureKey: key,
            enabled: form[`feature_${key}_enabled`] === "on",
            limitValue: limit.data,
            ...gate.value,
        });
    }
    return { ok: true, value: { ...parsed.data, features } };
}

async function refreshSubscriberCaches(userIds: string[]) {
    invalidatePlanCatalogCache();
    for (const id of userIds) {
        await invalidateEntitlementCache(id);
    }
}

export async function createPlan(input: {
    form: Record<string, string>;
    actorUserId: string;
    ipAddress?: string;
}): Promise<{ ok: true; planId: string } | { ok: false; message: string }> {
    const parsed = parsePlanForm(input.form);
    if (!parsed.ok) return parsed;
    const v = parsed.value;

    if (await entitlementRepository.findPlanByCode(v.code)) {
        return { ok: false, message: `A plan with code "${v.code}" already exists.` };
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
        deviceLimit: v.device_limit,
        storageLimitMb: v.storage_limit_mb,
        description: v.description,
        isPublic: v.is_public,
        sortOrder: v.sort_order,
        badgeLabel: v.badge_label,
        features: v.features,
    });
    invalidatePlanCatalogCache();
    await recordAuditLog({
        actorUserId: input.actorUserId,
        action: "ADMIN_PLAN_CREATED",
        resourceType: "subscription_plans",
        resourceId: planId,
        details: { code: v.code, price_cents: v.price, interval: v.billing_interval },
        ipAddress: input.ipAddress,
    });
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

    const parsed = parsePlanForm({ ...input.form, code: existing.code });
    if (!parsed.ok) return parsed;
    const v = parsed.value;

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
        deviceLimit: v.device_limit,
        storageLimitMb: v.storage_limit_mb,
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
    return { ok: true };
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
    invalidatePlanCatalogCache();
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
