import { NextRequest } from "next/server";
import { EXTENSION_TOOLS } from "@src/lib/qdb/catalog";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { parentalControlsSchema } from "@src/lib/qdb/sanitize";
import { updateParentalControls } from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { errorRedirectBase: "/quickdb/settings/parental-controls" },
        async ({ session, form, ipAddress }) => {
            const rawRestricted = EXTENSION_TOOLS.filter(t => form[`restricted_${t.key}`] === "on").map(t => t.key);
            const dailyMinutesRaw = form.daily_usage_limit_minutes?.trim();
            const parsed = parentalControlsSchema.safeParse({
                is_enabled: form.is_enabled === "on" || form.is_enabled === "true",
                restricted_features: rawRestricted,
                daily_usage_limit_minutes: dailyMinutesRaw ? Number(dailyMinutesRaw) : null,
                content_filter_level: form.content_filter_level || "moderate",
                csrf_token: form.csrf_token,
            });
            if (!parsed.success) {
                return redirect303("/quickdb/settings/parental-controls?error=validation");
            }

            await updateParentalControls({
                userId: session.user.id,
                actorUserId: session.user.id,
                isEnabled: parsed.data.is_enabled,
                restrictedFeatures: parsed.data.restricted_features,
                dailyUsageLimitMinutes: parsed.data.daily_usage_limit_minutes,
                contentFilterLevel: parsed.data.content_filter_level,
                ipAddress,
            });

            return redirect303("/quickdb/settings/parental-controls?ok=saved");
        },
    );
}
