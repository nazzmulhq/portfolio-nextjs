import { randomUuid } from "../crypto";
import { withTransaction } from "../db";
import { adminRepository, entitlementRepository, userRepository } from "../repositories";
import type { SubscriberRow, SubscriberStatusFilter } from "../repositories/adminRepository";
import { normalizeEmail } from "../sanitize";
import { invalidateEntitlementCache } from "./entitlementService";
import { syncUserEntitlementsFromPlan } from "./onboardingService";
import { revokeAllUserSessions, revokeDeviceForUser } from "./sessionService";
import { parseJsonCol, toBool, toIso } from "./types";
import { findUserById, recordAuditLog, resolveAvatarUrl, toSafeUserDto } from "./userService";

const SUBSCRIBERS_PAGE_SIZE = 25;
const STAFF_ROLES = new Set(["super_admin", "admin", "support"]);

const SUBSCRIBER_STATUS_FILTERS: readonly SubscriberStatusFilter[] = [
    "active",
    "trialing",
    "past_due",
    "suspended",
    "staff",
];

export function parseSubscriberStatus(raw: string | null | undefined): SubscriberStatusFilter | undefined {
    return SUBSCRIBER_STATUS_FILTERS.find(s => s === raw);
}

function monthlyCents(priceCents: number, interval: string | null): number {
    return interval === "year" ? Math.round(priceCents / 12) : priceCents;
}

// ── Users & billing ──

/** Revenue figures for the Users & Billing header: MRR, paid members, trial conversion, past due. */
export async function getBillingOverview() {
    const [planRows, totalRow, trialRow, newPaidRows] = await adminRepository.getBillingMetrics();

    const mrrByCurrency = new Map<string, number>();
    let paidUsers = 0;
    let pastDue = 0;
    let atRiskCents = 0;
    const plans = planRows.map(r => {
        const active = Number(r.active_cnt || 0);
        const trialing = Number(r.trial_cnt || 0);
        const overdue = Number(r.past_due_cnt || 0);
        const price = Number(r.price_cents || 0);
        const mrrCents = price > 0 ? monthlyCents(price, r.billing_interval) * active : 0;
        if (price > 0) {
            paidUsers += active;
            pastDue += overdue;
            atRiskCents += monthlyCents(price, r.billing_interval) * overdue;
            mrrByCurrency.set(r.currency, (mrrByCurrency.get(r.currency) ?? 0) + mrrCents);
        }
        return {
            planId: r.plan_id,
            code: r.code,
            name: r.name,
            priceCents: price,
            currency: r.currency,
            interval: r.billing_interval,
            active,
            trialing,
            pastDue: overdue,
            mrrCents,
        };
    });

    // Plans can be priced in different currencies; headline figures use the largest one.
    const byCurrency = [...mrrByCurrency.entries()].sort((a, b) => b[1] - a[1]);
    const currency = byCurrency[0]?.[0] ?? plans.find(p => p.priceCents > 0)?.currency ?? "usd";
    const mrrCents = mrrByCurrency.get(currency) ?? 0;
    const newMrrCents = newPaidRows.reduce(
        (sum, r) => sum + monthlyCents(Number(r.price_cents || 0), r.billing_interval),
        0,
    );

    const started = Number(trialRow?.started || 0);
    const converted = Number(trialRow?.converted || 0);
    return {
        currency,
        mrrCents,
        otherCurrencies: byCurrency.filter(([c]) => c !== currency).map(([c, cents]) => ({ currency: c, cents })),
        newMrrCents,
        paidUsers,
        totalUsers: Number(totalRow?.cnt || 0),
        trial: {
            started,
            running: Number(trialRow?.running || 0),
            converted,
            rate: started > 0 ? converted / started : null,
        },
        pastDue: { count: pastDue, atRiskCents },
        plans,
    };
}

export type BillingOverview = Awaited<ReturnType<typeof getBillingOverview>>;

