import type { Metadata } from "next";
import CopyButton from "@src/components/quickdb-portal/client/CopyButton";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatDate, formatRelative } from "@src/components/quickdb-portal/format";
import { Icon } from "@src/components/quickdb-portal/icons";
import ProfileAvatar from "@src/components/quickdb-portal/ProfileAvatar";
import { Badge, Card, CsrfInput, Field, PageHeader } from "@src/components/quickdb-portal/ui";
import { buildOtpAuthUri } from "@src/lib/qdb/crypto";
import { getPortalPolicy, requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import { getUserEffectivePlanLimits } from "@src/lib/qdb/services/entitlementService";
import { plansVisibleToMembers } from "@src/lib/qdb/services/platformPolicyService";
import {
    getPendingMfaEnrollmentSecret,
    getSecuritySettingsSnapshot,
    MAX_PHOTO_BYTES,
    takeRecoveryCodesForDisplay,
} from "@src/lib/qdb/services/settingsService";
import { toBool } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Profile" };

const ACCOUNT = "/api/quickdb/admin/settings/account";
const SECURITY = "/api/quickdb/admin/settings/security";
const PROFILE_FORM = "profile-form";

const PROVIDERS = [
    { id: "google", label: "Google" },
    { id: "github", label: "GitHub" },
] as const;

function browserName(userAgent: string | null): string {
    if (!userAgent) return "Browser";
    const browser = /Edg\//.test(userAgent)
        ? "Edge"
        : /Firefox\//.test(userAgent)
          ? "Firefox"
          : /Chrome\//.test(userAgent)
            ? "Chrome"
            : /Safari\//.test(userAgent)
              ? "Safari"
              : "Browser";
    const os = /Windows/.test(userAgent)
        ? "Windows"
        : /Android/.test(userAgent)
          ? "Android"
          : /iPhone|iPad/.test(userAgent)
            ? "iOS"
            : /Mac OS X/.test(userAgent)
              ? "macOS"
              : /Linux/.test(userAgent)
                ? "Linux"
                : null;
    return os ? `${browser} on ${os}` : browser;
}

export default async function SettingsAccountPage({ searchParams }: PageProps<"/quickdb/settings/account">) {
    const params = await searchParams;
    const [session, policy] = await Promise.all([requireOnboardedPortalSession(), getPortalPolicy()]);
    const { user } = session;

    const [snapshot, plan, pendingSecret, recoveryCodes] = await Promise.all([
        getSecuritySettingsSnapshot(user.id),
        getUserEffectivePlanLimits(user.id),
        firstParam(params.mfa_setup) === "1" ? getPendingMfaEnrollmentSecret(user.id) : Promise.resolve(null),
        firstParam(params.codes) === "1" ? takeRecoveryCodesForDisplay(user.id) : Promise.resolve(null),
    ]);
    const otpAuthUri = pendingSecret ? buildOtpAuthUri(user.email, pendingSecret, "QuickDB") : null;
    const devices = snapshot.devices.filter(d => toBool(d.is_active));
    const showPlan = plansVisibleToMembers(policy) && plan.status !== "none";
    const displayName = user.name || user.email.split("@")[0];
    const organization = user.onboardingMeta.organization || "";

    return (
        <>
            <PageHeader
                title="Profile"
                badges={showPlan && <Badge tone="green">{plan.planName}</Badge>}
                description="Your account details and photo, the devices signed in to QuickDB, and how you sign in."
                actions={
                    <SubmitButton form={PROFILE_FORM} pendingLabel="Saving">
                        Save profile
                    </SubmitButton>
                }
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            {recoveryCodes && recoveryCodes.length > 0 && (
                <Card
                    title="Save your recovery codes"
                    description="Each code signs you in once if you lose your authenticator. They won't be shown again."
                    actions={<CopyButton text={recoveryCodes.join("\n")} label="Copy all" />}
                >
                    <ul className="qdb-codes" aria-label="Recovery codes">
                        {recoveryCodes.map(code => (
                            <li key={code}>{code}</li>
                        ))}
                    </ul>
                </Card>
            )}

            <div className="qdb-grid qdb-grid-profile">
                <section className="qdb-card qdb-stack" aria-label="Your identity">
                    <div className="qdb-identity">
                        <ProfileAvatar name={displayName} avatarUrl={user.avatarUrl} size="xl" />
                        <div>
                            <h2 className="qdb-h2">{displayName}</h2>
                            <span className="qdb-mono qdb-small qdb-muted qdb-break">{user.email}</span>
                        </div>
                    </div>
                    <hr className="qdb-card-divider" />
                    <dl className="qdb-dl">
                        <div>
                            <dt>Workspace</dt>
                            <dd>{organization || "—"}</dd>
                        </div>
                        <div>
                            <dt>Member since</dt>
                            <dd className="qdb-mono">{formatDate(user.createdAt)}</dd>
                        </div>
                        <div>
                            <dt>Two-factor</dt>
                            <dd>
                                {user.mfaEnabled ? (
                                    <span className="qdb-status">Verified</span>
                                ) : (
                                    <span className="qdb-status qdb-status-off">Off</span>
                                )}
                            </dd>
                        </div>
                    </dl>
                    <form method="post" action={ACCOUNT} encType="multipart/form-data" className="qdb-photo-form">
                        <CsrfInput token={session.csrfToken} />
                        <input type="hidden" name="action" value="photo" />
                        <label className="qdb-label" htmlFor="photo">
                            {user.hasUploadedPhoto ? "Change photo" : "Upload a photo"}
                        </label>
                        <input
                            id="photo"
                            name="photo"
                            type="file"
                            required
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            className="qdb-file"
                            aria-describedby="photo-hint"
                        />
                        <span className="qdb-hint" id="photo-hint">
                            PNG, JPEG, WebP or GIF, up to {Math.round(MAX_PHOTO_BYTES / 1024 / 1024)} MB.
                            {!user.hasUploadedPhoto && " Until then we show your Google or GitHub picture."}
                        </span>
                        <SubmitButton variant="secondary" block pendingLabel="Uploading">
                            <Icon name="camera" />
                            Save photo
                        </SubmitButton>
                    </form>
                    {user.hasUploadedPhoto && (
                        <form method="post" action={ACCOUNT}>
                            <CsrfInput token={session.csrfToken} />
                            <input type="hidden" name="action" value="photo_remove" />
                            <SubmitButton variant="ghost" size="sm" block pendingLabel="Removing">
                                Remove photo
                            </SubmitButton>
                        </form>
                    )}
                </section>

                <Card title="Account details" description="Shown to your administrators and on your receipts.">
                    <form id={PROFILE_FORM} method="post" action={ACCOUNT} className="qdb-form">
                        <CsrfInput token={session.csrfToken} />
                        <div className="qdb-form-grid">
                            <Field label="Full name" htmlFor="name">
                                <input
                                    id="name"
                                    name="name"
                                    required
                                    maxLength={100}
                                    autoComplete="name"
                                    defaultValue={user.name || ""}
                                    className="qdb-input"
                                />
                            </Field>
                            <Field label="Email address" htmlFor="email_ro" hint="Comes from how you sign in.">
                                <input id="email_ro" type="email" readOnly value={user.email} className="qdb-input" />
                            </Field>
                            <Field label="Workspace / organization" htmlFor="organization" hint="Optional.">
                                <input
                                    id="organization"
                                    name="organization"
                                    maxLength={120}
                                    autoComplete="organization"
                                    defaultValue={organization}
                                    className="qdb-input"
                                />
                            </Field>
                            <Field label="Job title" htmlFor="designation" hint="Optional.">
                                <input
                                    id="designation"
                                    name="designation"
                                    maxLength={100}
                                    autoComplete="organization-title"
                                    defaultValue={user.designation || ""}
                                    className="qdb-input"
                                />
                            </Field>
                        </div>
                        <div className="qdb-btn-row qdb-form-end">
                            <SubmitButton pendingLabel="Saving">Save profile</SubmitButton>
                        </div>
                    </form>
                </Card>
            </div>

            <div className="qdb-grid qdb-grid-side">
                <Card title="Sign-in methods" icon="key">
                    <ul className="qdb-list">
                        <li>
                            <Icon name="mail" className="qdb-list-icon" />
                            <span className="qdb-list-main">
                                <span className="qdb-list-title">Email link</span>
                                <span className="qdb-list-sub">{user.email}</span>
                            </span>
                            {policy.loginMethods.email ? <Badge tone="green">On</Badge> : <Badge tone="slate">Off</Badge>}
                        </li>
                        {PROVIDERS.map(p => {
                            const link = snapshot.oauthLinks.find(l => l.provider === p.id);
                            return (
                                <li key={p.id}>
                                    <Icon name="globe" className="qdb-list-icon" />
                                    <span className="qdb-list-main">
                                        <span className="qdb-list-title">{p.label}</span>
                                        <span className="qdb-list-sub">
                                            {link
                                                ? link.provider_email || "Linked"
                                                : "Links itself the first time you sign in with it"}
                                        </span>
                                    </span>
                                    {link ? <Badge tone="green">Linked</Badge> : <Badge tone="slate">Not linked</Badge>}
                                </li>
                            );
                        })}
                    </ul>
                </Card>

                <Card
                    title="Linked devices"
                    description={`${devices.length} of ${plan.deviceLimit} allowed device${plan.deviceLimit === 1 ? "" : "s"}${showPlan ? ` on ${plan.planName}` : ""}.`}
                    actions={
                        <span className="qdb-tag">
                            {devices.length} / {plan.deviceLimit}
                        </span>
                    }
                >
                    {devices.length === 0 ? (
                        <p className="qdb-hint">
                            Sign in from the QuickDB extension in VS Code or the desktop app and the device appears here.
                        </p>
                    ) : (
                        <ul className="qdb-list">
                            {devices.map((d, i) => (
                                <li key={d.id}>
                                    <Icon name={/darwin|mac/i.test(d.platform) ? "device" : "monitor"} className="qdb-list-icon" />
                                    <span className="qdb-list-main">
                                        <span className="qdb-list-title">
                                            {d.device_name} · v{d.extension_version}
                                        </span>
                                        <span className="qdb-list-sub">
                                            {d.platform} · last seen {formatRelative(d.last_seen_at)}
                                        </span>
                                    </span>
                                    {i === 0 && <Badge tone="green">Latest</Badge>}
                                    <form method="post" action={SECURITY} className="qdb-inline-form">
                                        <CsrfInput token={session.csrfToken} />
                                        <input type="hidden" name="action" value="revoke_device" />
                                        <input type="hidden" name="target_id" value={d.id} />
                                        <SubmitButton variant="ghost" size="sm" confirmLabel="Revoke?" pendingLabel="Revoking">
                                            Revoke
                                        </SubmitButton>
                                    </form>
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>
            </div>

            <Card title="Security" id="security">
                <div className="qdb-setting">
                    <div className="qdb-switch-text">
                        <span className="qdb-switch-title">Two-factor authentication</span>
                        <span className="qdb-hint">
                            Asks for a 6-digit code from an authenticator app when you sign in.
                        </span>
                    </div>
                    <div className="qdb-btn-row">
                        {user.mfaEnabled ? <Badge tone="green">On</Badge> : <Badge tone="amber">Off</Badge>}
                        {!pendingSecret && (
                            <form method="post" action={SECURITY} className="qdb-inline-form">
                                <CsrfInput token={session.csrfToken} />
                                <input type="hidden" name="action" value="mfa_start" />
                                <SubmitButton
                                    variant={user.mfaEnabled ? "secondary" : "primary"}
                                    size="sm"
                                    pendingLabel="Generating key"
                                >
                                    {user.mfaEnabled ? "Replace authenticator" : "Set up"}
                                </SubmitButton>
                            </form>
                        )}
                    </div>
                </div>

                {pendingSecret && otpAuthUri && (
                    <form method="post" action={SECURITY} className="qdb-form qdb-mfa-form">
                        <CsrfInput token={session.csrfToken} />
                        <input type="hidden" name="action" value="mfa_enable" />
                        <div className="qdb-field">
                            <span className="qdb-label">1. Add this key to your authenticator app</span>
                            <code className="qdb-code-block">{pendingSecret}</code>
                            <div className="qdb-btn-row">
                                <CopyButton text={pendingSecret} label="Copy key" />
                                <CopyButton text={otpAuthUri} label="Copy otpauth link" />
                            </div>
                        </div>
                        <Field label="2. Enter the code it shows" htmlFor="totp_code">
                            <input
                                id="totp_code"
                                name="totp_code"
                                required
                                pattern="[0-9]{6}"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                placeholder="000000"
                                className="qdb-input qdb-data"
                            />
                        </Field>
                        <div>
                            <SubmitButton pendingLabel="Verifying">Turn on two-factor</SubmitButton>
                        </div>
                    </form>
                )}

                <div className="qdb-setting">
                    <div className="qdb-switch-text">
                        <span className="qdb-switch-title">Web sessions</span>
                        <span className="qdb-hint">Browsers signed in to this portal.</span>
                    </div>
                </div>
                <ul className="qdb-list">
                    {snapshot.webSessions.map(ws => {
                        const here = ws.id === session.sessionId;
                        return (
                            <li key={ws.id}>
                                <Icon name="monitor" className="qdb-list-icon" />
                                <span className="qdb-list-main">
                                    <span className="qdb-list-title">{browserName(ws.user_agent)}</span>
                                    <span className="qdb-list-sub">
                                        {ws.ip_address || "Unknown address"} · {here ? "active now" : `last seen ${formatRelative(ws.last_seen_at)}`}
                                        {ws.mfa_verified_at ? " · verified" : ""}
                                    </span>
                                </span>
                                {here ? (
                                    <Badge tone="green">This browser</Badge>
                                ) : (
                                    <form method="post" action={SECURITY} className="qdb-inline-form">
                                        <CsrfInput token={session.csrfToken} />
                                        <input type="hidden" name="action" value="revoke_web_session" />
                                        <input type="hidden" name="target_id" value={ws.id} />
                                        <SubmitButton variant="ghost" size="sm" pendingLabel="Signing out">
                                            Sign out
                                        </SubmitButton>
                                    </form>
                                )}
                            </li>
                        );
                    })}
                </ul>

                <div className="qdb-setting">
                    <div className="qdb-switch-text">
                        <span className="qdb-switch-title">Sign out everywhere</span>
                        <span className="qdb-hint">Ends every web session and signs out every VS Code and desktop install.</span>
                    </div>
                    <form method="post" action={SECURITY} className="qdb-inline-form">
                        <CsrfInput token={session.csrfToken} />
                        <input type="hidden" name="action" value="logout_all" />
                        <SubmitButton variant="secondary" size="sm" confirmLabel="Click again to confirm" pendingLabel="Signing out">
                            Sign out everywhere
                        </SubmitButton>
                    </form>
                </div>
            </Card>

            <section className="qdb-card qdb-card-danger" aria-labelledby="deactivate">
                <div className="qdb-card-row">
                    <div className="qdb-grow">
                        <h2 className="qdb-h2" id="deactivate">
                            Deactivate QuickDB account
                        </h2>
                        <p className="qdb-lede qdb-small">
                            Signs you out everywhere and turns the account off. Your local connections and query history
                            stay on your machine. An administrator can reactivate it.
                        </p>
                    </div>
                    <form method="post" action={ACCOUNT} className="qdb-inline-form">
                        <CsrfInput token={session.csrfToken} />
                        <input type="hidden" name="action" value="deactivate" />
                        <SubmitButton variant="danger" confirmLabel="Click again to deactivate" pendingLabel="Deactivating">
                            Deactivate account
                        </SubmitButton>
                    </form>
                </div>
            </section>
        </>
    );
}
