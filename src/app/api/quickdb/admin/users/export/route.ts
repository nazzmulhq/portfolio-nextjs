import { NextRequest, NextResponse } from "next/server";
import { QDB_SESSION_COOKIE_NAME } from "@src/lib/qdb/csrf";
import { ensureQdbReadyForRequest } from "@src/lib/qdb/http";
import { exportSubscribersCsv, parseSubscriberStatus } from "@src/lib/qdb/services/adminService";
import { getPlatformPolicy, isAdminMfaRequired } from "@src/lib/qdb/services/platformPolicyService";
import { getWebSessionByToken } from "@src/lib/qdb/services/sessionService";
import { hasAdminAccess } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

/** Billing CSV for Users & billing, with the page's current search and filters. */
export async function GET(req: NextRequest) {
    await ensureQdbReadyForRequest();
    const session = await getWebSessionByToken(req.cookies.get(QDB_SESSION_COOKIE_NAME)?.value);
    if (!session?.user.isActive || !hasAdminAccess(session.user, "admin.users.read")) {
        return new NextResponse("Forbidden", { status: 403 });
    }
    if (isAdminMfaRequired(await getPlatformPolicy(), session.user) && !session.mfaVerifiedAt) {
        return new NextResponse("Two-factor verification required", { status: 403 });
    }

    const params = req.nextUrl.searchParams;
    const csv = await exportSubscribersCsv({
        search: params.get("q")?.slice(0, 100) || undefined,
        status: parseSubscriberStatus(params.get("status")),
        planCode: params.get("plan")?.slice(0, 32) || undefined,
    });
    const day = new Date().toISOString().slice(0, 10);
    return new NextResponse(csv, {
        headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="quickdb-billing-${day}.csv"`,
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    });
}