/** The status a member's row shows: suspension wins over the subscription's own status. */
function displayStatus(row: SubscriberRow): string {
    if (!toBool(row.is_active)) return "suspended";
    if (!row.sub_status) return "none";
    if (row.sub_status === "unpaid") return "past_due";
    return row.sub_status;
}

function toSubscriber(row: SubscriberRow, roles: string[]) {
    const meta = parseJsonCol<Record<string, unknown>>(row.onboarding_meta_json, {});
    const status = displayStatus(row);
    const price = Number(row.price_cents || 0);
    return {
        id: row.id,
        email: row.email,
        name: row.name,
        organization: typeof meta.organization === "string" ? meta.organization : "",
        avatarUrl: resolveAvatarUrl(row.id, row.photo_updated_at, row.avatar_url),
        isActive: toBool(row.is_active),
        onboardingCompleted: toBool(row.onboarding_completed),
        createdAt: toIso(row.created_at),
        roles,
        isStaff: roles.some(r => STAFF_ROLES.has(r)),
        plan: row.plan_code
            ? {
                  code: row.plan_code,
                  name: row.plan_name ?? row.plan_code,
                  priceCents: price,
                  currency: row.currency ?? "usd",
                  interval: row.billing_interval ?? "month",
                  deviceLimit: Number(row.device_limit || 0),
              }
            : null,
        status,
        renewsAt: toIso(row.current_period_end),
        cancelAtPeriodEnd: toBool(row.cancel_at_period_end),
        trialEnd: toIso(row.trial_end),
        devicesActive: Number(row.devices_active || 0),
        mrrCents: status === "active" && price > 0 ? monthlyCents(price, row.billing_interval) : 0,
    };
}

export type SubscriberListItem = ReturnType<typeof toSubscriber>;

async function rolesByUser(userIds: string[]): Promise<Map<string, string[]>> {
    const roleMap = new Map<string, string[]>();
    for (const r of await adminRepository.listRoleCodesForUsers(userIds)) {
        const list = roleMap.get(r.user_id) ?? [];
        list.push(r.code);
        roleMap.set(r.user_id, list);
    }
    return roleMap;
}

export interface SubscriberFilters {
    search?: string;
    status?: SubscriberStatusFilter;
    planCode?: string;
}

export async function listSubscribersPage(input: SubscriberFilters & { page?: number }) {
    const page = Math.max(1, Math.trunc(input.page || 1));
    const { rows, total } = await adminRepository.listSubscribersPage({
        search: input.search,
        status: input.status,
        planCode: input.planCode,
        limit: SUBSCRIBERS_PAGE_SIZE,
        offset: (page - 1) * SUBSCRIBERS_PAGE_SIZE,
    });
    const roleMap = await rolesByUser(rows.map(r => r.id));
    return {
        items: rows.map(r => toSubscriber(r, roleMap.get(r.id) ?? [])),
        total,
        page,
        pageCount: Math.max(1, Math.ceil(total / SUBSCRIBERS_PAGE_SIZE)),
    };
}

