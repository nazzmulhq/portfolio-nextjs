import { humanize } from "./format";
import { Icon } from "./icons";

const ERROR_MESSAGES: Record<string, string> = {
    csrf_failed: "The form expired. Reload the page and submit it again.",
    server_error: "Something went wrong on our side. Try again in a moment.",
    invalid_email: "Enter a valid email address.",
    rate_limited: "Too many sign-in links requested. Wait a minute and try again.",
    account_suspended: "This account is suspended. Contact an administrator.",
    account_deactivated: "This account has been deactivated.",
    session_required: "Sign in to continue.",
    oauth_unavailable: "That sign-in provider isn't configured yet. Use another method.",
    oauth_state_invalid: "The sign-in attempt expired. Start again.",
    oauth_failed: "We couldn't verify that account. Make sure its email address is verified.",
    method_disabled: "That sign-in method is turned off. Use another method.",
    signups_closed: "New sign-ups are closed. Ask an administrator for access.",
    domain_not_allowed: "Sign-ups are limited to approved email domains.",
    not_admin: "That account doesn't have administrator access.",
    forbidden: "You don't have permission to open that section.",
    forbidden_section: "Your role doesn't include that section of the admin console.",
    invalid_mfa_code: "That code didn't match. Enter the current 6-digit code or a recovery code.",
    invalid_plan: "That plan isn't available. Pick another plan.",
    payments_unavailable: "That plan can't be bought online yet. Pick a free plan for now.",
    payment_past_due:
        "Your last payment didn't go through. Update your card in Manage billing first, then change plans.",
    plans_disabled: "Plans are managed by your administrator.",
    cancel_paid_first: "Cancel your paid subscription first; you can switch to a free plan when it ends.",
    no_active_subscription: "There's no active subscription to cancel.",
    portal_unavailable: "The billing portal opens after your first card payment.",
    subscription_required: "An active plan is required to connect the extension. Choose one below.",
    no_active_plan: "Your account has no active plan. Contact an administrator.",
    checkout_expired: "That checkout session expired. Choose your plan again.",
    missing_session_id: "The checkout didn't return a session. Choose your plan again.",
    dev_checkout_disabled: "Test checkout is turned off in this environment.",
    self_suspend: "You can't suspend your own account.",
    self_role_change: "You can't change your own role.",
    super_admin_required: "Only a super administrator can grant or remove administrator roles.",
    last_super_admin: "At least one active super administrator must remain.",
    invalid_role: "Choose a valid role.",
    invalid_tool: "That plan or feature no longer exists. Reload the page.",
    user_not_found: "That user no longer exists.",
    validation: "Some fields are invalid. Check them and try again.",
    dev_auth_disabled: "The development sign-in simulator is turned off.",
    photo_too_large: "That photo is over 1 MB. Pick a smaller image.",
    photo_type: "Use a PNG, JPEG, WebP or GIF image.",
    photo_missing: "Choose an image to upload first.",
};

const OK_MESSAGES: Record<string, string> = {
    welcome: "You're all set. Install the QuickDB extension and sign in to start.",
    saved: "Changes saved.",
    photo_saved: "Profile photo updated.",
    photo_removed: "Profile photo removed.",
    policy_saved: "Access settings saved. They apply to the next sign-in.",
    plan_created: "Plan created.",
    plan_saved: "Plan saved. Current subscribers picked up the new limits.",
    plan_archived: "Plan archived. Existing subscribers keep it; nobody new can choose it.",
    plan_restored: "Plan restored.",
    plan_deleted: "Plan deleted.",
    default_plan_set: "Default plan updated.",
    plan_changed: "Plan updated for this user.",
    plan_switched: "Plan switched.",
    role_assigned: "Role updated.",
    suspended: "User suspended and signed out everywhere.",
    activated: "User reactivated.",
    revoked_all: "All sessions and devices for this user were revoked.",
    device_revoked: "Device revoked.",
    session_revoked: "Session revoked.",
    feature_toggled: "Feature updated for the plan and its members.",
    custom_feature_created: "Feature added. It starts off on every plan: switch it on where it belongs.",
    custom_feature_saved: "Feature saved.",
    paddle_link_set: "Paddle's default payment link now opens QuickDB's checkout page.",
    paddle_webhook_created: "Paddle now sends payment notifications to QuickDB.",
    paddle_webhook_updated: "Paddle's notification destination is on and sends every event QuickDB needs.",
    paddle_price_created: "Created the plan's price in Paddle and linked it. The plan is on sale.",
    custom_feature_deleted: "Feature deleted and taken off every plan.",
    mfa_enabled: "Two-factor authentication is on.",
    mfa_verified: "Verified. Welcome back.",
    canceled_at_period_end: "Subscription will end at the close of the current billing period.",
    logged_out_all: "Every web and extension session was signed out.",
};

function resolve(code: string, dict: Record<string, string>): string {
    // Own keys only: `?error=constructor` must not pick up Object.prototype members.
    if (Object.hasOwn(dict, code)) return dict[code];
    // Longer free-text messages (validation errors) arrive already human-readable.
    return code.includes(" ") ? code : humanize(code);
}

export function Flash({ ok, error }: { ok?: string | null; error?: string | null }) {
    if (!ok && !error) return null;
    return (
        <div className="qdb-stack-alerts">
            {error && (
                <div className="qdb-alert qdb-alert-error" role="alert">
                    <Icon name="alert" />
                    <span>{resolve(error, ERROR_MESSAGES)}</span>
                </div>
            )}
            {ok && (
                <div className="qdb-alert qdb-alert-ok" role="status">
                    <Icon name="check" />
                    <span>{resolve(ok, OK_MESSAGES)}</span>
                </div>
            )}
        </div>
    );
}

export function firstParam(value: string | string[] | undefined): string | undefined {
    return Array.isArray(value) ? value[0] : value;
}
