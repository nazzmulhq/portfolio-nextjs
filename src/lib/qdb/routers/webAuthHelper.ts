import { NextRequest, NextResponse } from "next/server";
import { getQdbConfig } from "../config";
import { QDB_EXT_TX_COOKIE_NAME, QDB_SESSION_COOKIE_NAME } from "../csrf";
import { buildSecureCookieOptions, redirect303 } from "../http";
import { extractClientIp } from "../rateLimit";
import { signCookiePayload } from "../security";
import { getRequiredOnboardingStep } from "../services/onboardingService";
import { getPlatformPolicy, isAdminMfaRequired, plansVisibleToMembers } from "../services/platformPolicyService";
import { createWebSession } from "../services/sessionService";
import { hasAdminAccess, type SafeUserDto } from "../services/types";
import { clearPlanPick, QDB_PLAN_PICK_COOKIE_NAME, readPlanPick } from "../planPick";
import { ADMIN_HOME, billingPathForPlan, MEMBER_HOME } from "../portalPaths";

export async function finalizeWebAuthenticationRedirect(input: {
    req: NextRequest;
    user: SafeUserDto;
    extAuthTxId?: string | null;
}): Promise<NextResponse> {
    const cfg = getQdbConfig();
    if (!input.user.isActive) {
        return redirect303("/quickdb/login?error=account_suspended");
    }

    const previousRaw = input.req.cookies.get(QDB_SESSION_COOKIE_NAME)?.value;
    const session = await createWebSession({
        userId: input.user.id,
        ipAddress: extractClientIp(input.req),
        userAgent: input.req.headers.get("user-agent") || "",
        previousRawSessionToken: previousRaw,
    });

    const policy = await getPlatformPolicy();
    const pendingStep = getRequiredOnboardingStep(input.user, policy);
    // A plan picked on the public plans page before signing in (planPick.ts).
    // Onboarding keeps it for `completedOnboardingRedirect`.
    const pick = readPlanPick(input.req.cookies.get(QDB_PLAN_PICK_COOKIE_NAME)?.value);
    let usedPick = false;
    let targetPath = MEMBER_HOME;
    if (pendingStep) {
        targetPath = `/quickdb/onboarding/${pendingStep}`;
    } else if (input.extAuthTxId) {
        targetPath = "/quickdb/extension/callback";
    } else if (
        pick &&
        plansVisibleToMembers(policy) &&
        !(hasAdminAccess(input.user) && isAdminMfaRequired(policy, input.user))
    ) {
        // Straight to Plan & billing with that plan's checkout open.
        targetPath = billingPathForPlan(pick);
        usedPick = true;
    } else if (hasAdminAccess(input.user)) {
        // Staff sign in on the member page and land in the console. A brand-new
        // session is never MFA-verified yet.
        targetPath = isAdminMfaRequired(policy, input.user) ? "/quickdb/admin/login/mfa" : ADMIN_HOME;
    }

    const response = redirect303(targetPath);
    if (usedPick) clearPlanPick(response);
    response.cookies.set(
        QDB_SESSION_COOKIE_NAME,
        session.rawSessionToken,
        buildSecureCookieOptions(cfg.webSessionTtlSeconds, true),
    );

    if (input.extAuthTxId && !input.req.cookies.get(QDB_EXT_TX_COOKIE_NAME)?.value) {
        response.cookies.set(
            QDB_EXT_TX_COOKIE_NAME,
            signCookiePayload({ tx_id: input.extAuthTxId }, cfg.extAuthTxTtlSeconds),
            buildSecureCookieOptions(cfg.extAuthTxTtlSeconds, true),
        );
    }

    return response;
}
