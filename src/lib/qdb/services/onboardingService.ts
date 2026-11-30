import { getQdbConfig } from "../config";
import { randomUuid } from "../crypto";
import { withTransaction, type QueryExecutor } from "../db";
import { kvDel } from "../redis";
import { billingRepository, entitlementRepository, userRepository } from "../repositories";
import { parseJsonCol, toBool, type SafeUserDto } from "./types";
import { findUserById, recordAuditLog } from "./userService";

export type OnboardingStepName = "step-1" | "step-2" | "step-3";

export function getRequiredOnboardingStep(user: SafeUserDto): OnboardingStepName | null {
    if (user.onboardingCompleted && user.termsAcceptedAt) {
        return null;
    }
    if (!user.termsAcceptedAt || !user.name) {
        return "step-1";
    }
    if (!user.designation) {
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
                limitValue: feat.limit_value,
                source,
                expiresAt,
            },
            tx,
        );
    }

    await kvDel(`entitlements:${userId}`);
}

export async function activateFreePlanAndCompleteOnboarding(input: {
    userId: string;
    ipAddress?: string;
}): Promise<{ ok: true } | { ok: false; redirectTo: string }> {
    const user = await findUserById(input.userId);
    if (!user) return { ok: false, redirectTo: "/quickdb/login" };
    if (!user.termsAcceptedAt || !user.name) {
        return { ok: false, redirectTo: "/quickdb/onboarding/step-1" };
    }
    if (!user.designation) {
        return { ok: false, redirectTo: "/quickdb/onboarding/step-2" };
    }

    const freePlan = await entitlementRepository.findActivePlanByCode("free");
    if (!freePlan) {
        throw new Error("Free plan missing from subscription_plans.");
    }

    await withTransaction(async tx => {
        await entitlementRepository.cancelActiveSubscriptions(input.userId, tx);
        await entitlementRepository.insertSubscription(
            {
                id: randomUuid(),
                userId: input.userId,
                planId: freePlan.id,
                stripeCustomerId: null,
                stripeSubscriptionId: null,
                status: "active",
                periodEndDays: 3650,
            },
            tx,
        );
        await syncUserEntitlementsFromPlan(tx, input.userId, freePlan.id, "plan");
        await userRepository.markOnboardingCompleted(input.userId, tx);
    });

    await recordAuditLog({
        actorUserId: input.userId,
        targetUserId: input.userId,
        action: "ONBOARDING_COMPLETED_FREE_PLAN",
        resourceType: "subscriptions",
        details: { plan_code: "free" },
        ipAddress: input.ipAddress,
    });

    return { ok: true };
}

export async function activatePaidPlanAndCompleteOnboarding(input: {
    userId: string;
    planCode: "pro" | "enterprise";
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
