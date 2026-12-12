import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import {
    extractVerifiedCsrfCookie,
    QDB_CSRF_COOKIE_NAME,
    QDB_EXT_TX_COOKIE_NAME,
    QDB_SESSION_COOKIE_NAME,
} from "./csrf";
import { ensureDatabaseReady } from "./migrations";
import { verifyCookiePayload } from "./security";
import { getRequiredOnboardingStep } from "./services/onboardingService";
import {
    getPlatformPolicy,
    isAdminMfaRequired,
    type PlatformPolicy,
} from "./services/platformPolicyService";
import { getWebSessionByToken } from "./services/sessionService";
import { hasAdminAccess, type WebSessionContext } from "./services/types";
import { ADMIN_HOME, MEMBER_HOME, MEMBER_LOGIN, NOT_ADMIN_PATH, PROFILE_PAGE } from "./portalPaths";

/**
 * Memoized per request: layouts and pages both call it without paying for a
 * second session lookup.
 */
export const getPortalSession = cache(async (): Promise<WebSessionContext | null> => {
    await ensureDatabaseReady();
    const cookieStore = await cookies();
    const rawSession = cookieStore.get(QDB_SESSION_COOKIE_NAME)?.value;
    if (!rawSession) return null;
    return getWebSessionByToken(rawSession);
});

export const getPortalPolicy = cache(async (): Promise<PlatformPolicy> => {
    await ensureDatabaseReady();
    return getPlatformPolicy();
});

export async function getPortalExtAuthTxId(): Promise<string | null> {
    const cookieStore = await cookies();
    const raw = cookieStore.get(QDB_EXT_TX_COOKIE_NAME)?.value;
    const payload = verifyCookiePayload<{ tx_id?: string }>(raw);
    return typeof payload?.tx_id === "string" ? payload.tx_id : null;
}

export async function getPortalCsrfToken(session: WebSessionContext | null): Promise<string> {
    if (session) return session.csrfToken;
    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(QDB_CSRF_COOKIE_NAME)?.value;
    return extractVerifiedCsrfCookie(rawCookie) || "";
}

export async function requirePortalSession(): Promise<WebSessionContext> {
    const session = await getPortalSession();
    if (!session) {
        redirect("/quickdb/login");
    }
    if (!session.user.isActive) {
        redirect("/quickdb/login?error=account_suspended");
    }
    const policy = await getPortalPolicy();
    if (policy.maintenanceMode && !hasAdminAccess(session.user)) {
        redirect("/quickdb/maintenance");
    }
    return session;
}

export async function requireOnboardedPortalSession(): Promise<WebSessionContext> {
    const session = await requirePortalSession();
    const policy = await getPortalPolicy();
    const pendingStep = getRequiredOnboardingStep(session.user, policy);
    if (pendingStep) {
        redirect(`/quickdb/onboarding/${pendingStep}`);
    }
    return session;
}

export async function requireAdminPortalSession(
    requiredPermission = "admin.access",
): Promise<WebSessionContext> {
    const session = await getPortalSession();
    // Staff sign in on the member page, which sends them back to the console.
    if (!session) {
        redirect(MEMBER_LOGIN);
    }
    if (!session.user.isActive) {
        redirect(`${MEMBER_LOGIN}?error=account_suspended`);
    }
    if (!hasAdminAccess(session.user)) {
        redirect(NOT_ADMIN_PATH);
    }

    const policy = await getPortalPolicy();
    if (isAdminMfaRequired(policy, session.user) && !session.mfaVerifiedAt) {
        redirect("/quickdb/admin/login/mfa");
    }

    const pendingStep = getRequiredOnboardingStep(session.user, policy);
    if (pendingStep) {
        redirect(`/quickdb/onboarding/${pendingStep}`);
    }

    if (!hasAdminAccess(session.user, requiredPermission)) {
        redirect(
            hasAdminAccess(session.user, "admin.users.read")
                ? `${ADMIN_HOME}?error=forbidden_section`
                : `${PROFILE_PAGE}?error=forbidden_section`,
        );
    }
    return session;
}

/** Where an already signed-in user should land (portal entry, login pages). */
export function resolvePostLoginPath(input: {
    session: WebSessionContext;
    policy: PlatformPolicy;
    extAuthTxId?: string | null;
}): string {
    const step = getRequiredOnboardingStep(input.session.user, input.policy);
    if (step) return `/quickdb/onboarding/${step}`;
    if (input.extAuthTxId) return "/quickdb/extension/callback";
    if (hasAdminAccess(input.session.user)) {
        return isAdminMfaRequired(input.policy, input.session.user) && !input.session.mfaVerifiedAt
            ? "/quickdb/admin/login/mfa"
            : ADMIN_HOME;
    }
    return MEMBER_HOME;
}
