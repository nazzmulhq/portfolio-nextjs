import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import { getDataPrivacyControls } from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export default async function SettingsDataControlsPage({
    searchParams,
}: {
    searchParams: Promise<{ ok?: string; error?: string }>;
}) {
    const params = await searchParams;
    const session = await requireOnboardedPortalSession();
    const privacy = await getDataPrivacyControls(session.user.id);

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/settings/data/controls"
            pageTitle="Data & Privacy Controls"
            pageSubtitle="Control telemetry, model training opt-outs, data retention, and GDPR exports."
            okMessage={params.ok ? `Privacy action completed (${params.ok}).` : null}
            errorMessage={params.error || null}
        >
            <div className="qdb-grid-2">
                <form
                    method="post"
                    action="/api/quickdb/admin/settings/data/controls"
                    className="qdb-card qdb-form-stack"
                >
                    <input type="hidden" name="csrf_token" value={session.csrfToken} />
                    <h2 className="qdb-h2">Privacy &amp; Retention</h2>

                    <label className="qdb-checkbox-row">
                        <input
                            type="checkbox"
                            name="allow_telemetry"
                            defaultChecked={privacy.allowTelemetry}
                            className="mt-1"
                        />
                        <span>Allow diagnostic product telemetry</span>
                    </label>

                    <label className="qdb-checkbox-row">
                        <input
                            type="checkbox"
                            name="allow_model_training"
                            defaultChecked={privacy.allowModelTraining}
                            className="mt-1"
                        />
                        <span>Allow anonymized queries to improve AI models</span>
                    </label>

                    <div>
                        <label htmlFor="chat_retention_days" className="qdb-label">
                            AI Chat Retention Period (Days, 0 = Zero Retention)
                        </label>
                        <input
                            id="chat_retention_days"
                            name="chat_retention_days"
                            type="number"
                            min={0}
                            max={3650}
                            defaultValue={privacy.chatRetentionDays}
                            className="qdb-input"
                        />
                    </div>

                    <button type="submit" className="qdb-btn qdb-btn-primary">
                        Save Privacy Controls
                    </button>
                </form>

                <div className="qdb-card qdb-form-stack">
                    <h2 className="qdb-h2">GDPR Data Export &amp; Erasure</h2>
                    <p className="qdb-muted">
                        Generate a portable JSON archive of your profile, settings, AI history, and billing records.
                    </p>
                    <form method="post" action="/api/quickdb/admin/settings/data/controls">
                        <input type="hidden" name="csrf_token" value={session.csrfToken} />
                        <input type="hidden" name="action" value="export" />
                        <button type="submit" className="qdb-btn qdb-btn-secondary">
                            Generate GDPR Data Export
                        </button>
                    </form>

                    <div className="pt-4 border-t border-slate-800">
                        <h3 className="text-sm font-semibold text-red-300 mb-2">
                            Delete All History &amp; Storage
                        </h3>
                        <form method="post" action="/api/quickdb/admin/settings/data/controls">
                            <input type="hidden" name="csrf_token" value={session.csrfToken} />
                            <input type="hidden" name="action" value="delete_all" />
                            <button type="submit" className="qdb-btn qdb-btn-danger">
                                Delete All Data / Clear History
                            </button>
                        </form>
                    </div>
                </div>
            </div>

            <div className="qdb-card qdb-table-wrap">
                <h2 className="qdb-h2">Recent Data Exports</h2>
                <table className="qdb-table">
                    <thead>
                        <tr>
                            <th>Job ID</th>
                            <th>Status</th>
                            <th>Created</th>
                            <th>Download</th>
                        </tr>
                    </thead>
                    <tbody>
                        {privacy.exportJobs.map(job => (
                            <tr key={job.id}>
                                <td className="qdb-mono">{job.id}</td>
                                <td>
                                    <span className="qdb-badge qdb-badge-green">{job.status}</span>
                                </td>
                                <td className="qdb-muted">{job.createdAt}</td>
                                <td>
                                    {job.status === "completed" && (
                                        <a
                                            href={`/api/quickdb/admin/settings/data/export/${encodeURIComponent(job.id)}`}
                                            className="qdb-btn qdb-btn-secondary"
                                        >
                                            Download JSON
                                        </a>
                                    )}
                                </td>
                            </tr>
                        ))}
                        {privacy.exportJobs.length === 0 && (
                            <tr>
                                <td colSpan={4} className="qdb-muted">
                                    No data exports requested yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </PortalShell>
    );
}
