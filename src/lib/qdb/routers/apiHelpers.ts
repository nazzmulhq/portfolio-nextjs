import { NextRequest } from "next/server";
import { apiError, ensureQdbReadyForRequest } from "../http";
import { qdbLogger } from "../logger";
import { authenticateExtensionBearer } from "../services/sessionService";
import type { ExtensionAuthContext } from "../services/types";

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
