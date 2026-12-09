import { NextRequest } from "next/server";
import { z } from "zod";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { planCodeSchema, safeTextField } from "@src/lib/qdb/sanitize";
import { AdminActionError, adminInviteUser } from "@src/lib/qdb/services/adminService";
import { ADMIN_HOME, adminUserPath, withFlash } from "@src/lib/qdb/portalPaths";

export const dynamic = "force-dynamic";

const inviteSchema = z.object({
    email: z.email("Enter a valid email address.").trim().max(255),
    name: safeTextField(2, 100, "Name").optional().or(z.literal("")),
    plan_code: planCodeSchema.optional().or(z.literal("")),
});

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { requireAdminPermission: "admin.users.manage", errorRedirectBase: ADMIN_HOME },
        async ({ session, form, ipAddress }) => {
            const parsed = inviteSchema.safeParse({
                email: form.email ?? "",
                name: form.name ?? "",
                plan_code: form.plan_code ?? "",
            });
            if (!parsed.success) {
                const msg = parsed.error.issues[0]?.message || "Invalid invite details.";
                return redirect303(withFlash(`${ADMIN_HOME}?panel=invite`, "error", msg));
            }
            try {
                const result = await adminInviteUser({
                    actorUserId: session.user.id,
                    email: parsed.data.email,
                    name: parsed.data.name || undefined,
                    planCode: parsed.data.plan_code || undefined,
                    ipAddress,
                });
                return redirect303(
                    `${adminUserPath(result.userId)}&ok=${result.existed ? "user_exists" : "user_invited"}`,
                );
            } catch (error) {
                if (error instanceof AdminActionError) {
                    return redirect303(withFlash(ADMIN_HOME, "error", error.code));
                }
                throw error;
            }
        },
    );
}
