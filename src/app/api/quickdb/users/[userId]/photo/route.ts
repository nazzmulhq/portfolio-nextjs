import { NextRequest, NextResponse } from "next/server";
import { QDB_SESSION_COOKIE_NAME } from "@src/lib/qdb/csrf";
import { ensureQdbReadyForRequest } from "@src/lib/qdb/http";
import { getWebSessionByToken } from "@src/lib/qdb/services/sessionService";
import { getProfilePhoto } from "@src/lib/qdb/services/settingsService";
import { hasAdminAccess } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

/** A member's uploaded profile photo: for the member, and for admins who can see accounts. */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/quickdb/users/[userId]/photo">) {
    const { userId } = await ctx.params;
    await ensureQdbReadyForRequest();
    const session = await getWebSessionByToken(req.cookies.get(QDB_SESSION_COOKIE_NAME)?.value);
    const allowed =
        session?.user.isActive &&
        (session.user.id === userId || hasAdminAccess(session.user, "admin.users.read"));
    const photo = allowed ? await getProfilePhoto(userId) : null;
    if (!photo) return new NextResponse(null, { status: 404 });

    return new NextResponse(new Uint8Array(photo.data), {
        headers: {
            "Content-Type": photo.content_type,
            "Content-Length": String(photo.data.length),
            // The URL carries the upload time, so a changed photo gets a new URL.
            "Cache-Control": "private, max-age=31536000, immutable",
            "Content-Security-Policy": "default-src 'none'; sandbox",
            "X-Content-Type-Options": "nosniff",
            "Content-Disposition": "inline",
        },
    });
}
