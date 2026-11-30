import { NextRequest } from "next/server";
import { QDB_EXT_TX_COOKIE_NAME, QDB_SESSION_COOKIE_NAME } from "@src/lib/qdb/csrf";
import {
    buildSecureCookieOptions,
    ensureQdbReadyForRequest,
    readExtAuthTxFromRequest,
    redirect303,
} from "@src/lib/qdb/http";
import { issueExtensionAuthorizationCode } from "@src/lib/qdb/services/extensionAuthService";
import { getRequiredOnboardingStep } from "@src/lib/qdb/services/onboardingService";
import { getWebSessionByToken } from "@src/lib/qdb/services/sessionService";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
    await ensureQdbReadyForRequest();
    const rawSession = req.cookies.get(QDB_SESSION_COOKIE_NAME)?.value;
    const session = await getWebSessionByToken(rawSession);

    if (!session) {
        return redirect303("/quickdb/login?error=session_required");
    }
    if (!session.user.isActive) {
        return redirect303("/quickdb/login?error=account_suspended");
    }

    const pendingStep = getRequiredOnboardingStep(session.user);
    if (pendingStep) {
        return redirect303(`/quickdb/onboarding/${pendingStep}`);
    }

    const txId = readExtAuthTxFromRequest(req) || req.nextUrl.searchParams.get("tx_id");
    if (!txId) {
        return redirect303("/quickdb/dashboard");
    }

    const issued = await issueExtensionAuthorizationCode({
        txId,
        userId: session.user.id,
    });

    if (!issued.ok) {
        if (issued.code === "ONBOARDING_INCOMPLETE") {
            return redirect303("/quickdb/onboarding/step-1");
        }
        if (issued.code === "SUBSCRIPTION_REQUIRED") {
            return redirect303("/quickdb/onboarding/step-3");
        }
        return redirect303("/quickdb/link-expired");
    }

    const response = redirect303(issued.redirectUrl);
    response.cookies.set(QDB_EXT_TX_COOKIE_NAME, "", buildSecureCookieOptions(0, true));
    return response;
}
