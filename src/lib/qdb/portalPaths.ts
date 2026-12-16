/**
 * The portal's pages. Members land on Plan & billing (which forwards to
 * Profile while plans are hidden); staff land on Users & billing.
 */
export const MEMBER_HOME = "/quickdb/settings/billing";
export const PROFILE_PAGE = "/quickdb/settings/account";
/** The one sign-in page, for members and staff; a signed-in visitor is sent on to their account. */
export const MEMBER_LOGIN = "/quickdb/login";
/** Where a signed-in account without staff access lands when it opens an admin page. */
export const NOT_ADMIN_PATH = "/quickdb/settings/billing?error=not_admin";
/** The public plans page: anyone can see it while the plan mode shows plans. */
export const PUBLIC_PLANS = "/quickdb/billing";
/** Picking a plan on the public page: remembers it, then signs in (`billing/choose/route.ts`). */
export const CHOOSE_PLAN = "/quickdb/billing/choose";

/** Plan & billing with `code` selected and its checkout open. */
export function billingPathForPlan(code: string): string {
    return `${MEMBER_HOME}?plan=${encodeURIComponent(code)}`;
}
/** Admin landing page: the Overview dashboard. */
export const ADMIN_OVERVIEW = "/quickdb/admin";
export const ADMIN_HOME = "/quickdb/admin/users";
export const ADMIN_PLANS = "/quickdb/admin/plans";
export const ADMIN_AUDIT = "/quickdb/admin/audit-logs";
export const ADMIN_LOGINS = "/quickdb/admin/login-history";
export const ADMIN_SECURITY = "/quickdb/admin/security-events";
/** Feature usage: which tools members open, for how long, and what they run. */
export const ADMIN_USAGE = "/quickdb/admin/usage";

/**
 * The member page: profile, current location, sign-ins and places, plan and
 * payments, devices, sessions, feature usage step by step, audit and security.
 */
export function adminMemberPath(userId: string): string {
    return `${ADMIN_HOME}/${encodeURIComponent(userId)}`;
}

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
