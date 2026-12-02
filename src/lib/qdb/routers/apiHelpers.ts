import { NextRequest } from "next/server";
import { apiError, ensureQdbReadyForRequest } from "../http";
import { qdbLogger } from "../logger";
import { getPlatformPolicy } from "../services/platformPolicyService";
import { authenticateExtensionBearer } from "../services/sessionService";
import { hasAdminAccess, type ExtensionAuthContext } from "../services/types";

export async function withExtensionAuth(
    req: NextRequest,
    handler: (ctx: ExtensionAuthContext) => Promise<Response>,
): Promise<Response> {
    try {
        await ensureQdbReadyForRequest();
        const auth = await authenticateExtensionBearer(req.headers.get("authorization"));
        if (!auth.ok) {
            return apiError(auth.status, auth.code, auth.message);
        }
        const policy = await getPlatformPolicy();
        if (policy.maintenanceMode && !hasAdminAccess(auth.ctx.user)) {
            return apiError(
                503,
                "MAINTENANCE_MODE",
                policy.maintenanceMessage || "QuickDB is undergoing maintenance. Please try again soon.",
            );
        }
        return await handler(auth.ctx);
    } catch (error) {
        qdbLogger.error("api_extension_unhandled_error", {
            path: req.nextUrl.pathname,
            message: error instanceof Error ? error.message : String(error),
        });
        return apiError(500, "INTERNAL_ERROR", "An internal server error occurred.");
    }
}

export async function withPublicApi(
    req: NextRequest,
    handler: () => Promise<Response>,
): Promise<Response> {
    try {
        await ensureQdbReadyForRequest();
        return await handler();
    } catch (error) {
        qdbLogger.error("api_public_unhandled_error", {
            path: req.nextUrl.pathname,
            message: error instanceof Error ? error.message : String(error),
        });
        return apiError(500, "INTERNAL_ERROR", "An internal server error occurred.");
    }
}

/**
 * The extension's version for feature gating: `x-quickdb-client-version` header
 * or `client_version` query. null when it did not say, which cannot satisfy a
 * feature's minimum version.
 */
export function extensionClientVersion(req: NextRequest): string | null {
    const v = (req.headers.get("x-quickdb-client-version") || req.nextUrl.searchParams.get("client_version") || "").trim();
    return v && v.length <= 64 ? v : null;
}
