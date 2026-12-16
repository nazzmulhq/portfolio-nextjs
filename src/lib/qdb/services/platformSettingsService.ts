import { compareVersions, VERSION_RE } from "../featureGates";
import { listActivePlans } from "./entitlementService";
import { getPublishedVersions } from "./extensionReleaseService";
import {
    editablePolicy,
    getPlatformPolicy,
    LOCKED_ACTION_MODES,
    MIN_EXTENSION_MODES,
    parseDomainList,
    PLAN_MODES,
    savePlatformPolicy,
    type MinExtensionMode,
    type PlanMode,
    type PlatformPolicy,
} from "./platformPolicyService";

function isOn(form: Record<string, string>, key: string): boolean {
    return form[key] === "on" || form[key] === "true";
}

/**
 * Validates the admin "Access & sign-in" form against the live plan catalog
 * and persists it. Returns a human-readable message on rejection.
 */
export async function updatePlatformPolicyFromForm(input: {
    form: Record<string, string>;
    actorUserId: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
    const { form } = input;
    const [current, plans] = await Promise.all([getPlatformPolicy(), listActivePlans()]);

    const planMode = (PLAN_MODES as readonly string[]).includes(form.plan_mode)
        ? (form.plan_mode as PlanMode)
        : current.planMode;

    const defaultPlan = plans.find(p => p.code === form.default_plan_code);
    if (!defaultPlan) {
        return { ok: false, message: "Choose an active plan as the default plan." };
    }
    if (planMode === "plan_required" && !plans.some(p => p.isPublic)) {
        return {
            ok: false,
            message: "“Choose a plan” mode needs at least one public plan for members to pick.",
        };
    }

    const loginMethods = {
        email: isOn(form, "login_email"),
        google: isOn(form, "login_google"),
        github: isOn(form, "login_github"),
    };
    if (!loginMethods.email && !loginMethods.google && !loginMethods.github) {
        return { ok: false, message: "Keep at least one member sign-in method turned on." };
    }

    const { domains, invalid } = parseDomainList(form.allowed_email_domains || "");
    if (invalid.length > 0) {
        return { ok: false, message: `Not a valid email domain: ${invalid.slice(0, 3).join(", ")}` };
    }
    if (domains.length > 50) {
        return { ok: false, message: "List at most 50 allowed email domains." };
    }

    const trialEnabled = isOn(form, "trial_enabled");
    const trialDays = Number(form.trial_days || current.trial.days);
    if (!Number.isInteger(trialDays) || trialDays < 1 || trialDays > 365) {
        return { ok: false, message: "Trial length must be between 1 and 365 days." };
    }
    const trialPlanCode = form.trial_plan_code || current.trial.planCode;
    if (trialEnabled && !plans.some(p => p.code === trialPlanCode)) {
        return { ok: false, message: "Choose an active plan for free trials, or turn trials off." };
    }

    const maintenanceMessage = (form.maintenance_message || "").trim();
    const announcement = (form.announcement || "").trim();
    if (maintenanceMessage.length > 500) {
        return { ok: false, message: "Maintenance message must be at most 500 characters." };
    }
    if (announcement.length > 300) {
        return { ok: false, message: "Announcement must be at most 300 characters." };
    }

    const minExtensionMode = (MIN_EXTENSION_MODES as readonly string[]).includes(form.min_ext_mode)
        ? (form.min_ext_mode as MinExtensionMode)
        : current.minExtension.mode;
    const minExtensionVersion = (form.min_ext_version || "").trim().replace(/^v/i, "");
    if (minExtensionMode === "version") {
        if (!VERSION_RE.test(minExtensionVersion)) {
            return { ok: false, message: "Enter the required extension version like 1.2.26." };
        }
        // Requiring a version members can't install yet would lock everyone out.
        const published = await getPublishedVersions();
        if (published.both && (compareVersions(minExtensionVersion, published.both) ?? 0) > 0) {
            return {
                ok: false,
                message: `QuickDB ${minExtensionVersion} isn't on both stores yet (Marketplace ${published.marketplace}, Open VSX ${published.openVsx}), so members couldn't update to it.`,
            };
        }
    }

    const next: Omit<PlatformPolicy, "updatedAt"> = {
        ...editablePolicy(current),
        planMode,
        defaultPlanCode: defaultPlan.code,
        allowSignups: isOn(form, "allow_signups"),
        allowedEmailDomains: domains,
        loginMethods,
        requireProfileStep: isOn(form, "require_profile_step"),
        requireAdminMfa: isOn(form, "require_admin_mfa"),
        maintenanceMode: isOn(form, "maintenance_mode"),
        maintenanceMessage,
        announcement,
        trial: { enabled: trialEnabled, days: trialDays, planCode: trialPlanCode },
        lockedActions: (LOCKED_ACTION_MODES as readonly string[]).includes(form.locked_actions)
            ? (form.locked_actions as PlatformPolicy["lockedActions"])
            : current.lockedActions,
        minExtension: {
            mode: minExtensionMode,
            version: minExtensionMode === "version" ? minExtensionVersion : current.minExtension.version,
        },
        usageTracking: isOn(form, "usage_tracking"),
    };

    await savePlatformPolicy({ next, actorUserId: input.actorUserId });
    return { ok: true };
}
