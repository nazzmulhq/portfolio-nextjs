import { getQdbConfig } from "../config";
import { randomUuid } from "../crypto";
import { withTransaction, type QueryExecutor } from "../db";
import { kvDel } from "../redis";
import { billingRepository, entitlementRepository, userRepository } from "../repositories";
import { getUserEffectivePlanLimits, invalidateEntitlementCache } from "./entitlementService";
import {
    getPlatformPolicy,
    isPlanStepRequired,
    type PlatformPolicy,
} from "./platformPolicyService";
import { parseJsonCol, toBool, type SafeUserDto } from "./types";
import { findUserById, recordAuditLog } from "./userService";

export type OnboardingStepName = "step-1" | "step-2" | "step-3";

// Granted plans (default / zero-price / admin) carry a far-future period end.
const GRANTED_PLAN_DAYS = 3650;

export function getRequiredOnboardingStep(
    user: SafeUserDto,
    policy: PlatformPolicy,
): OnboardingStepName | null {
    if (user.onboardingCompleted && user.termsAcceptedAt) {
        return null;
    }
    if (!user.termsAcceptedAt || !user.name) {
        return "step-1";
    }
    // The profile step asks every new member for their designation and company.
    if (policy.requireProfileStep && (!user.designation || !user.onboardingMeta.organization?.trim())) {
        return "step-2";
    }
    return "step-3";
}

export async function saveOnboardingStep1(input: {
    userId: string;
    fullName: string;
    termsAccepted: boolean;
}): Promise<void> {
    if (!input.termsAccepted) {
        throw new Error("Terms & Conditions must be accepted.");
    }
    const cfg = getQdbConfig();
    await withTransaction(async tx => {
        await userRepository.updateStep1(
            {
                userId: input.userId,
                name: input.fullName.trim(),
                termsVersion: cfg.termsVersion,
            },
            tx,
        );
    });
}

export async function saveOnboardingStep2(input: {
    userId: string;
    designation: string;
    teamSize: string;
    primaryUseCase: string;
    organization?: string;
}): Promise<{ ok: true } | { ok: false; redirectTo: "/quickdb/onboarding/step-1" }> {
    const user = await findUserById(input.userId);
    if (!user || !user.termsAcceptedAt || !user.name) {
        return { ok: false, redirectTo: "/quickdb/onboarding/step-1" };
    }

    const existingMeta = parseJsonCol<Record<string, unknown>>(user.onboardingMeta, {});
    const mergedMeta = {
        ...existingMeta,
        team_size: input.teamSize,
        primary_use_case: input.primaryUseCase,
        organization: input.organization || "",
    };

    await withTransaction(async tx => {
        await userRepository.updateStep2(
            {
                userId: input.userId,
                designation: input.designation.trim(),
                onboardingMetaJson: JSON.stringify(mergedMeta),
            },
            tx,
        );
    });

    return { ok: true };
}

export async function syncUserEntitlementsFromPlan(
    tx: QueryExecutor,
    userId: string,
    planId: string,
    source: "plan" | "trial" = "plan",
    expiresAt: Date | null = null,
): Promise<void> {
    const features = await entitlementRepository.listPlanFeatures(planId, tx);

    for (const feat of features) {
        await entitlementRepository.upsertUserEntitlement(
            {
                userId,
                featureKey: feat.feature_key,
                isEnabled: toBool(feat.is_enabled),
                source,
                expiresAt,
            },
            tx,
        );
    }

    await kvDel(`entitlements:${userId}`);
}

/**
 * Activates a plan without payment (the default plan, a zero-price plan, or an
 * admin grant) and marks onboarding complete.
 */
async function grantPlanInTransaction(
    tx: QueryExecutor,
    input: { userId: string; planId: string; days: number },
): Promise<void> {
    await entitlementRepository.cancelActiveSubscriptions(input.userId, tx);
    await entitlementRepository.insertSubscription(
        {
            id: randomUuid(),
            userId: input.userId,
            planId: input.planId,
            stripeCustomerId: null,
            stripeSubscriptionId: null,
            status: "active",
            periodEndDays: input.days,
        },
        tx,
    );
    await syncUserEntitlementsFromPlan(tx, input.userId, input.planId, "plan");
}

