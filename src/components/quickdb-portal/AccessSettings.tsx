import Link from "next/link";
import { ADMIN_PLANS } from "@src/lib/qdb/portalPaths";
import SubmitButton from "./client/SubmitButton";
import { formatDateTime, formatMoney } from "./format";
import { Icon } from "./icons";
import { CsrfInput, Field, Switch } from "./ui";
import type { PublishedVersions } from "@src/lib/qdb/services/extensionReleaseService";
import { USAGE_RETENTION_DAYS } from "@src/lib/qdb/usage";
import {
    isAdminMfaForcedByEnv,
    PLAN_MODE_META,
    PLAN_MODES,
    type PlatformPolicy,
} from "@src/lib/qdb/services/platformPolicyService";
import type { PlanWithFeatures } from "@src/lib/qdb/services/types";

function planOptionLabel(p: PlanWithFeatures): string {
    const price =
        p.priceCents === 0 ? "free" : `${formatMoney(p.priceCents, p.currency)}/${p.billingInterval === "year" ? "yr" : "mo"}`;
    return `${p.name} (${price})${p.isPublic ? "" : ", hidden"}`;
}

const ACCESS_OPEN = `${ADMIN_PLANS}?panel=access#access`;

/**
 * What the stores offer and what is required now. The stores are asked only
 * when the section is opened from its link, so otherwise this is that link.
 */
function ReleaseHint({ releases }: { releases: { published: PublishedVersions; required: string | null } | null }) {
    if (!releases) {
        return (
            <p className="qdb-hint">
                <Link href={ACCESS_OPEN} className="qdb-link" scroll={false}>
                    Check the store versions
                </Link>{" "}
                to see what the Marketplace and Open VSX offer and which version is required now.
            </p>
        );
    }
    const { published, required } = releases;
    return (
        <p className="qdb-hint">
            Marketplace {published.marketplace ?? "didn't answer"}, Open VSX {published.openVsx ?? "didn't answer"}.{" "}
            {required ? `Required now: ${required} or newer.` : "Any version works now."}
        </p>
    );
}

