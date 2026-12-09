import type { Metadata } from "next";
import Link from "next/link";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatDateTime, formatMoney } from "@src/components/quickdb-portal/format";
import { CsrfInput, Field, PageHeader, Panel, Switch } from "@src/components/quickdb-portal/ui";
import { getPortalPolicy, requireAdminPortalSession } from "@src/lib/qdb/portalAuth";
import { listActivePlans } from "@src/lib/qdb/services/entitlementService";
import {
    isAdminMfaForcedByEnv,
    PLAN_MODE_META,
    PLAN_MODES,
    type PlatformPolicy,
} from "@src/lib/qdb/services/platformPolicyService";
import type { PlanWithFeatures } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Access & sign-in" };

function memberFlow(policy: PlatformPolicy, defaultPlan?: PlanWithFeatures): string[] {
    const steps = ["Sign in", "Accept terms"];
    if (policy.requireProfileStep) steps.push("Designation & company");
    if (policy.planMode === "plan_required") steps.push("Choose a plan");
    else steps.push(`Placed on ${defaultPlan?.name ?? policy.defaultPlanCode}`);
    steps.push("Workspace");
    return steps;
}

function planOptionLabel(p: PlanWithFeatures): string {
    const price = p.priceCents === 0 ? "free" : `${formatMoney(p.priceCents, p.currency)}/${p.billingInterval === "year" ? "yr" : "mo"}`;
    return `${p.name} (${price})${p.isPublic ? "" : ", hidden"}`;
}

