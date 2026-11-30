import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { dataPrivacyControlsSchema } from "@src/lib/qdb/sanitize";
import {
    createGdprExportJob,
    deleteAllUserDataAndHistory,
    updateDataPrivacyControls,
} from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { errorRedirectBase: "/quickdb/admin/settings/data/controls" },
        async ({ session, form, ipAddress }) => {
            if (form.action === "export") {
                await createGdprExportJob(session.user.id, ipAddress);
                return redirect303("/quickdb/admin/settings/data/controls?ok=export_ready");
            }

            if (form.action === "delete_all") {
                await deleteAllUserDataAndHistory(session.user.id, ipAddress);
                return redirect303("/quickdb/admin/settings/data/controls?ok=history_cleared");
            }

            const parsed = dataPrivacyControlsSchema.safeParse({
                allow_telemetry: form.allow_telemetry === "on" || form.allow_telemetry === "true",
                allow_model_training:
                    form.allow_model_training === "on" || form.allow_model_training === "true",
                chat_retention_days: Number(form.chat_retention_days ?? 90),
                csrf_token: form.csrf_token,
            });
            if (!parsed.success) {
                return redirect303("/quickdb/admin/settings/data/controls?error=validation");
            }

            await updateDataPrivacyControls({
                userId: session.user.id,
                allowTelemetry: parsed.data.allow_telemetry,
                allowModelTraining: parsed.data.allow_model_training,
                chatRetentionDays: parsed.data.chat_retention_days,
                ipAddress,
            });

            return redirect303("/quickdb/admin/settings/data/controls?ok=saved");
        },
    );
}
