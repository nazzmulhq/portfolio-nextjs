import { NextRequest } from "next/server";
import { redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { archiveOrRestoreChat, deleteChatForUser } from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { errorRedirectBase: "/quickdb/admin/settings/data/archived-chats" },
        async ({ session, form }) => {
            const chatId = (form.chat_id || "").trim();
            if (!chatId) {
                return redirect303("/quickdb/admin/settings/data/archived-chats?error=missing_chat");
            }

            if (form.action === "restore") {
                await archiveOrRestoreChat(chatId, session.user.id, false);
                return redirect303("/quickdb/admin/settings/data/archived-chats?ok=restored");
            }

            if (form.action === "delete") {
                await deleteChatForUser(chatId, session.user.id);
                return redirect303("/quickdb/admin/settings/data/archived-chats?ok=deleted");
            }

            return redirect303("/quickdb/admin/settings/data/archived-chats");
        },
    );
}
