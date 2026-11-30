import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import { listTrustedContacts } from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export default async function SettingsTrustedContactPage({
    searchParams,
}: {
    searchParams: Promise<{ ok?: string; error?: string }>;
}) {
    const params = await searchParams;
    const session = await requireOnboardedPortalSession();
    const contacts = await listTrustedContacts(session.user.id);

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/settings/trusted-contact"
            pageTitle="Trusted Contacts"
            pageSubtitle="Designate verified emergency or recovery contacts for account governance workflows."
            okMessage={params.ok ? `Trusted contact updated (${params.ok}).` : null}
            errorMessage={params.error || null}
        >
            <div className="qdb-grid-2">
                <form
                    method="post"
                    action="/api/quickdb/admin/settings/trusted-contact"
                    className="qdb-card qdb-form-stack"
                >
                    <input type="hidden" name="csrf_token" value={session.csrfToken} />
                    <h2 className="qdb-h2">Add Trusted Contact</h2>

                    <div>
                        <label htmlFor="contact_name" className="qdb-label">
                            Full Name
                        </label>
                        <input
                            id="contact_name"
                            name="contact_name"
                            required
                            className="qdb-input"
                        />
                    </div>
                    <div>
                        <label htmlFor="contact_email" className="qdb-label">
                            Email Address
                        </label>
                        <input
                            id="contact_email"
                            name="contact_email"
                            type="email"
                            required
                            className="qdb-input"
                        />
                    </div>
                    <div>
                        <label htmlFor="relationship" className="qdb-label">
                            Relationship / Role
                        </label>
                        <input
                            id="relationship"
                            name="relationship"
                            required
                            placeholder="Team Lead, Security Officer, Guardian"
                            className="qdb-input"
                        />
                    </div>
                    <button type="submit" className="qdb-btn qdb-btn-primary">
                        Add Contact
                    </button>
                </form>

                <div className="qdb-card qdb-table-wrap">
                    <h2 className="qdb-h2">Configured Contacts</h2>
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>Contact</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {contacts.map(c => (
                                <tr key={c.id}>
                                    <td>
                                        <div className="font-semibold">{c.contact_name}</div>
                                        <div className="qdb-muted">
                                            {c.contact_email} · {c.relationship}
                                        </div>
                                    </td>
                                    <td>
                                        <span
                                            className={
                                                c.status === "verified"
                                                    ? "qdb-badge qdb-badge-green"
                                                    : c.status === "revoked"
                                                      ? "qdb-badge qdb-badge-red"
                                                      : "qdb-badge qdb-badge-amber"
                                            }
                                        >
                                            {c.status}
                                        </span>
                                    </td>
                                    <td className="flex gap-2">
                                        {c.status === "pending" && (
                                            <form
                                                method="post"
                                                action="/api/quickdb/admin/settings/trusted-contact"
                                            >
                                                <input
                                                    type="hidden"
                                                    name="csrf_token"
                                                    value={session.csrfToken}
                                                />
                                                <input type="hidden" name="action" value="verify" />
                                                <input type="hidden" name="contact_id" value={c.id} />
                                                <button
                                                    type="submit"
                                                    className="qdb-btn qdb-btn-secondary"
                                                >
                                                    Verify
                                                </button>
                                            </form>
                                        )}
                                        {c.status !== "revoked" && (
                                            <form
                                                method="post"
                                                action="/api/quickdb/admin/settings/trusted-contact"
                                            >
                                                <input
                                                    type="hidden"
                                                    name="csrf_token"
                                                    value={session.csrfToken}
                                                />
                                                <input type="hidden" name="action" value="revoke" />
                                                <input type="hidden" name="contact_id" value={c.id} />
                                                <button
                                                    type="submit"
                                                    className="qdb-btn qdb-btn-danger"
                                                >
                                                    Revoke
                                                </button>
                                            </form>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {contacts.length === 0 && (
                                <tr>
                                    <td colSpan={3} className="qdb-muted">
                                        No trusted contacts configured.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </PortalShell>
    );
}
