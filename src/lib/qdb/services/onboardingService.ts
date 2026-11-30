import { getQdbConfig } from "../config";
import { randomUuid } from "../crypto";
import { queryOne, withTransaction, type QueryExecutor } from "../db";
import { kvDel } from "../redis";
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
        await tx.executeSql(
            `UPDATE users
             SET name = ?, terms_accepted_at = COALESCE(terms_accepted_at, UTC_TIMESTAMP(6)),
                 terms_version = ?, updated_at = UTC_TIMESTAMP(6)
             WHERE id = ?`,
            [input.fullName.trim(), cfg.termsVersion, input.userId],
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
        await tx.executeSql(
            `UPDATE users
             SET designation = ?, onboarding_meta_json = ?, updated_at = UTC_TIMESTAMP(6)
             WHERE id = ?`,
            [input.designation.trim(), JSON.stringify(mergedMeta), input.userId],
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
    const features = await tx.queryRows<{
        feature_key: string;
        is_enabled: number | boolean;
        limit_value: number | null;
    }>(`SELECT feature_key, is_enabled, limit_value FROM plan_features WHERE plan_id = ?`, [
        planId,
    ]);

    for (const feat of features) {
        const existing = await tx.queryRows<{ id: string; source: string }>(
            `SELECT id, source FROM user_entitlements WHERE user_id = ? AND feature_key = ?`,
            [userId, feat.feature_key],
        );
        if (existing.length > 0 && existing[0].source === "admin_override") {
            continue;
        }
        await tx.executeSql(
            `INSERT INTO user_entitlements
             (id, user_id, feature_key, is_enabled, limit_value, source, expires_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6))
             ON DUPLICATE KEY UPDATE
               is_enabled = VALUES(is_enabled),
               limit_value = VALUES(limit_value),
               source = VALUES(source),
               expires_at = VALUES(expires_at),
               updated_at = UTC_TIMESTAMP(6)`,
            [
                randomUuid(),
                userId,
                feat.feature_key,
                toBool(feat.is_enabled),
                feat.limit_value,
                source,
                expiresAt,
            ],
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

    const freePlan = await queryOne<{ id: string }>(
        `SELECT id FROM subscription_plans WHERE code = 'free' AND is_active = TRUE`,
    );
    if (!freePlan) {
        throw new Error("Free plan missing from subscription_plans.");
    }

    await withTransaction(async tx => {
        await tx.executeSql(
            `UPDATE subscriptions
             SET status = 'canceled', updated_at = UTC_TIMESTAMP(6)
             WHERE user_id = ? AND status IN ('active', 'trialing')`,
            [input.userId],
        );
        await tx.executeSql(
            `INSERT INTO subscriptions
             (id, user_id, plan_id, stripe_customer_id, stripe_subscription_id, status, current_period_start, current_period_end, cancel_at_period_end, trial_end, created_at, updated_at)
             VALUES (?, ?, ?, NULL, NULL, 'active', UTC_TIMESTAMP(6), DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 3650 DAY), FALSE, NULL, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
            [randomUuid(), input.userId, freePlan.id],
        );
        await syncUserEntitlementsFromPlan(tx, input.userId, freePlan.id, "plan");
        await tx.executeSql(
            `UPDATE users SET onboarding_completed = TRUE, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [input.userId],
        );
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
    const plan = await queryOne<{ id: string }>(
        `SELECT id FROM subscription_plans WHERE code = ? AND is_active = TRUE`,
        [input.planCode],
    );
    if (!plan) {
        throw new Error(`Subscription plan ${input.planCode} not found.`);
    }

    const periodEnd = input.periodEndIso
        ? new Date(input.periodEndIso)
        : new Date(Date.now() + 30 * 86_400_000);

    await withTransaction(async tx => {
        if (input.stripeSubscriptionId) {
            const existingSub = await tx.queryRows<{ id: string }>(
                `SELECT id FROM subscriptions WHERE stripe_subscription_id = ? FOR UPDATE`,
                [input.stripeSubscriptionId],
            );
            if (existingSub.length > 0) {
                await tx.executeSql(
                    `UPDATE subscriptions
                     SET plan_id = ?, status = 'active', current_period_end = ?, updated_at = UTC_TIMESTAMP(6)
                     WHERE id = ?`,
                    [plan.id, periodEnd, existingSub[0].id],
                );
                await syncUserEntitlementsFromPlan(tx, input.userId, plan.id, "plan", periodEnd);
                await tx.executeSql(
                    `UPDATE users SET onboarding_completed = TRUE, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
                    [input.userId],
                );
                return;
            }
        }

        await tx.executeSql(
            `UPDATE subscriptions
             SET status = 'canceled', updated_at = UTC_TIMESTAMP(6)
             WHERE user_id = ? AND status IN ('active', 'trialing')`,
            [input.userId],
        );

        const subId = randomUuid();
        await tx.executeSql(
            `INSERT INTO subscriptions
             (id, user_id, plan_id, stripe_customer_id, stripe_subscription_id, status, current_period_start, current_period_end, cancel_at_period_end, trial_end, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, 'active', UTC_TIMESTAMP(6), ?, FALSE, NULL, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
            [
                subId,
                input.userId,
                plan.id,
                input.stripeCustomerId ?? null,
                input.stripeSubscriptionId ?? null,
                periodEnd,
            ],
        );

        await tx.executeSql(
            `INSERT INTO payments
             (id, user_id, subscription_id, stripe_payment_intent_id, stripe_invoice_id, amount_cents, currency, status, paid_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'paid', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
            [
                randomUuid(),
                input.userId,
                subId,
                input.stripePaymentIntentId ?? null,
                input.stripeInvoiceId ?? null,
                input.amountCents,
                input.currency,
            ],
        );

        await syncUserEntitlementsFromPlan(tx, input.userId, plan.id, "plan", periodEnd);
        await tx.executeSql(
            `UPDATE users SET onboarding_completed = TRUE, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [input.userId],
        );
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
