import { NextRequest } from "next/server";
import { QDB_SESSION_COOKIE_NAME } from "@src/lib/qdb/csrf";
import { buildSecureCookieOptions, redirect303 } from "@src/lib/qdb/http";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { revokeWebSessionByToken } from "@src/lib/qdb/services/sessionService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withPortalSessionPost(
        req,
        { errorRedirectBase: "/quickdb/login", allowDuringMaintenance: true },
        async ({ form }) => {
            const rawSession = req.cookies.get(QDB_SESSION_COOKIE_NAME)?.value;
            await revokeWebSessionByToken(rawSession);
            const target =
                form.return_to === "admin"
                    ? "/quickdb/admin/login?logged_out=1"
                    : "/quickdb/login?logged_out=1";
            const res = redirect303(target);
            res.cookies.set(QDB_SESSION_COOKIE_NAME, "", buildSecureCookieOptions(0, true));
            return res;
        },
    );
}
