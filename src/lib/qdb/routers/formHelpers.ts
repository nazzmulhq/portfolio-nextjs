import { NextRequest } from "next/server";
import { QDB_SESSION_COOKIE_NAME, verifyWebFormCsrf } from "../csrf";
import { ensureQdbReadyForRequest, redirect303 } from "../http";
import { qdbLogger } from "../logger";
import { extractClientIp, logSecurityEvent } from "../rateLimit";
import { getPlatformPolicy, isAdminMfaRequired } from "../services/platformPolicyService";
import { getWebSessionByToken } from "../services/sessionService";
import { hasAdminAccess, type WebSessionContext } from "../services/types";
import { PROFILE_PAGE, withFlash } from "../portalPaths";

/** Portal forms are small; the largest is a profile photo (1 MiB) plus multipart overhead. */
const MAX_FORM_BYTES = 2 * 1024 * 1024;

export async function parseFormDataPayload(req: NextRequest): Promise<Record<string, string>> {
    return (await parseFormWithFiles(req)).fields;
}

/** Form fields, plus any uploaded files (multipart forms only). */
async function parseFormWithFiles(
    req: NextRequest,
): Promise<{ fields: Record<string, string>; files: Record<string, File> }> {
    const fields: Record<string, string> = {};
    const files: Record<string, File> = {};
    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
        const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
        for (const [k, v] of Object.entries(body)) {
            if (typeof v === "string") fields[k] = v;
            else if (typeof v === "boolean" || typeof v === "number") fields[k] = String(v);
        }
        return { fields, files };
    }

    const formData = await req.formData();
    for (const [k, v] of formData.entries()) {
        if (typeof v === "string") fields[k] = v;
        else if (v.size > 0) files[k] = v;
    }
    return { fields, files };
}

export async function withPortalSessionPost(
    req: NextRequest,
    options: {
        requireAdminPermission?: string;
        errorRedirectBase: string;
        allowDuringMaintenance?: boolean;
    },
    handler: (ctx: {
        session: WebSessionContext;
        form: Record<string, string>;
        files: Record<string, File>;
        ipAddress: string;
        userAgent: string;
    }) => Promise<Response>,
): Promise<Response> {
    try {
        await ensureQdbReadyForRequest();
        const rawSession = req.cookies.get(QDB_SESSION_COOKIE_NAME)?.value;
        const session = await getWebSessionByToken(rawSession);

        if (!session) {
            return redirect303("/quickdb/login?error=session_required");
        }
        if (!session.user.isActive) {
            return redirect303("/quickdb/login?error=account_suspended");
        }

        const policy = await getPlatformPolicy();
        if (
            policy.maintenanceMode &&
            !options.allowDuringMaintenance &&
            !hasAdminAccess(session.user)
        ) {
            return redirect303("/quickdb/maintenance");
        }

        const ipAddress = extractClientIp(req);
        const userAgent = req.headers.get("user-agent") || "";

        // Refuse before buffering: browsers always send Content-Length for form posts.
        if (Number(req.headers.get("content-length") || 0) > MAX_FORM_BYTES) {
            return redirect303(withFlash(options.errorRedirectBase, "error", "photo_too_large"));
        }
        const { fields: form, files } = await parseFormWithFiles(req);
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
            return redirect303(withFlash(options.errorRedirectBase, "error", "csrf_failed"));
        }

        if (options.requireAdminPermission) {
            if (!hasAdminAccess(session.user, options.requireAdminPermission)) {
                await logSecurityEvent({
                    eventType: "ADMIN_ESCALATION_BLOCKED",
                    severity: "high",
                    userId: session.user.id,
                    ipAddress,
                    userAgent,
                    requestPath: req.nextUrl.pathname,
                });
                return redirect303(withFlash(PROFILE_PAGE, "error", "forbidden"));
            }
            if (isAdminMfaRequired(policy, session.user) && !session.mfaVerifiedAt) {
                return redirect303("/quickdb/admin/login/mfa");
            }
        }

        return await handler({ session, form, files, ipAddress, userAgent });
    } catch (error) {
        qdbLogger.error("portal_post_error", {
            path: req.nextUrl.pathname,
            message: error instanceof Error ? error.message : String(error),
        });
        return redirect303(withFlash(options.errorRedirectBase, "error", "server_error"));
    }
}