/** A spreadsheet cell that can't run as a formula when the CSV is opened in Excel or Sheets. */
function csvCell(value: unknown): string {
    let s = value === null || value === undefined ? "" : String(value);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const CSV_EXPORT_LIMIT = 10_000;

/** Billing export of every member matching the filters (first 10,000). */
export async function exportSubscribersCsv(filters: SubscriberFilters): Promise<string> {
    const { rows } = await adminRepository.listSubscribersPage({ ...filters, limit: CSV_EXPORT_LIMIT, offset: 0 });
    const roleMap = await rolesByUser(rows.map(r => r.id));
    const header = [
        "email",
        "name",
        "organization",
        "plan",
        "status",
        "price",
        "currency",
        "interval",
        "mrr",
        "devices_active",
        "device_limit",
        "renews_or_ends",
        "cancel_at_period_end",
        "roles",
        "member_since",
    ];
    const lines = [header.join(",")];
    for (const row of rows) {
        const s = toSubscriber(row, roleMap.get(row.id) ?? []);
        lines.push(
            [
                s.email,
                s.name ?? "",
                s.organization,
                s.plan?.name ?? "",
                s.status,
                s.plan ? (s.plan.priceCents / 100).toFixed(2) : "",
                s.plan?.currency.toUpperCase() ?? "",
                s.plan?.interval ?? "",
                (s.mrrCents / 100).toFixed(2),
                s.devicesActive,
                s.plan?.deviceLimit ?? "",
                s.renewsAt ?? "",
                s.cancelAtPeriodEnd ? "yes" : "no",
                s.roles.join(" "),
                s.createdAt ?? "",
            ]
                .map(csvCell)
                .join(","),
        );
    }
    return lines.join("\r\n") + "\r\n";
}

export async function getAdminUserDetail(userId: string) {
    const userRow = await userRepository.findById(userId);
    if (!userRow) return null;
    const user = await toSafeUserDto(userRow);

    const [devices, subscriptions, entitlements, roles] =
        await adminRepository.getUserDetailCollections(userId);

    return { user, devices, subscriptions, entitlements, availableRoles: roles };
}

export async function adminSetUserActiveState(input: {
    actorUserId: string;
    targetUserId: string;
    isActive: boolean;
    ipAddress?: string;
}): Promise<void> {
    if (input.actorUserId === input.targetUserId && !input.isActive) {
        throw new AdminActionError("self_suspend", "Administrators cannot suspend their own account.");
    }
    await userRepository.setActiveState(input.targetUserId, input.isActive);
    if (!input.isActive) {
        await revokeAllUserSessions(input.targetUserId);
    }
    await recordAuditLog({
        actorUserId: input.actorUserId,
        targetUserId: input.targetUserId,
        action: input.isActive ? "ADMIN_USER_ACTIVATED" : "ADMIN_USER_SUSPENDED",
        resourceType: "users",
        resourceId: input.targetUserId,
        ipAddress: input.ipAddress,
    });
}

export class AdminActionError extends Error {
    constructor(public readonly code: string, message: string) {
        super(message);
        this.name = "AdminActionError";
    }
}

/**
 * Sets the user's single RBAC role (replacing any previous ones), so demotion
 * works. Only super admins can grant or revoke admin-level roles.
 */
export async function adminSetUserRole(input: {
    actorUserId: string;
    actorRoles: string[];
    targetUserId: string;
    roleCode: string;
    ipAddress?: string;
}): Promise<void> {
    if (input.actorUserId === input.targetUserId) {
        throw new AdminActionError("self_role_change", "Administrators cannot change their own role.");
    }
    const target = await findUserById(input.targetUserId);
    if (!target) throw new AdminActionError("user_not_found", "User not found.");

    const actorIsSuper = input.actorRoles.includes("super_admin");
    const touchesPrivileged =
        ["super_admin", "admin"].includes(input.roleCode) ||
        target.roles.some(r => r === "super_admin" || r === "admin");
    if (touchesPrivileged && !actorIsSuper) {
        throw new AdminActionError(
            "super_admin_required",
            "Only a super administrator can grant or revoke administrator roles.",
        );
    }
    if (target.roles.includes("super_admin") && input.roleCode !== "super_admin") {
        const remaining = await adminRepository.countUsersWithRole("super_admin");
        if (remaining <= 1) {
            throw new AdminActionError("last_super_admin", "The last super administrator cannot be demoted.");
        }
    }

    const role = await adminRepository.findRoleByCode(input.roleCode);
    if (!role) throw new AdminActionError("invalid_role", "Role not found.");

    await adminRepository.replaceUserRoles(input.targetUserId, role.id);
    await recordAuditLog({
        actorUserId: input.actorUserId,
        targetUserId: input.targetUserId,
        action: "ADMIN_ROLE_SET",
        resourceType: "user_roles",
        details: { role_code: input.roleCode, previous: target.roles },
        ipAddress: input.ipAddress,
    });
}

/**
 * Pre-creates an account so the person can sign in even while public sign-ups
 * are closed or their domain is outside the allowlist.
 */
export async function adminInviteUser(input: {
    actorUserId: string;
    email: string;
    name?: string;
    planCode?: string;
    ipAddress?: string;
}): Promise<{ userId: string; existed: boolean }> {
    const email = normalizeEmail(input.email);
    const result = await withTransaction(async tx => {
        const existing = await userRepository.findByEmailForUpdate(email, tx);
        if (existing) return { userId: existing.id, existed: true };
        const userId = randomUuid();
        await userRepository.createUser(
            { id: userId, email, name: input.name?.trim().slice(0, 100) || null },
            tx,
        );
        await userRepository.ensureUserDefaults(userId, tx);
        return { userId, existed: false };
    });

    if (!result.existed) {
        await recordAuditLog({
            actorUserId: input.actorUserId,
            targetUserId: result.userId,
            action: "ADMIN_USER_INVITED",
            resourceType: "users",
            resourceId: result.userId,
            details: { email },
            ipAddress: input.ipAddress,
        });
    }
    if (input.planCode) {
        await adminChangeUserPlan({
            actorUserId: input.actorUserId,
            targetUserId: result.userId,
            planCode: input.planCode,
            durationDays: null,
            ipAddress: input.ipAddress,
        });
    }
    return result;
}

export async function adminRevokeDevice(input: {
    actorUserId: string;
    deviceId: string;
    ipAddress?: string;
}): Promise<void> {
    const dev = await adminRepository.findDeviceOwner(input.deviceId);
    if (!dev) throw new Error("Device not found.");
    await revokeDeviceForUser(input.deviceId, dev.user_id);
    await recordAuditLog({
        actorUserId: input.actorUserId,
        targetUserId: dev.user_id,
        action: "ADMIN_DEVICE_REVOKED",
        resourceType: "extension_devices",
        resourceId: input.deviceId,
        ipAddress: input.ipAddress,
    });
}

/**
 * Grants a plan without payment. `durationDays: null` means it never expires
 * in practice (10 years).
 */
export async function adminChangeUserPlan(input: {
    actorUserId: string;
    targetUserId: string;
    planCode: string;
    durationDays: number | null;
    ipAddress?: string;
}): Promise<void> {
    const plan = await entitlementRepository.findActivePlanByCode(input.planCode);
    if (!plan) throw new AdminActionError("invalid_plan", "Target plan not found or archived.");

    const target = await findUserById(input.targetUserId);
    if (!target) throw new AdminActionError("user_not_found", "User not found.");

    const days = input.durationDays ?? 3650;
    await withTransaction(async tx => {
        await entitlementRepository.cancelActiveSubscriptions(input.targetUserId, tx);
        await entitlementRepository.insertSubscription(
            {
                id: randomUuid(),
                userId: input.targetUserId,
                planId: plan.id,
                stripeCustomerId: null,
                stripeSubscriptionId: null,
                status: "active",
                periodEndDays: days,
            },
            tx,
        );
        await syncUserEntitlementsFromPlan(tx, input.targetUserId, plan.id, "plan");
    });

    await invalidateEntitlementCache(input.targetUserId);
    await recordAuditLog({
        actorUserId: input.actorUserId,
        targetUserId: input.targetUserId,
        action: "ADMIN_PLAN_CHANGED",
        resourceType: "subscriptions",
        details: { plan_code: input.planCode, duration_days: input.durationDays },
        ipAddress: input.ipAddress,
    });
}

export async function listAuditLogs(limit = 100, search = "") {
    return adminRepository.listAuditLogs(limit, search);
}

export async function listGlobalLoginHistory(limit = 100, status = "") {
    return adminRepository.listLoginHistory(limit, status);
}

export async function listSecurityEvents(limit = 100, severity = "") {
    const allowed = ["low", "medium", "high", "critical"];
    return adminRepository.listSecurityEvents(limit, allowed.includes(severity) ? severity : "");
}