/** Who can sign in, what they do first, which plan they land on, and how locked actions look. */
export default function AccessSettings({
    csrfToken,
    policy,
    plans,
    releases,
    open,
}: {
    csrfToken: string;
    policy: PlatformPolicy;
    plans: PlanWithFeatures[];
    releases: { published: PublishedVersions; required: string | null } | null;
    open: boolean;
}) {
    const envForcesMfa = isAdminMfaForcedByEnv();
    return (
        <details className="qdb-acc" id="access" open={open}>
            <summary>
                <div className="qdb-acc-lead">
                    <span className="qdb-acc-icon">
                        <Icon name="gate" />
                    </span>
                    <span className="qdb-acc-text">
                        <span className="qdb-acc-title">
                            <span className="qdb-h3">Access & sign-in</span>
                            <span className="qdb-tag">{PLAN_MODE_META[policy.planMode].label}</span>
                        </span>
                        <span className="qdb-acc-desc">
                            Plan mode, default plan, sign-ups, sign-in methods, extension version, trial, 2FA and
                            maintenance.
                        </span>
                    </span>
                </div>
                <span className="qdb-acc-side">
                    <Icon name="chevron" className="qdb-acc-chevron" />
                </span>
            </summary>
            <form method="post" action="/api/quickdb/admin/access" className="qdb-acc-body qdb-acc-pad qdb-form">
                <CsrfInput token={csrfToken} />

                <fieldset className="qdb-fieldset">
                    <legend className="qdb-label">Plans and access</legend>
                    <div className="qdb-radio-cards">
                        {PLAN_MODES.map(mode => (
                            <label key={mode} className="qdb-radio-card">
                                <input type="radio" name="plan_mode" value={mode} defaultChecked={policy.planMode === mode} />
                                <span>
                                    <strong>{PLAN_MODE_META[mode].label}</strong>
                                    <span className="qdb-hint">{PLAN_MODE_META[mode].summary}</span>
                                </span>
                            </label>
                        ))}
                    </div>
                </fieldset>

                <div className="qdb-form-grid">
                    <Field
                        label="Default plan"
                        htmlFor="default_plan_code"
                        hint="New members get it in the first two modes, and it's the fallback when a paid plan ends."
                    >
                        <select
                            id="default_plan_code"
                            name="default_plan_code"
                            defaultValue={policy.defaultPlanCode}
                            className="qdb-select"
                        >
                            {plans.map(p => (
                                <option key={p.code} value={p.code}>
                                    {planOptionLabel(p)}
                                </option>
                            ))}
                        </select>
                    </Field>
                    <Field
                        label="Tools and actions a plan doesn't include"
                        htmlFor="locked_actions"
                        hint="How the extension and desktop app show them. Either way the app refuses them."
                    >
                        <select id="locked_actions" name="locked_actions" defaultValue={policy.lockedActions} className="qdb-select">
                            <option value="lock">Show with a lock</option>
                            <option value="hide">Hide them</option>
                        </select>
                    </Field>
                </div>

                <div className="qdb-grid qdb-grid-2">
                    <div className="qdb-stack qdb-stack-sm">
                        <span className="qdb-label">Sign-ups</span>
                        <Switch
                            name="allow_signups"
                            title="Anyone can create an account"
                            description="When off, only existing accounts can sign in."
                            defaultChecked={policy.allowSignups}
                        />
                        <Field
                            label="Allowed email domains"
                            htmlFor="allowed_email_domains"
                            hint="New accounts only. One per line or comma-separated; empty allows any domain."
                        >
                            <textarea
                                id="allowed_email_domains"
                                name="allowed_email_domains"
                                rows={3}
                                defaultValue={policy.allowedEmailDomains.join("\n")}
                                placeholder={"company.com\npartner.org"}
                                className="qdb-textarea qdb-data"
                            />
                        </Field>
                    </div>
                    <div>
                        <span className="qdb-label">Sign-in methods</span>
                        <Switch name="login_email" title="Email link" defaultChecked={policy.loginMethods.email} />
                        <Switch name="login_google" title="Google" defaultChecked={policy.loginMethods.google} />
                        <Switch name="login_github" title="GitHub" defaultChecked={policy.loginMethods.github} />
                        <p className="qdb-hint">
                            Admins sign in on the same page with these methods, so keep on one your admin accounts use.
                        </p>
                    </div>
                </div>

                <div className="qdb-grid qdb-grid-2">
                    <div>
                        <span className="qdb-label">Onboarding and trial</span>
                        <Switch
                            name="require_profile_step"
                            title="Ask for designation and company"
                            description="An extra onboarding step after the terms."
                            defaultChecked={policy.requireProfileStep}
                        />
                        <Switch
                            name="trial_enabled"
                            title="Offer a free trial"
                            description="Members start it from the extension; one per account. Hidden in login-only mode."
                            defaultChecked={policy.trial.enabled}
                        />
                        <div className="qdb-form-grid">
                            <Field label="Trial plan" htmlFor="trial_plan_code">
                                <select
                                    id="trial_plan_code"
                                    name="trial_plan_code"
                                    defaultValue={policy.trial.planCode}
                                    className="qdb-select"
                                >
                                    {plans.map(p => (
                                        <option key={p.code} value={p.code}>
                                            {p.name}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                            <Field label="Length in days" htmlFor="trial_days">
                                <input
                                    id="trial_days"
                                    name="trial_days"
                                    type="number"
                                    min={1}
                                    max={365}
                                    defaultValue={policy.trial.days}
                                    className="qdb-input"
                                />
                            </Field>
                        </div>
                    </div>
                    <div>
                        <span className="qdb-label">Security and maintenance</span>
                        <Switch
                            name="require_admin_mfa"
                            title="Require two-factor for staff"
                            description={
                                envForcesMfa
                                    ? "Already enforced by QUICKDB_REQUIRE_ADMIN_MFA on the server."
                                    : "Staff without an authenticator set one up at their next sign-in."
                            }
                            defaultChecked={policy.requireAdminMfa || envForcesMfa}
                        />
                        <Switch
                            name="usage_tracking"
                            title="Collect feature usage"
                            description={`The extension and desktop app report which tools members open, for how long, and which actions they run: ids and times only, never queries, names or data. VS Code's telemetry setting still turns it off for a member. Kept ${USAGE_RETENTION_DAYS} days; shown under Feature usage.`}
                            defaultChecked={policy.usageTracking}
                        />
                        <Switch
                            name="maintenance_mode"
                            title="Maintenance mode"
                            description="Members see a maintenance page and the extension pauses. Staff keep access."
                            defaultChecked={policy.maintenanceMode}
                        />
                        <Field label="Maintenance message" htmlFor="maintenance_message" hint="Up to 500 characters.">
                            <textarea
                                id="maintenance_message"
                                name="maintenance_message"
                                rows={2}
                                maxLength={500}
                                defaultValue={policy.maintenanceMessage}
                                className="qdb-textarea"
                            />
                        </Field>
                    </div>
                </div>

                <div className="qdb-form-grid">
                    <Field
                        label="Required extension version"
                        htmlFor="min_ext_mode"
                        hint="Older versions lock every tool and ask the member to update. The desktop app isn't affected."
                    >
                        <select
                            id="min_ext_mode"
                            name="min_ext_mode"
                            defaultValue={policy.minExtension.mode}
                            className="qdb-select"
                        >
                            <option value="latest">Latest on the Marketplace and Open VSX</option>
                            <option value="version">This version or newer</option>
                            <option value="any">Any version</option>
                        </select>
                    </Field>
                    <Field
                        label="Version"
                        htmlFor="min_ext_version"
                        className="qdb-min-ext-version"
                        hint="Like 1.2.26. It must already be on both stores."
                    >
                        <input
                            id="min_ext_version"
                            name="min_ext_version"
                            inputMode="decimal"
                            maxLength={17}
                            placeholder="1.2.26"
                            defaultValue={policy.minExtension.version}
                            className="qdb-input"
                        />
                    </Field>
                </div>
                <ReleaseHint releases={releases} />

                <Field
                    label="Announcement banner"
                    htmlFor="announcement"
                    hint="Shown at the top of the portal and sign-in page. Empty hides it. Up to 300 characters."
                >
                    <input
                        id="announcement"
                        name="announcement"
                        maxLength={300}
                        defaultValue={policy.announcement}
                        className="qdb-input"
                    />
                </Field>

                <div className="qdb-card-row">
                    <span className="qdb-hint">
                        Applies from the next page load and sign-in.
                        {policy.updatedAt ? ` Last changed ${formatDateTime(policy.updatedAt)}.` : ""}
                    </span>
                    <SubmitButton pendingLabel="Saving">Save access settings</SubmitButton>
                </div>
            </form>
        </details>
    );
}
