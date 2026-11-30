import type { Metadata } from "next";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { CsrfInput, EmptyRow, Field, PageHeader, Panel, StatusBadge } from "@src/components/quickdb-portal/ui";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import { listTrustedContacts } from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Trusted contacts" };

const ACTION = "/api/quickdb/admin/settings/trusted-contact";

export default async function SettingsTrustedContactPage({ searchParams }: PageProps<"/quickdb/settings/trusted-contact">) {
    const params = await searchParams;
    const session = await requireOnboardedPortalSession();
    const contacts = await listTrustedContacts(session.user.id);

    return (
        <>
            <PageHeader
                title="Trusted contacts"
                description="People your administrators can reach to help recover or verify this account."
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            <div className="qdb-cols-side">
                <Panel title={`Contacts (${contacts.length})`} flush>
                    <div className="qdb-table-wrap">
                        <table className="qdb-table">
                            <thead>
                                <tr>
                                    <th>Contact</th>
                                    <th>Status</th>
                                    <th />
                                </tr>
                            </thead>
                            <tbody>
                                {contacts.map(c => (
                                    <tr key={c.id}>
                                        <td>
                                            <div className="qdb-cell-main">{c.contact_name}</div>
                                            <div className="qdb-cell-sub">
                                                {c.contact_email}, {c.relationship}
                                            </div>
                                        </td>
                                        <td>
                                            <StatusBadge status={c.status} />
                                        </td>
                                        <td className="qdb-actions">
                                            <div className="qdb-btn-row">
                                                {c.status === "pending" && (
                                                    <form method="post" action={ACTION} className="qdb-inline-form">
                                                        <CsrfInput token={session.csrfToken} />
                                                        <input type="hidden" name="action" value="verify" />
                                                        <input type="hidden" name="contact_id" value={c.id} />
                                                        <SubmitButton variant="secondary" size="sm" pendingLabel="Verifying">
                                                            Mark verified
                                                        </SubmitButton>
                                                    </form>
                                                )}
                                                {c.status !== "revoked" && (
                                                    <form method="post" action={ACTION} className="qdb-inline-form">
                                                        <CsrfInput token={session.csrfToken} />
                                                        <input type="hidden" name="action" value="revoke" />
                                                        <input type="hidden" name="contact_id" value={c.id} />
                                                        <SubmitButton
                                                            variant="danger"
                                                            size="sm"
                                                            confirmLabel="Confirm remove"
                                                            pendingLabel="Removing"
                                                        >
                                                            Remove
                                                        </SubmitButton>
                                                    </form>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {contacts.length === 0 && (
                                    <EmptyRow colSpan={3} title="No trusted contacts">
                                        Add someone you trust, such as a team lead or security officer.
                                    </EmptyRow>
                                )}
                            </tbody>
                        </table>
                    </div>
                </Panel>

                <form method="post" action={ACTION}>
                    <CsrfInput token={session.csrfToken} />
                    <Panel title="Add a contact" footer={<SubmitButton pendingLabel="Adding">Add contact</SubmitButton>}>
                        <div className="qdb-form">
                            <Field label="Full name" htmlFor="contact_name">
                                <input id="contact_name" name="contact_name" required className="qdb-input" />
                            </Field>
                            <Field label="Email" htmlFor="contact_email">
                                <input id="contact_email" name="contact_email" type="email" required className="qdb-input" />
                            </Field>
                            <Field label="Relationship" htmlFor="relationship">
                                <input
                                    id="relationship"
                                    name="relationship"
                                    required
                                    placeholder="Team lead, security officer, guardian"
                                    className="qdb-input"
                                />
                            </Field>
                        </div>
                    </Panel>
                </form>
            </div>
        </>
    );
}
