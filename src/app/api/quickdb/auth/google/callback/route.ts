import { NextRequest } from "next/server";
import { completeOAuthRedirect } from "@src/lib/qdb/routers/oauthFlow";
import { completeGoogleOAuth } from "@src/lib/qdb/services/oauthService";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    const code = req.nextUrl.searchParams.get("code") || "";
    return completeOAuthRedirect({
        req,
        provider: "google",
        returnedState: req.nextUrl.searchParams.get("state") || "",
        hasCode: Boolean(code),
        resolveUser: (saved, surface) =>
            completeGoogleOAuth({
                code,
                codeVerifier: saved.code_verifier || "",
                expectedNonce: saved.nonce || "",
                surface,
            }),
    });
}