function onboardingRedirectFor(step: OnboardingStepName): string {
    return `/quickdb/onboarding/${step}`;
}

export async function activateNoPaymentPlanAndCompleteOnboarding(input: {
    userId: string;
    planCode: string;
    ipAddress?: string;
}): Promise<{ ok: true } | { ok: false; redirectTo: string; error?: string }> {
    const [user, policy] = await Promise.all([findUserById(input.userId), getPlatformPolicy()]);
    if (!user) return { ok: false, redirectTo: "/quickdb/login" };
    const pending = getRequiredOnboardingStep(user, policy);
    if (pending && pending !== "step-3") {
        return { ok: false, redirectTo: onboardingRedirectFor(pending) };
    }

    const plan = await entitlementRepository.findActivePlanByCode(input.planCode);
    const isDefault = input.planCode === policy.defaultPlanCode;
    if (!plan || (Number(plan.price_cents) > 0 && !isDefault)) {
        return { ok: false, redirectTo: "/quickdb/onboarding/step-3", error: "invalid_plan" };
    }
    if (!isDefault && !toBool(plan.is_public)) {
        return { ok: false, redirectTo: "/quickdb/onboarding/step-3", error: "invalid_plan" };
    }

    await withTransaction(async tx => {
        await grantPlanInTransaction(tx, { userId: input.userId, planId: plan.id, days: GRANTED_PLAN_DAYS });
        await userRepository.markOnboardingCompleted(input.userId, tx);
    });
    await invalidateEntitlementCache(input.userId);

    await recordAuditLog({
        actorUserId: input.userId,
        targetUserId: input.userId,
        action: "ONBOARDING_COMPLETED",
        resourceType: "subscriptions",
        details: { plan_code: plan.code, granted: true },
        ipAddress: input.ipAddress,
    });

    return { ok: true };
}

/**
 * Completes onboarding on the admin-configured default plan. Keeps an existing
 * active subscription (e.g. an admin grant made before the member finished).
 */
export async function completeOnboardingWithDefaultPlan(input: {
    userId: string;
    ipAddress?: string;
}): Promise<void> {
    const policy = await getPlatformPolicy();
    const plan = await entitlementRepository.findActivePlanByCode(policy.defaultPlanCode);
    if (!plan) {
        throw new Error(`Default plan "${policy.defaultPlanCode}" is missing or archived.`);
    }

    await withTransaction(async tx => {
        const hasSub = await entitlementRepository.hasActiveSubscription(input.userId, tx);
        if (!hasSub) {
            await grantPlanInTransaction(tx, { userId: input.userId, planId: plan.id, days: GRANTED_PLAN_DAYS });
        }
        await userRepository.markOnboardingCompleted(input.userId, tx);
    });
    await invalidateEntitlementCache(input.userId);

    await recordAuditLog({
        actorUserId: input.userId,
        targetUserId: input.userId,
        action: "ONBOARDING_COMPLETED",
        resourceType: "subscriptions",
        details: { plan_code: plan.code, via: "default_plan" },
        ipAddress: input.ipAddress,
    });
}

/** True when the member already holds a running plan (e.g. a plan an admin granted). */
export async function hasRunningPlan(userId: string): Promise<boolean> {
    const limits = await getUserEffectivePlanLimits(userId);
    return limits.status === "active" || limits.status === "trialing";
}

/**
 * Re-reads the user after an onboarding step was saved and either returns the
 * next step to show or finishes onboarding on the default plan when no plan
 * choice is required.
 */
export async function advanceOnboarding(input: {
    userId: string;
    ipAddress?: string;
}): Promise<{ next: OnboardingStepName } | { next: "done" }> {
    const [user, policy] = await Promise.all([findUserById(input.userId), getPlatformPolicy()]);
    if (!user) return { next: "step-1" };
    const step = getRequiredOnboardingStep(user, policy);
    if (!step) return { next: "done" };
    if (step === "step-3" && (!isPlanStepRequired(policy, user) || (await hasRunningPlan(user.id)))) {
        await completeOnboardingWithDefaultPlan(input);
        return { next: "done" };
    }
    return { next: step };
}

