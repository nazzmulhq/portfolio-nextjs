import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { buildOtpAuthUri } from "@src/lib/qdb/crypto";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import {
    getPendingMfaEnrollmentSecret,
    getSecuritySettingsSnapshot,
} from "@src/lib/qdb/services/settingsService";
import { toBool } from "@src/lib/qdb/services/types";

export const dynamic = "force-dynamic";

export default async function SettingsSecurityPage({
    searchParams,
}: {
    searchParams: Promise<{
        mfa_setup?: string;
        mfa_challenge?: string;
        ok?: string;
        error?: string;
    }>;
}) {
    const params = await searchParams;
    const session = await requireOnboardedPortalSession();
    const [snapshot, pendingSecret] = await Promise.all([
        getSecuritySettingsSnapshot(session.user.id),
        params.mfa_setup === "1" ? getPendingMfaEnrollmentSecret(session.user.id) : Promise.resolve(null),
    ]);

    const otpAuthUri = pendingSecret
        ? buildOtpAuthUri(session.user.email, pendingSecret, "QuickDB")
        : null;

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/settings/security"
            pageTitle="Security and Login"
            pageSubtitle="Manage TOTP Multi-Factor Authentication, linked OAuth providers, and active web/extension sessions."
            okMessage={params.ok ? `Security setting updated (${params.ok}).` : null}
            errorMessage={params.error || null}
        >
            {params.mfa_challenge === "1" && (
                <div className="qdb-card">
                    <h2 className="qdb-h2">Admin MFA Verification Required</h2>
                    <p className="qdb-muted mb-4">
                        Enter the 6-digit code from your authenticator app or a recovery code to unlock administrative routes.
                    </p>
                    <form
                        method="post"
                        action="/api/quickdb/admin/settings/security"
                        className="flex flex-wrap gap-3 items-end"
                    >
                        <input type="hidden" name="csrf_token" value={session.csrfToken} />
                        <input type="hidden" name="action" value="mfa_verify" />
                        <div className="flex-1 min-w-52">
                            <label htmlFor="mfa-challenge-code" className="qdb-label">
                                6-Digit Code / Recovery Code
                            </label>
                            <input
                                id="mfa-challenge-code"
                                name="totp_code"
                                required
                                placeholder="123456"
                                className="qdb-input qdb-mono"
                            />
                        </div>
                        <button type="submit" className="qdb-btn qdb-btn-primary">
                            Verify MFA Session
                        </button>
                    </form>
                </div>
            )}

            <div className="qdb-grid-2">
                <div className="qdb-card qdb-form-stack">
                    <h2 className="qdb-h2">Two-Factor Authentication (TOTP MFA)</h2>
                    <p className="qdb-muted">
                        TOTP secrets are encrypted at rest with AES-256-GCM bound to your user ID.
                    </p>
                    <div>
                        Status:{" "}
                        <span
                            className={
                                session.user.mfaEnabled
                                    ? "qdb-badge qdb-badge-green"
                                    : "qdb-badge qdb-badge-amber"
                            }
                        >
                            {session.user.mfaEnabled ? "Enabled" : "Not Enabled"}
                        </span>
                    </div>

                    {pendingSecret && otpAuthUri ? (
                        <form
                            method="post"
                            action="/api/quickdb/admin/settings/security"
                            className="qdb-form-stack"
                        >
                            <input type="hidden" name="csrf_token" value={session.csrfToken} />
                            <input type="hidden" name="action" value="mfa_enable" />
                            <div className="qdb-alert qdb-alert-info">
                                <div className="font-semibold">Authenticator Secret (Base32)</div>
                                <div className="qdb-mono mt-1 break-all">{pendingSecret}</div>
                                <div className="text-xs mt-2 break-all text-slate-300">
                                    URI: {otpAuthUri}
                                </div>
                            </div>
                            <div>
                                <label htmlFor="totp_code" className="qdb-label">
                                    Enter 6-digit Verification Code
                                </label>
                                <input
                                    id="totp_code"
                                    name="totp_code"
                                    required
                                    pattern="[0-9]{6}"
                                    placeholder="000000"
                                    className="qdb-input qdb-mono"
                                />
                            </div>
                            <button type="submit" className="qdb-btn qdb-btn-primary">
                                Confirm &amp; Enable MFA
                            </button>
                        </form>
                    ) : (
                        <form method="post" action="/api/quickdb/admin/settings/security">
                            <input type="hidden" name="csrf_token" value={session.csrfToken} />
                            <input type="hidden" name="action" value="mfa_start" />
                            <button type="submit" className="qdb-btn qdb-btn-secondary">
                                {session.user.mfaEnabled ? "Rotate TOTP Secret" : "Set Up TOTP MFA"}
                            </button>
                        </form>
                    )}
                </div>

                <div className="qdb-card qdb-form-stack">
                    <h2 className="qdb-h2">Passwordless &amp; Linked Providers</h2>
                    <p className="qdb-muted">
                        Primary email sign-in uses single-use Magic Login URLs (no password stored).
                    </p>
                    <ul className="space-y-2 text-sm">
                        {snapshot.oauthLinks.map(link => (
                            <li key={link.provider} className="flex justify-between">
                                <span className="capitalize font-semibold">{link.provider}</span>
                                <span className="qdb-muted">{link.provider_email || "Linked"}</span>
                            </li>
                        ))}
                        {snapshot.oauthLinks.length === 0 && (
                            <li className="qdb-muted">No external OAuth providers linked yet.</li>
                        )}
                    </ul>
                    <form method="post" action="/api/quickdb/admin/settings/security">
                        <input type="hidden" name="csrf_token" value={session.csrfToken} />
                        <input type="hidden" name="action" value="logout_all" />
                        <button type="submit" className="qdb-btn qdb-btn-danger">
                            Sign Out All Web &amp; Extension Sessions
                        </button>
                    </form>
                </div>
            </div>

            <div className="qdb-card qdb-table-wrap">
                <h2 className="qdb-h2">Active Web Sessions ({snapshot.webSessions.length})</h2>
                <table className="qdb-table">
                    <thead>
                        <tr>
                            <th>Session ID</th>
                            <th>IP Address</th>
                            <th>MFA Verified</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {snapshot.webSessions.map(ws => (
                            <tr key={ws.id}>
                                <td className="qdb-mono">
                                    {ws.id.slice(0, 8)}...{" "}
                                    {ws.id === session.sessionId && (
                                        <span className="qdb-badge qdb-badge-green ml-1">Current</span>
                                    )}
                                </td>
                                <td className="qdb-mono">{ws.ip_address || "—"}</td>
                                <td>{ws.mfa_verified_at ? "Yes" : "No"}</td>
                                <td>
                                    <form method="post" action="/api/quickdb/admin/settings/security">
                                        <input
                                            type="hidden"
                                            name="csrf_token"
                                            value={session.csrfToken}
                                        />
                                        <input
                                            type="hidden"
                                            name="action"
                                            value="revoke_web_session"
                                        />
                                        <input type="hidden" name="target_id" value={ws.id} />
                                        <button type="submit" className="qdb-btn qdb-btn-danger">
                                            Revoke
                                        </button>
                                    </form>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="qdb-card qdb-table-wrap">
                <h2 className="qdb-h2">Connected VS Code Extension Devices</h2>
                <table className="qdb-table">
                    <thead>
                        <tr>
                            <th>Device</th>
                            <th>Platform</th>
                            <th>Status</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {snapshot.devices.map(dev => (
                            <tr key={dev.id}>
                                <td>{dev.device_name}</td>
                                <td className="qdb-mono">
                                    {dev.platform} · v{dev.extension_version}
                                </td>
                                <td>
                                    <span
                                        className={
                                            toBool(dev.is_active)
                                                ? "qdb-badge qdb-badge-green"
                                                : "qdb-badge qdb-badge-red"
                                        }
                                    >
                                        {toBool(dev.is_active) ? "Active" : "Revoked"}
                                    </span>
                                </td>
                                <td>
                                    {toBool(dev.is_active) && (
                                        <form
                                            method="post"
                                            action="/api/quickdb/admin/settings/security"
                                        >
                                            <input
                                                type="hidden"
                                                name="csrf_token"
                                                value={session.csrfToken}
                                            />
                                            <input
                                                type="hidden"
                                                name="action"
                                                value="revoke_device"
                                            />
                                            <input type="hidden" name="target_id" value={dev.id} />
                                            <button type="submit" className="qdb-btn qdb-btn-danger">
                                                Revoke
                                            </button>
                                        </form>
                                    )}
                                </td>
                            </tr>
                        ))}
                        {snapshot.devices.length === 0 && (
                            <tr>
                                <td colSpan={4} className="qdb-muted">
                                    No connected extension devices yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </PortalShell>
    );
}
