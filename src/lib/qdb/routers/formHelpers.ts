import { NextRequest } from "next/server";
import { getQdbConfig } from "../config";
import { QDB_SESSION_COOKIE_NAME, verifyWebFormCsrf } from "../csrf";
import { ensureQdbReadyForRequest, redirect303 } from "../http";
import { qdbLogger } from "../logger";
import { extractClientIp, logSecurityEvent } from "../rateLimit";
import { getWebSessionByToken } from "../services/sessionService";
import type { WebSessionContext } from "../services/types";

export async function parseFormDataPayload(req: NextRequest): Promise<Record<string, string>> {
    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
        const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(body)) {
            if (typeof v === "string") out[k] = v;
            else if (typeof v === "boolean" || typeof v === "number") out[k] = String(v);
        }
        return out;
    }

    const formData = await req.formData();
    const out: Record<string, string> = {};
    for (const [k, v] of formData.entries()) {
        if (typeof v === "string") {
            out[k] = v;
        }
    }
    return out;
}

export async function withPortalSessionPost(
    req: NextRequest,
    options: {
        requireAdminPermission?: string;
        errorRedirectBase: string;
    },
    handler: (ctx: {
        session: WebSessionContext;
        form: Record<string, string>;
        ipAddress: string;
        userAgent: string;
    }) => Promise<Response>,
): Promise<Response> {
    try {
        await ensureQdbReadyForRequest();
        const ipAddress = extractClientIp(req);
        const userAgent = req.headers.get("user-agent") || "";
        const rawSession = req.cookies.get(QDB_SESSION_COOKIE_NAME)?.value;
        const session = await getWebSessionByToken(rawSession);

        if (!session) {
            return redirect303("/quickdb/login?error=session_required");
        }
        if (!session.user.isActive) {
            return redirect303("/quickdb/login?error=account_suspended");
        }

        const form = await parseFormDataPayload(req);
        const csrfCheck = verifyWebFormCsrf({
            req,
            submittedToken: form.csrf_token,
            sessionCsrfToken: session.csrfToken,
        });
        if (!csrfCheck.ok) {
            await logSecurityEvent({
                eventType: "CSRF_FAIL",
                severity: "high",
                userId: session.user.id,
                ipAddress,
                userAgent,
                requestPath: req.nextUrl.pathname,
                metadata: { reason: csrfCheck.reason },
            });
            return redirect303(`${options.errorRedirectBase}?error=csrf_failed`);
        }

        if (options.requireAdminPermission) {
            const hasPerm =
                session.user.roles.includes("super_admin") ||
                session.user.permissions.includes(options.requireAdminPermission);
            if (!hasPerm) {
                await logSecurityEvent({
                    eventType: "ADMIN_ESCALATION_BLOCKED",
                    severity: "high",
                    userId: session.user.id,
                    ipAddress,
                    userAgent,
                    requestPath: req.nextUrl.pathname,
                });
                return redirect303("/quickdb/dashboard?error=forbidden");
            }
            const cfg = getQdbConfig();
            if ((cfg.requireAdminMfa || session.user.mfaEnabled) && !session.mfaVerifiedAt) {
                return redirect303("/quickdb/admin/settings/security?mfa_challenge=1");
            }
        }

        return await handler({ session, form, ipAddress, userAgent });
    } catch (error) {
        qdbLogger.error("portal_post_error", {
            path: req.nextUrl.pathname,
            message: error instanceof Error ? error.message : String(error),
        });
        return redirect303(`${options.errorRedirectBase}?error=server_error`);
    }
}
