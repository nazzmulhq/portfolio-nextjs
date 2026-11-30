import type { Metadata } from "next";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatDateTime } from "@src/components/quickdb-portal/format";
import { CsrfInput, EmptyRow, Field, PageHeader, Panel, StatusBadge, Switch } from "@src/components/quickdb-portal/ui";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import { getDataPrivacyControls } from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Privacy & export" };

const ACTION = "/api/quickdb/admin/settings/data/controls";

export default async function SettingsDataControlsPage({ searchParams }: PageProps<"/quickdb/settings/data/controls">) {
    const params = await searchParams;
    const session = await requireOnboardedPortalSession();
    const privacy = await getDataPrivacyControls(session.user.id);

    return (
        <>
            <PageHeader
                title="Privacy & export"
                description="Decide what QuickDB keeps, download a copy of your data, or erase your history."
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            <div className="qdb-cols">
                <form method="post" action={ACTION}>
                    <CsrfInput token={session.csrfToken} />
                    <Panel title="Data use" footer={<SubmitButton pendingLabel="Saving">Save privacy settings</SubmitButton>}>
                        <div className="qdb-form">
                            <div>
                                <Switch
                                    name="allow_telemetry"
                                    title="Share diagnostics"
                                    description="Crash reports and performance data. Never includes query contents."
                                    defaultChecked={privacy.allowTelemetry}
                                />
                                <Switch
                                    name="allow_model_training"
                                    title="Help improve the AI assistant"
                                    description="Allow anonymized prompts to be used for model improvement."
                                    defaultChecked={privacy.allowModelTraining}
                                />
                            </div>
                            <Field
                                label="Keep AI chat history for"
                                htmlFor="chat_retention_days"
                                hint="Days. Use 0 to keep nothing."
                            >
                                <input
                                    id="chat_retention_days"
                                    name="chat_retention_days"
                                    type="number"
                                    min={0}
                                    max={3650}
                                    defaultValue={privacy.chatRetentionDays}
                                    className="qdb-input"
                                />
                            </Field>
                        </div>
                    </Panel>
                </form>

                <div className="qdb-stack">
                    <Panel
                        title="Download your data"
                        description="A JSON file with your profile, settings, AI history and billing records."
                    >
                        <form method="post" action={ACTION}>
                            <CsrfInput token={session.csrfToken} />
                            <input type="hidden" name="action" value="export" />
                            <SubmitButton variant="secondary" pendingLabel="Preparing export">
                                Prepare export
                            </SubmitButton>
                        </form>
                    </Panel>
                    <Panel
                        title="Erase history and files"
                        description="Permanently deletes AI conversations and stored files. Your account and plan stay."
                        tone="danger"
                    >
                        <form method="post" action={ACTION}>
                            <CsrfInput token={session.csrfToken} />
                            <input type="hidden" name="action" value="delete_all" />
                            <SubmitButton variant="danger" confirmLabel="Click again to erase everything" pendingLabel="Erasing">
                                Erase history and files
                            </SubmitButton>
                        </form>
                    </Panel>
                </div>
            </div>

            <Panel title="Exports" flush>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>Requested</th>
                                <th>Status</th>
                                <th />
                            </tr>
                        </thead>
                        <tbody>
                            {privacy.exportJobs.map(job => (
                                <tr key={job.id}>
                                    <td>{formatDateTime(job.createdAt)}</td>
                                    <td>
                                        <StatusBadge status={job.status} />
                                    </td>
                                    <td className="qdb-actions">
                                        {job.status === "completed" && (
                                            <a
                                                href={`/api/quickdb/admin/settings/data/export/${encodeURIComponent(job.id)}`}
                                                className="qdb-btn qdb-btn-secondary qdb-btn-sm"
                                            >
                                                Download JSON
                                            </a>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {privacy.exportJobs.length === 0 && (
                                <EmptyRow colSpan={3} title="No exports yet" />
                            )}
                        </tbody>
                    </table>
                </div>
            </Panel>
        </>
    );
}
