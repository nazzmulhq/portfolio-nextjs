import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { trustedContactSchema } from "@src/lib/qdb/sanitize";
import {
    addTrustedContact,
    revokeTrustedContact,
    verifyTrustedContactForUser,
} from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { errorRedirectBase: "/quickdb/admin/settings/trusted-contact" },
        async ({ session, form, ipAddress }) => {
            if (form.action === "revoke" && form.contact_id) {
                await revokeTrustedContact(form.contact_id, session.user.id, ipAddress);
                return redirect303("/quickdb/admin/settings/trusted-contact?ok=revoked");
            }
            if (form.action === "verify" && form.contact_id) {
                await verifyTrustedContactForUser(form.contact_id, session.user.id);
                return redirect303("/quickdb/admin/settings/trusted-contact?ok=verified");
            }

            const parsed = trustedContactSchema.safeParse({
                contact_name: form.contact_name,
                contact_email: form.contact_email,
                relationship: form.relationship,
                csrf_token: form.csrf_token,
            });
            if (!parsed.success) {
                return redirect303("/quickdb/admin/settings/trusted-contact?error=validation");
            }

            await addTrustedContact({
                userId: session.user.id,
                contactName: parsed.data.contact_name,
                contactEmail: parsed.data.contact_email,
                relationship: parsed.data.relationship,
                ipAddress,
            });

            return redirect303("/quickdb/admin/settings/trusted-contact?ok=added");
        },
    );
}