/**
 * When members are not required to choose a plan, a member whose subscription
 * ended (canceled, expired) silently falls back to the default plan.
 */
export async function ensureFallbackPlan(userId: string): Promise<boolean> {
    const policy = await getPlatformPolicy();
    if (policy.planMode === "plan_required") return false;

    const plan = await entitlementRepository.findActivePlanByCode(policy.defaultPlanCode);
    if (!plan) return false;

    const granted = await withTransaction(async tx => {
        const user = await userRepository.findByIdForUpdate(userId, tx);
        if (!user || !toBool(user.is_active) || !toBool(user.onboarding_completed)) return false;
        const hasSub = await entitlementRepository.hasActiveSubscription(userId, tx);
        if (hasSub) return false;
        await grantPlanInTransaction(tx, { userId, planId: plan.id, days: GRANTED_PLAN_DAYS });
        return true;
    });

    if (granted) {
        // Its callers (lease issue, sign-in, a cancelled subscription) hand
        // out a fresh lease or bump the revision themselves.
        await invalidateEntitlementCache(userId, { notifyClients: false });
        await recordAuditLog({
            targetUserId: userId,
            action: "DEFAULT_PLAN_FALLBACK_GRANTED",
            resourceType: "subscriptions",
            details: { plan_code: plan.code },
        });
    }
    return granted;
}

export async function activatePaidPlanAndCompleteOnboarding(input: {
    userId: string;
    planCode: string;
    stripeCustomerId?: string | null;
    stripeSubscriptionId?: string | null;
    stripePaymentIntentId?: string | null;
    stripeInvoiceId?: string | null;
    amountCents: number;
    currency: string;
    periodEndIso?: string | null;
    ipAddress?: string | null;
}): Promise<void> {
    const plan = await entitlementRepository.findActivePlanByCode(input.planCode);
    if (!plan) {
        throw new Error(`Subscription plan ${input.planCode} not found.`);
    }

    const periodEnd = input.periodEndIso
        ? new Date(input.periodEndIso)
        : new Date(Date.now() + 30 * 86_400_000);

    await withTransaction(async tx => {
        if (input.stripeSubscriptionId) {
            const existingSub = await billingRepository.findSubscriptionByStripeIdForUpdate(
                input.stripeSubscriptionId,
                tx,
            );
            if (existingSub.length > 0) {
                await billingRepository.updateSubscriptionPlanById(
                    {
                        subId: existingSub[0].id,
                        planId: plan.id,
                        periodEnd,
                    },
                    tx,
                );
                await syncUserEntitlementsFromPlan(tx, input.userId, plan.id, "plan", periodEnd);
                await userRepository.markOnboardingCompleted(input.userId, tx);
                return;
            }
        }

        await entitlementRepository.cancelActiveSubscriptions(input.userId, tx);

        const subId = randomUuid();
        await entitlementRepository.insertSubscription(
            {
                id: subId,
                userId: input.userId,
                planId: plan.id,
                stripeCustomerId: input.stripeCustomerId ?? null,
                stripeSubscriptionId: input.stripeSubscriptionId ?? null,
                status: "active",
                periodEndDate: periodEnd,
            },
            tx,
        );

        await billingRepository.insertPayment(
            {
                userId: input.userId,
                subscriptionId: subId,
                stripePaymentIntentId: input.stripePaymentIntentId ?? null,
                stripeInvoiceId: input.stripeInvoiceId ?? null,
                amountCents: input.amountCents,
                currency: input.currency,
                status: "paid",
            },
            tx,
        );

        await syncUserEntitlementsFromPlan(tx, input.userId, plan.id, "plan", periodEnd);
        await userRepository.markOnboardingCompleted(input.userId, tx);
    });

    await recordAuditLog({
        actorUserId: input.userId,
        targetUserId: input.userId,
        action: "SUBSCRIPTION_ACTIVATED",
        resourceType: "subscriptions",
        details: { plan_code: input.planCode, amount_cents: input.amountCents },
        ipAddress: input.ipAddress,
    });
}
