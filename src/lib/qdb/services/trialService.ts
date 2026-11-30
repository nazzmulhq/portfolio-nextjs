import { randomUuid } from "../crypto";
import { withTransaction } from "../db";
import { entitlementRepository, userRepository } from "../repositories";
import { invalidateEntitlementCache } from "./entitlementService";
import { syncUserEntitlementsFromPlan } from "./onboardingService";
import { getPlatformPolicy, plansVisibleToMembers } from "./platformPolicyService";
import { toBool } from "./types";
import { recordAuditLog } from "./userService";

export type ActivateTrialOutcome =
    | {
          ok: true;
          plan: string;
          status: "trialing";
          trial_ends_at: string;
          trial_days: number;
      }
    | {
          ok: false;
          status: 400 | 403 | 409;
          code: string;
          message: string;
      };

export async function activateTrialForUser(input: {
    userId: string;
    ipAddress?: string;
}): Promise<ActivateTrialOutcome> {
    const policy = await getPlatformPolicy();
    if (!policy.trial.enabled || !plansVisibleToMembers(policy)) {
        return {
            ok: false,
            status: 403,
            code: "TRIAL_UNAVAILABLE",
            message: "Free trials are not offered right now.",
        };
    }
    const trialDays = policy.trial.days;
    const trialEndDate = new Date(Date.now() + trialDays * 86_400_000);

    const txResult = await withTransaction(async tx => {
        const user = await userRepository.findByIdForUpdate(input.userId, tx);
        if (!user || !toBool(user.is_active)) {
            return {
                ok: false as const,
                status: 403 as const,
                code: "ACCOUNT_SUSPENDED",
                message: "Account is suspended or unavailable.",
            };
        }

        if (!toBool(user.onboarding_completed)) {
            return {
                ok: false as const,
                status: 403 as const,
                code: "ONBOARDING_INCOMPLETE",
                message: "Complete onboarding before activating your free trial.",
            };
        }

        const alreadyUsed = await entitlementRepository.hasUsedTrialOrPaid(input.userId, tx);
        if (alreadyUsed) {
            return {
                ok: false as const,
                status: 409 as const,
                code: "TRIAL_ALREADY_USED",
                message: "Your account has already used its Pro trial or holds a paid subscription.",
            };
        }

        const trialPlan = await entitlementRepository.findActivePlanByCode(policy.trial.planCode, tx);
        if (!trialPlan) {
            return {
                ok: false as const,
                status: 403 as const,
                code: "TRIAL_UNAVAILABLE",
                message: "The trial plan is not available right now.",
            };
        }

        await entitlementRepository.cancelActiveSubscriptions(input.userId, tx);
        await entitlementRepository.insertSubscription(
            {
                id: randomUuid(),
                userId: input.userId,
                planId: trialPlan.id,
                stripeCustomerId: null,
                stripeSubscriptionId: null,
                status: "trialing",
                periodEndDate: trialEndDate,
                trialEndDate,
            },
            tx,
        );

        await syncUserEntitlementsFromPlan(tx, input.userId, trialPlan.id, "trial", trialEndDate);
        return { ok: true as const, planCode: trialPlan.code };
    });

    if (!txResult.ok) {
        return txResult;
    }

    await invalidateEntitlementCache(input.userId);
    await recordAuditLog({
        actorUserId: input.userId,
        targetUserId: input.userId,
        action: "TRIAL_ACTIVATED",
        resourceType: "subscriptions",
        details: { plan_code: txResult.planCode, trial_days: trialDays },
        ipAddress: input.ipAddress,
    });

    return {
        ok: true,
        plan: txResult.planCode,
        status: "trialing",
        trial_ends_at: trialEndDate.toISOString(),
        trial_days: trialDays,
    };
}
