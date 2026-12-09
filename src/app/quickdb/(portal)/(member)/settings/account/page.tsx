import type { Metadata } from "next";
import CopyButton from "@src/components/quickdb-portal/client/CopyButton";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatDate } from "@src/components/quickdb-portal/format";
import ProfileAvatar from "@src/components/quickdb-portal/ProfileAvatar";
import { CsrfInput, Field, PageHeader, Panel } from "@src/components/quickdb-portal/ui";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Profile" };

const ACTION = "/api/quickdb/admin/settings/account";

export default async function SettingsAccountPage({ searchParams }: PageProps<"/quickdb/settings/account">) {
    const params = await searchParams;
    const session = await requireOnboardedPortalSession();
    const { user } = session;

    return (
        <>
            <PageHeader title="Profile" description="How you appear across QuickDB and to your administrators." />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            <div className="qdb-cols-side">
                <form method="post" action={ACTION}>
                    <CsrfInput token={session.csrfToken} />
                    <Panel
                        title="Details"
                        footer={
                            <>
                                <span className="qdb-hint">Your email comes from your sign-in and can&apos;t be changed here.</span>
                                <SubmitButton pendingLabel="Saving">Save profile</SubmitButton>
                            </>
                        }
                    >
                        <div className="qdb-form">
                            <div className="qdb-profile-photo">
                                <ProfileAvatar name={user.name || user.email} avatarUrl={user.avatarUrl} size="large" />
                                <div>
                                    <strong>{user.name || "Your profile"}</strong>
                                    <span className="qdb-hint">Synced from your Google or GitHub sign-in.</span>
                                </div>
                            </div>
                            <Field label="Email" htmlFor="email_ro">
                                <input id="email_ro" type="email" disabled value={user.email} className="qdb-input" />
                            </Field>
                            <div className="qdb-form-grid">
                                <Field label="Full name" htmlFor="name">
                                    <input
                                        id="name"
                                        name="name"
                                        required
                                        autoComplete="name"
                                        defaultValue={user.name || ""}
                                        className="qdb-input"
                                    />
                                </Field>
                                <Field label="Designation" htmlFor="designation" hint="Optional">
                                    <input
                                        id="designation"
                                        name="designation"
                                        defaultValue={user.designation || ""}
                                        className="qdb-input"
                                    />
                                </Field>
                            </div>
                            <Field label="Company name" htmlFor="organization" hint="Optional">
                                <input
                                    id="organization"
                                    name="organization"
                                    autoComplete="organization"
                                    defaultValue={user.onboardingMeta.organization || ""}
                                    className="qdb-input"
                                />
                            </Field>
                        </div>
                    </Panel>
                </form>

                <div className="qdb-stack">
                    <Panel title="Account record">
                        <dl className="qdb-spec">
                            <dt>Roles</dt>
                            <dd>{user.roles.join(", ") || "user"}</dd>
                            <dt>Member since</dt>
                            <dd>{formatDate(user.createdAt)}</dd>
                            <dt>Terms accepted</dt>
                            <dd>
                                {user.termsAcceptedAt
                                    ? `${user.termsVersion || "v1.0"}, ${formatDate(user.termsAcceptedAt)}`
                                    : "Not yet"}
                            </dd>
                        </dl>
                        <div className="qdb-btn-row">
                            <CopyButton text={user.id} label="Copy user ID" />
                        </div>
                    </Panel>

                    <Panel
                        title="Deactivate account"
                        description="Signs you out of the web portal and every VS Code device immediately. An administrator can reactivate it."
                        tone="danger"
                    >
                        <form method="post" action={ACTION}>
                            <CsrfInput token={session.csrfToken} />
                            <input type="hidden" name="action" value="deactivate" />
                            <SubmitButton
                                variant="danger"
                                confirmLabel="Click again to deactivate"
                                pendingLabel="Deactivating"
                            >
                                Deactivate my account
                            </SubmitButton>
                        </form>
                    </Panel>
                </div>
            </div>
        </>
    );
}
