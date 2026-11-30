import { NextRequest, NextResponse } from "next/server";
import { QDB_SESSION_COOKIE_NAME } from "@src/lib/qdb/csrf";
import { ensureQdbReadyForRequest, redirect303 } from "@src/lib/qdb/http";
import { getWebSessionByToken } from "@src/lib/qdb/services/sessionService";
import { downloadGdprExportBlob } from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export async function GET(
    req: NextRequest,
    ctx: RouteContext<"/api/quickdb/admin/settings/data/export/[jobId]">,
) {
    await ensureQdbReadyForRequest();
    const rawSession = req.cookies.get(QDB_SESSION_COOKIE_NAME)?.value;
    const session = await getWebSessionByToken(rawSession);
    if (!session || !session.user.isActive || !session.user.onboardingCompleted) {
        return redirect303("/quickdb/login");
    }

    const { jobId } = await ctx.params;
    const blob = await downloadGdprExportBlob(jobId, session.user.id);
    if (!blob) {
        return new NextResponse("Export not found", { status: 404 });
    }

    return new NextResponse(new Uint8Array(blob.content_blob), {
        status: 200,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": `attachment; filename="quickdb-gdpr-export-${jobId.slice(0, 8)}.json"`,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store, private",
        },
    });
}
