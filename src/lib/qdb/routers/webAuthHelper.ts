import { NextRequest, NextResponse } from "next/server";
import { getQdbConfig } from "../config";
import { QDB_EXT_TX_COOKIE_NAME, QDB_SESSION_COOKIE_NAME } from "../csrf";
import { buildSecureCookieOptions, redirect303 } from "../http";
import { extractClientIp } from "../rateLimit";
import { signCookiePayload } from "../security";
import { getRequiredOnboardingStep } from "../services/onboardingService";
import { createWebSession } from "../services/sessionService";
import type { SafeUserDto } from "../services/types";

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

    const pendingStep = getRequiredOnboardingStep(input.user);
    let targetPath = "/quickdb/dashboard";
    if (pendingStep) {
        targetPath = `/quickdb/onboarding/${pendingStep}`;
    } else if (input.extAuthTxId) {
        targetPath = "/quickdb/extension/callback";
    } else if (
        input.user.roles.includes("super_admin") ||
        input.user.permissions.includes("admin.access")
    ) {
        targetPath = "/quickdb/admin";
    }

    const response = redirect303(targetPath);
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
