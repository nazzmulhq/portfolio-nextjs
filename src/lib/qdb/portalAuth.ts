import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getQdbConfig } from "./config";
import {
    extractVerifiedCsrfCookie,
    QDB_CSRF_COOKIE_NAME,
    QDB_EXT_TX_COOKIE_NAME,
    QDB_SESSION_COOKIE_NAME,
} from "./csrf";
import { ensureDatabaseReady } from "./migrations";
import { verifyCookiePayload } from "./security";
import { getRequiredOnboardingStep } from "./services/onboardingService";
import { getWebSessionByToken } from "./services/sessionService";
import type { WebSessionContext } from "./services/types";

export async function getPortalSession(): Promise<WebSessionContext | null> {
    await ensureDatabaseReady();
    const cookieStore = await cookies();
    const rawSession = cookieStore.get(QDB_SESSION_COOKIE_NAME)?.value;
    if (!rawSession) return null;
    return getWebSessionByToken(rawSession);
}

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
    return session;
}

export async function requireOnboardedPortalSession(): Promise<WebSessionContext> {
    const session = await requirePortalSession();
    const pendingStep = getRequiredOnboardingStep(session.user);
    if (pendingStep) {
        redirect(`/quickdb/onboarding/${pendingStep}`);
    }
    return session;
}

export async function requireAdminPortalSession(
    requiredPermission = "admin.access",
): Promise<WebSessionContext> {
    const session = await requireOnboardedPortalSession();
    const hasAccess =
        session.user.roles.includes("super_admin") ||
        session.user.permissions.includes(requiredPermission);

    if (!hasAccess) {
        redirect("/quickdb/dashboard?error=forbidden");
    }

    const cfg = getQdbConfig();
    if ((cfg.requireAdminMfa || session.user.mfaEnabled) && !session.mfaVerifiedAt) {
        redirect("/quickdb/admin/settings/security?mfa_challenge=1");
    }

    return session;
}
