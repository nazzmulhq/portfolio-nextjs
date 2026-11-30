import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiJson, parseJsonBody } from "@src/lib/qdb/http";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import {
    type AppPreferenceCategory,
    getUserPreferencesBundle,
    updateUserPreferenceCategory,
} from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

const syncPrefSchema = z.strictObject({
    category: z.enum([
        "general",
        "appearance",
        "notifications",
        "voice",
        "personalization",
        "pets",
        "keyboard",
    ]),
    settings: z.record(z.string(), z.unknown()),
});

export async function GET(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const prefs = await getUserPreferencesBundle(ctx.user.id);
        return apiJson({ preferences: prefs, ...prefs });
    });
}

export async function PUT(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const raw = await parseJsonBody(req);
        const parsed = syncPrefSchema.safeParse(raw);
        if (!parsed.success) {
            return apiError(422, "VALIDATION_ERROR", "Invalid preference payload.");
        }
        await updateUserPreferenceCategory(
            ctx.user.id,
            parsed.data.category as AppPreferenceCategory,
            parsed.data.settings,
        );
        const updated = await getUserPreferencesBundle(ctx.user.id);
        return apiJson({ preferences: updated, ...updated });
    });
}
