import type { Metadata } from "next";
import CopyButton from "@src/components/quickdb-portal/client/CopyButton";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatRelative } from "@src/components/quickdb-portal/format";
import { Badge, CsrfInput, EmptyRow, Field, PageHeader, Panel } from "@src/components/quickdb-portal/ui";
import { buildOtpAuthUri } from "@src/lib/qdb/crypto";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import {
    getPendingMfaEnrollmentSecret,
    getSecuritySettingsSnapshot,
    takeRecoveryCodesForDisplay,
} from "@src/lib/qdb/services/settingsService";
import { toBool } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Security & devices" };

const ACTION = "/api/quickdb/admin/settings/security";

export default async function SettingsSecurityPage({ searchParams }: PageProps<"/quickdb/settings/security">) {
    const params = await searchParams;
    const session = await requireOnboardedPortalSession();
    const { user } = session;
    const [snapshot, pendingSecret, recoveryCodes] = await Promise.all([
        getSecuritySettingsSnapshot(user.id),
        firstParam(params.mfa_setup) === "1" ? getPendingMfaEnrollmentSecret(user.id) : Promise.resolve(null),
        firstParam(params.codes) === "1" ? takeRecoveryCodesForDisplay(user.id) : Promise.resolve(null),
    ]);
    const otpAuthUri = pendingSecret ? buildOtpAuthUri(user.email, pendingSecret, "QuickDB") : null;
    const activeDevices = snapshot.devices.filter(d => toBool(d.is_active));

    return (
        <>
            <PageHeader
                title="Security & devices"
                description="Two-factor authentication, linked sign-in providers, and everywhere you're signed in."
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            {recoveryCodes && recoveryCodes.length > 0 && (
                <Panel
                    title="Save your recovery codes"
                    description="Each code signs you in once if you lose your authenticator. They won't be shown again."
                    actions={<CopyButton text={recoveryCodes.join("\n")} label="Copy all" />}
                >
                    <ul className="qdb-codes" aria-label="Recovery codes">
                        {recoveryCodes.map(code => (
                            <li key={code}>{code}</li>
                        ))}
                    </ul>
                </Panel>
            )}

            <div className="qdb-cols">
                <Panel
                    title="Two-factor authentication"
                    description="Adds a 6-digit code from an authenticator app at sign-in. Required for administrators when the console enforces it."
                    actions={user.mfaEnabled ? <Badge tone="green">On</Badge> : <Badge tone="amber">Off</Badge>}
                >
                    {pendingSecret && otpAuthUri ? (
                        <form method="post" action={ACTION} className="qdb-form">
                            <CsrfInput token={session.csrfToken} />
                            <input type="hidden" name="action" value="mfa_enable" />
                            <div className="qdb-field">
                                <span className="qdb-label">Setup key</span>
                                <div className="qdb-code-block">{pendingSecret}</div>
                                <div className="qdb-btn-row">
                                    <CopyButton text={pendingSecret} label="Copy key" />
                                    <CopyButton text={otpAuthUri} label="Copy otpauth link" />
                                </div>
                            </div>
                            <Field label="Code from your app" htmlFor="totp_code">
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
                            <SubmitButton pendingLabel="Verifying">Turn on two-factor</SubmitButton>
                        </form>
                    ) : (
                        <form method="post" action={ACTION}>
                            <CsrfInput token={session.csrfToken} />
                            <input type="hidden" name="action" value="mfa_start" />
                            <SubmitButton variant={user.mfaEnabled ? "secondary" : "primary"} pendingLabel="Generating key">
                                {user.mfaEnabled ? "Replace authenticator" : "Set up two-factor"}
                            </SubmitButton>
                        </form>
                    )}
                </Panel>

                <Panel
                    title="Sign-in methods"
                    description="Email links always work. Google and GitHub link automatically when their verified email matches."
                >
                    <dl className="qdb-spec">
                        <dt>Email link</dt>
                        <dd>{user.email}</dd>
                        {snapshot.oauthLinks.map(link => (
                            <FragmentRow key={link.provider} label={link.provider} value={link.provider_email || "Linked"} />
                        ))}
                    </dl>
                </Panel>
            </div>

            <Panel
                title={`Web sessions (${snapshot.webSessions.length})`}
                flush
                actions={
                    <form method="post" action={ACTION} className="qdb-inline-form">
                        <CsrfInput token={session.csrfToken} />
                        <input type="hidden" name="action" value="logout_all" />
                        <SubmitButton
                            variant="danger"
                            size="sm"
                            confirmLabel="Click again to sign out everywhere"
                            pendingLabel="Signing out"
                        >
                            Sign out everywhere
                        </SubmitButton>
                    </form>
                }
            >
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>Session</th>
                                <th>IP address</th>
                                <th>Two-factor</th>
                                <th />
                            </tr>
                        </thead>
                        <tbody>
                            {snapshot.webSessions.map(ws => (
                                <tr key={ws.id}>
                                    <td>
                                        <span className="qdb-data">{ws.id.slice(0, 8)}</span>{" "}
                                        {ws.id === session.sessionId && <Badge tone="green">This browser</Badge>}
                                    </td>
                                    <td className="qdb-data">{ws.ip_address || "—"}</td>
                                    <td>{ws.mfa_verified_at ? "Verified" : "—"}</td>
                                    <td className="qdb-actions">
                                        {ws.id !== session.sessionId && (
                                            <form method="post" action={ACTION} className="qdb-inline-form">
                                                <CsrfInput token={session.csrfToken} />
                                                <input type="hidden" name="action" value="revoke_web_session" />
                                                <input type="hidden" name="target_id" value={ws.id} />
                                                <SubmitButton variant="ghost" size="sm" pendingLabel="Revoking">
                                                    Sign out
                                                </SubmitButton>
                                            </form>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Panel>

            <Panel title={`VS Code devices (${activeDevices.length} active)`} flush>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>Device</th>
                                <th>Last seen</th>
                                <th>Status</th>
                                <th />
                            </tr>
                        </thead>
                        <tbody>
                            {snapshot.devices.map(dev => (
                                <tr key={dev.id}>
                                    <td>
                                        <div className="qdb-cell-main">{dev.device_name}</div>
                                        <div className="qdb-cell-sub">
                                            {dev.platform}, extension {dev.extension_version}
                                        </div>
                                    </td>
                                    <td>{formatRelative(dev.last_seen_at)}</td>
                                    <td>
                                        {toBool(dev.is_active) ? <Badge tone="green">Active</Badge> : <Badge tone="red">Revoked</Badge>}
                                    </td>
                                    <td className="qdb-actions">
                                        {toBool(dev.is_active) && (
                                            <form method="post" action={ACTION} className="qdb-inline-form">
                                                <CsrfInput token={session.csrfToken} />
                                                <input type="hidden" name="action" value="revoke_device" />
                                                <input type="hidden" name="target_id" value={dev.id} />
                                                <SubmitButton
                                                    variant="danger"
                                                    size="sm"
                                                    confirmLabel="Confirm revoke"
                                                    pendingLabel="Revoking"
                                                >
                                                    Revoke
                                                </SubmitButton>
                                            </form>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {snapshot.devices.length === 0 && (
                                <EmptyRow colSpan={4} title="No devices yet">
                                    Sign in from the QuickDB extension and the device appears here.
                                </EmptyRow>
                            )}
                        </tbody>
                    </table>
                </div>
            </Panel>
        </>
    );
}

function FragmentRow({ label, value }: { label: string; value: string }) {
    return (
        <>
            <dt>{label === "github" ? "GitHub" : label === "google" ? "Google" : label}</dt>
            <dd>{value}</dd>
        </>
    );
}
