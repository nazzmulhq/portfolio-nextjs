/**
 * The portal's pages. Members land on Plan & billing (which forwards to
 * Profile while plans are hidden); staff land on Users & billing.
 */
export const MEMBER_HOME = "/quickdb/settings/billing";
export const PROFILE_PAGE = "/quickdb/settings/account";
/** Admin landing page: the Overview dashboard. */
export const ADMIN_OVERVIEW = "/quickdb/admin";
export const ADMIN_HOME = "/quickdb/admin/users";
export const ADMIN_PLANS = "/quickdb/admin/plans";
export const ADMIN_AUDIT = "/quickdb/admin/audit-logs";
export const ADMIN_LOGINS = "/quickdb/admin/login-history";
export const ADMIN_SECURITY = "/quickdb/admin/security-events";

/** A member's row in Users & billing, opened in its Manage panel. */
export function adminUserPath(userId: string): string {
    return `${ADMIN_HOME}?manage=${encodeURIComponent(userId)}`;
}

/** A plan's tab on Plan & action permissions (`new` opens the create form). */
export function adminPlanPath(planId: string): string {
    return `${ADMIN_PLANS}?plan=${encodeURIComponent(planId)}`;
}

/** Appends `?ok=` / `?error=` to a path that may already carry a query string. */
export function withFlash(path: string, kind: "ok" | "error", code: string): string {
    return `${path}${path.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(code)}`;
}