export default async function AdminAccessPage({ searchParams }: PageProps<"/quickdb/admin/access">) {
    const params = await searchParams;
    const session = await requireAdminPortalSession("admin.settings.manage");
    const [policy, plans] = await Promise.all([getPortalPolicy(), listActivePlans()]);
    const defaultPlan = plans.find(p => p.code === policy.defaultPlanCode);
    const envForcesMfa = isAdminMfaForcedByEnv();

    return (
        <>
            <PageHeader
                title="Access & sign-in"
                eyebrow="Admin console"
                description="Who can get in, what they must do first, and which plan they land on."
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            <Panel title="What a new member goes through right now">
                <ol className="qdb-flow" aria-label="Current member flow">
                    {memberFlow(policy, defaultPlan).map(step => (
                        <li key={step}>
                            <span>{step}</span>
                        </li>
                    ))}
                </ol>
                {policy.updatedAt && (
                    <p className="qdb-hint">Last changed {formatDateTime(policy.updatedAt)}.</p>
                )}
            </Panel>

            <form method="post" action="/api/quickdb/admin/access" className="qdb-stack qdb-admin-settings">
                <CsrfInput token={session.csrfToken} />

                <Panel
                    title="Plans and access"
                    description="Choose whether members ever see plans. Existing subscriptions are never changed by this setting."
                >
                    <div className="qdb-form">
                        <fieldset className="qdb-choices">
                            <legend className="qdb-sr-only">Access mode</legend>
                            {PLAN_MODES.map(mode => (
                                <label key={mode} className="qdb-choice">
                                    <input
                                        type="radio"
                                        name="plan_mode"
                                        value={mode}
                                        defaultChecked={policy.planMode === mode}
                                    />
                                    <span className="qdb-choice-body">
                                        <span className="qdb-choice-title">{PLAN_MODE_META[mode].label}</span>
                                        <span className="qdb-hint">{PLAN_MODE_META[mode].summary}</span>
                                    </span>
                                </label>
                            ))}
                        </fieldset>
                        <Field
                            label="Default plan"
                            htmlFor="default_plan_code"
                            hint="Given to every new member in the first two modes, and as a fallback when a paid plan ends. It can be a paid plan: members get it free."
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
                            hint="How the VS Code extension and the desktop app show them. Either way the app refuses the action itself; this only changes what members see."
                        >
                            <select
                                id="locked_actions"
                                name="locked_actions"
                                defaultValue={policy.lockedActions}
                                className="qdb-select"
                            >
                                <option value="lock">Show them with a lock, so members see what an upgrade adds</option>
                                <option value="hide">Hide them</option>
                            </select>
                        </Field>
                        <p className="qdb-hint">
                            Prices, limits and features are edited on the{" "}
                            <Link href="/quickdb/admin/plans" className="qdb-link">
                                Plans
                            </Link>{" "}
                            page.
                        </p>
                    </div>
                </Panel>

                <div className="qdb-cols">
                    <Panel title="Sign-ups">
                        <div className="qdb-form">
                            <Switch
                                name="allow_signups"
                                title="Anyone can create an account"
                                description="When off, only existing and invited accounts can sign in."
                                defaultChecked={policy.allowSignups}
                            />
                            <Field
                                label="Allowed email domains"
                                htmlFor="allowed_email_domains"
                                hint="New accounts only. One per line or comma-separated; subdomains are included. Leave empty to allow any domain."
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
                    </Panel>

                    <Panel
                        title="Member sign-in methods"
                        description="The admin sign-in page always offers every method, so you can't lock yourself out."
                    >
                        <Switch name="login_email" title="Email link" defaultChecked={policy.loginMethods.email} />
                        <Switch name="login_google" title="Google" defaultChecked={policy.loginMethods.google} />
                        <Switch name="login_github" title="GitHub" defaultChecked={policy.loginMethods.github} />
                    </Panel>
                </div>

                <div className="qdb-cols">
                    <Panel title="Onboarding">
                        <Switch
                            name="require_profile_step"
                            title="Ask for designation and company"
                            description="Asks new members for their designation and company name after the terms. Turn off for the shortest possible sign-up."
                            defaultChecked={policy.requireProfileStep}
                        />
                    </Panel>

                    <Panel title="Free trial" description="Members start trials from the extension; each account gets one.">
                        <div className="qdb-form">
                            <Switch
                                name="trial_enabled"
                                title="Offer a free trial"
                                description="Hidden automatically in login-only mode."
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
                    </Panel>
                </div>

                <div className="qdb-cols">
                    <Panel title="Console security">
                        <Switch
                            name="require_admin_mfa"
                            title="Require two-factor for administrators"
                            description={
                                envForcesMfa
                                    ? "Already enforced by QUICKDB_REQUIRE_ADMIN_MFA on the server, regardless of this switch."
                                    : "Admins without an authenticator are walked through setup at their next sign-in."
                            }
                            defaultChecked={policy.requireAdminMfa || envForcesMfa}
                        />
                    </Panel>

                    <Panel title="Maintenance and announcements">
                        <div className="qdb-form">
                            <Switch
                                name="maintenance_mode"
                                title="Maintenance mode"
                                description="Members see a maintenance page and the extension pauses. Admins keep full access."
                                defaultChecked={policy.maintenanceMode}
                            />
                            <Field label="Maintenance message" htmlFor="maintenance_message" hint="Up to 500 characters.">
                                <textarea
                                    id="maintenance_message"
                                    name="maintenance_message"
                                    rows={2}
                                    maxLength={500}
                                    defaultValue={policy.maintenanceMessage}
                                    placeholder="We're upgrading the database cluster and will be back by 14:00 UTC."
                                    className="qdb-textarea"
                                />
                            </Field>
                            <Field
                                label="Announcement banner"
                                htmlFor="announcement"
                                hint="Shown at the top of the portal and sign-in page. Leave empty to hide. Up to 300 characters."
                            >
                                <input
                                    id="announcement"
                                    name="announcement"
                                    maxLength={300}
                                    defaultValue={policy.announcement}
                                    className="qdb-input"
                                />
                            </Field>
                        </div>
                    </Panel>
                </div>

                <Panel
                    footer={
                        <>
                            <span className="qdb-hint">Changes apply to the next page load and sign-in.</span>
                            <SubmitButton pendingLabel="Saving">Save access settings</SubmitButton>
                        </>
                    }
                >
                    <p className="qdb-muted qdb-small">
                        Every save is recorded in the audit log with the settings that changed.
                    </p>
                </Panel>
            </form>
        </>
    );
}
