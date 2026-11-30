import { NextRequest, NextResponse } from "next/server";
import { QDB_SESSION_COOKIE_NAME, verifyWebFormCsrf } from "@src/lib/qdb/csrf";
import { ensureQdbReadyForRequest, redirect303 } from "@src/lib/qdb/http";
import { extractClientIp, logSecurityEvent } from "@src/lib/qdb/rateLimit";
import { getWebSessionByToken } from "@src/lib/qdb/services/sessionService";
import {
    deleteUserStorageFile,
    getUserStorageFileBlob,
    uploadUserStorageFile,
} from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    await ensureQdbReadyForRequest();
    const rawSession = req.cookies.get(QDB_SESSION_COOKIE_NAME)?.value;
    const session = await getWebSessionByToken(rawSession);
    if (!session || !session.user.isActive || !session.user.onboardingCompleted) {
        return redirect303("/quickdb/login");
    }

    const fileId = (req.nextUrl.searchParams.get("download") || "").trim();
    if (!fileId) {
        return redirect303("/quickdb/admin/settings/data/storage");
    }

    // Strict IDOR-guarded query: WHERE id = ? AND user_id = ?
    const file = await getUserStorageFileBlob(fileId, session.user.id);
    if (!file) {
        await logSecurityEvent({
            eventType: "IDOR_ATTEMPT",
            severity: "medium",
            userId: session.user.id,
            ipAddress: extractClientIp(req),
            requestPath: req.nextUrl.pathname,
            metadata: { resource: "user_storage_files", target_id: fileId },
        });
        return new NextResponse("Not found", { status: 404 });
    }

    const safeAttachmentName = file.file_name.replace(/[^a-zA-Z0-9._-]/g, "_");
    return new NextResponse(new Uint8Array(file.content_blob), {
        status: 200,
        headers: {
            "Content-Type": file.mime_type || "application/octet-stream",
            "Content-Disposition": `attachment; filename="${safeAttachmentName}"`,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store, private",
        },
    });
}

export async function POST(req: NextRequest) {
    await ensureQdbReadyForRequest();
    const ipAddress = extractClientIp(req);
    const rawSession = req.cookies.get(QDB_SESSION_COOKIE_NAME)?.value;
    const session = await getWebSessionByToken(rawSession);
    if (!session || !session.user.isActive || !session.user.onboardingCompleted) {
        return redirect303("/quickdb/login");
    }

    const formData = await req.formData();
    const csrfToken = typeof formData.get("csrf_token") === "string" ? String(formData.get("csrf_token")) : "";
    const csrfCheck = verifyWebFormCsrf({
        req,
        submittedToken: csrfToken,
        sessionCsrfToken: session.csrfToken,
    });
    if (!csrfCheck.ok) {
        await logSecurityEvent({
            eventType: "CSRF_FAIL",
            severity: "high",
            userId: session.user.id,
            ipAddress,
            requestPath: req.nextUrl.pathname,
        });
        return redirect303("/quickdb/admin/settings/data/storage?error=csrf_failed");
    }

    const action = typeof formData.get("action") === "string" ? String(formData.get("action")) : "upload";
    if (action === "delete") {
        const fileId = typeof formData.get("file_id") === "string" ? String(formData.get("file_id")) : "";
        await deleteUserStorageFile(fileId, session.user.id, ipAddress);
        return redirect303("/quickdb/admin/settings/data/storage?ok=deleted");
    }

    const uploaded = formData.get("file");
    if (!uploaded || typeof uploaded === "string") {
        return redirect303("/quickdb/admin/settings/data/storage?error=missing_file");
    }

    const arrayBuf = await uploaded.arrayBuffer();
    const res = await uploadUserStorageFile({
        userId: session.user.id,
        fileName: uploaded.name || "upload.bin",
        declaredMime: uploaded.type || "",
        buffer: Buffer.from(arrayBuf),
        ipAddress,
    });

    if (!res.ok) {
        return redirect303(
            `/quickdb/admin/settings/data/storage?error=${encodeURIComponent(res.message)}`,
        );
    }

    return redirect303("/quickdb/admin/settings/data/storage?ok=uploaded");
}
