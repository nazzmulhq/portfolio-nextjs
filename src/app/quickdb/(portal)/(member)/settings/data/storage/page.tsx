import type { Metadata } from "next";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatBytes, formatDate, formatStorage } from "@src/components/quickdb-portal/format";
import { CsrfInput, EmptyRow, PageHeader, Panel, UsageMeter } from "@src/components/quickdb-portal/ui";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import { getEffectiveEntitlements } from "@src/lib/qdb/services/entitlementService";
import { listUserStorageFiles } from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Storage" };

const ACTION = "/api/quickdb/admin/settings/data/storage";

export default async function SettingsStoragePage({ searchParams }: PageProps<"/quickdb/settings/data/storage">) {
    const params = await searchParams;
    const session = await requireOnboardedPortalSession();
    const [entitlements, files] = await Promise.all([
        getEffectiveEntitlements(session.user.id),
        listUserStorageFiles(session.user.id),
    ]);
    const { used_mb: used, limit_mb: limit } = entitlements.storage;

    return (
        <>
            <PageHeader
                title="Storage"
                description="Files you keep with QuickDB: exports, query snippets and reference data. Each upload is checked by its real file type."
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            <div className="qdb-cols-side">
                <Panel title={`Files (${files.length})`} flush>
                    <div className="qdb-table-wrap">
                        <table className="qdb-table">
                            <thead>
                                <tr>
                                    <th>File</th>
                                    <th>Added</th>
                                    <th className="qdb-num">Size</th>
                                    <th />
                                </tr>
                            </thead>
                            <tbody>
                                {files.map(f => (
                                    <tr key={f.id}>
                                        <td>
                                            <div className="qdb-cell-main">{f.file_name}</div>
                                            <div className="qdb-cell-sub qdb-data">{f.mime_type}</div>
                                        </td>
                                        <td>{formatDate((f as { created_at?: Date | string }).created_at)}</td>
                                        <td className="qdb-num">{formatBytes(Number(f.size_bytes))}</td>
                                        <td className="qdb-actions">
                                            <div className="qdb-btn-row">
                                                <a
                                                    href={`${ACTION}?download=${encodeURIComponent(f.id)}`}
                                                    className="qdb-btn qdb-btn-ghost qdb-btn-sm"
                                                >
                                                    Download
                                                </a>
                                                <form method="post" action={ACTION} className="qdb-inline-form">
                                                    <CsrfInput token={session.csrfToken} />
                                                    <input type="hidden" name="action" value="delete" />
                                                    <input type="hidden" name="file_id" value={f.id} />
                                                    <SubmitButton
                                                        variant="danger"
                                                        size="sm"
                                                        confirmLabel="Confirm delete"
                                                        pendingLabel="Deleting"
                                                    >
                                                        Delete
                                                    </SubmitButton>
                                                </form>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {files.length === 0 && (
                                    <EmptyRow colSpan={4} title="No files yet">
                                        Upload a file to keep it with your account.
                                    </EmptyRow>
                                )}
                            </tbody>
                        </table>
                    </div>
                </Panel>

                <div className="qdb-stack">
                    <Panel title="Space used">
                        <div className="qdb-form">
                            <p>
                                <strong>{formatStorage(Math.round(used))}</strong>{" "}
                                <span className="qdb-muted">of {formatStorage(limit)}</span>
                            </p>
                            <UsageMeter value={used} max={limit} label="Storage used" />
                        </div>
                    </Panel>
                    <form method="post" action={ACTION} encType="multipart/form-data">
                        <CsrfInput token={session.csrfToken} />
                        <Panel title="Upload a file" footer={<SubmitButton pendingLabel="Uploading">Upload</SubmitButton>}>
                            <div className="qdb-form">
                                <input type="file" name="file" required className="qdb-input" aria-label="File to upload" />
                                <span className="qdb-hint">PNG, JPEG, PDF, ZIP, JSON, CSV, SQL or TXT.</span>
                            </div>
                        </Panel>
                    </form>
                </div>
            </div>
        </>
    );
}
