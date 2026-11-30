import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";

export const dynamic = "force-dynamic";

export default async function SettingsAccountPage({
    searchParams,
}: {
    searchParams: Promise<{ ok?: string; error?: string }>;
}) {
    const params = await searchParams;
    const session = await requireOnboardedPortalSession();

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/settings/account"
            pageTitle="Account Profile"
            pageSubtitle="Update your display name, Role / Designation, organization, and account status."
            okMessage={params.ok === "saved" ? "Account profile saved." : null}
            errorMessage={params.error || null}
        >
            <div className="qdb-grid-2">
                <form
                    method="post"
                    action="/api/quickdb/admin/settings/account"
                    className="qdb-card qdb-form-stack"
                >
                    <input type="hidden" name="csrf_token" value={session.csrfToken} />
                    <h2 className="qdb-h2">Profile Details</h2>

                    <div>
                        <label htmlFor="email_ro" className="qdb-label">
                            Email (Verified)
                        </label>
                        <input
                            id="email_ro"
                            type="email"
                            disabled
                            value={session.user.email}
                            className="qdb-input opacity-70"
                        />
                    </div>

                    <div>
                        <label htmlFor="name" className="qdb-label">
                            Full Name
                        </label>
                        <input
                            id="name"
                            name="name"
                            required
                            defaultValue={session.user.name || ""}
                            className="qdb-input"
                        />
                    </div>

                    <div>
                        <label htmlFor="designation" className="qdb-label">
                            Role / Designation
                        </label>
                        <input
                            id="designation"
                            name="designation"
                            required
                            defaultValue={session.user.designation || ""}
                            className="qdb-input"
                        />
                    </div>

                    <div>
                        <label htmlFor="organization" className="qdb-label">
                            Organization
                        </label>
                        <input
                            id="organization"
                            name="organization"
                            defaultValue={session.user.onboardingMeta.organization || ""}
                            className="qdb-input"
                        />
                    </div>

                    <button type="submit" className="qdb-btn qdb-btn-primary">
                        Save Profile
                    </button>
                </form>

                <div className="qdb-card qdb-form-stack">
                    <h2 className="qdb-h2">Identity &amp; Compliance</h2>
                    <div className="text-sm space-y-2 text-slate-300">
                        <div>
                            User ID: <span className="qdb-mono">{session.user.id}</span>
                        </div>
                        <div>
                            RBAC Roles:{" "}
                            <span className="qdb-badge qdb-badge-slate">
                                {session.user.roles.join(", ") || "user"}
                            </span>
                        </div>
                        <div>
                            Terms Accepted:{" "}
                            {session.user.termsAcceptedAt
                                ? `${session.user.termsVersion || "v1.0"} on ${new Date(
                                      session.user.termsAcceptedAt,
                                  ).toLocaleDateString()}`
                                : "Pending"}
                        </div>
                    </div>

                    <div className="pt-4 border-t border-slate-800">
                        <h3 className="text-sm font-semibold text-red-300 mb-2">Danger Zone</h3>
                        <p className="qdb-muted mb-3">
                            Deactivating your account immediately revokes all active web and VS Code sessions.
                        </p>
                        <form method="post" action="/api/quickdb/admin/settings/account">
                            <input type="hidden" name="csrf_token" value={session.csrfToken} />
                            <input type="hidden" name="action" value="deactivate" />
                            <button type="submit" className="qdb-btn qdb-btn-danger">
                                Deactivate Account
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </PortalShell>
    );
}
