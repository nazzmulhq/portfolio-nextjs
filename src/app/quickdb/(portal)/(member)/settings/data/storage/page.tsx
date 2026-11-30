import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import { getEffectiveEntitlements } from "@src/lib/qdb/services/entitlementService";
import { listUserStorageFiles } from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export default async function SettingsStoragePage({
    searchParams,
}: {
    searchParams: Promise<{ ok?: string; error?: string }>;
}) {
    const params = await searchParams;
    const session = await requireOnboardedPortalSession();
    const [entitlements, files] = await Promise.all([
        getEffectiveEntitlements(session.user.id),
        listUserStorageFiles(session.user.id),
    ]);

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/settings/data/storage"
            pageTitle="Cloud Storage"
            pageSubtitle="Magic-byte inspected file storage with strict UUID object keys and ownership scoping."
            okMessage={params.ok ? `Storage updated (${params.ok}).` : null}
            errorMessage={params.error || null}
        >
            <div className="qdb-card">
                <div className="flex justify-between items-center mb-2">
                    <span className="font-semibold">Storage Quota Usage</span>
                    <span className="qdb-mono">
                        {entitlements.storage.used_mb} MB / {entitlements.storage.limit_mb} MB
                    </span>
                </div>
                <progress
                    className="qdb-progress"
                    value={entitlements.storage.used_mb}
                    max={Math.max(1, entitlements.storage.limit_mb)}
                />
            </div>

            <form
                method="post"
                action="/api/quickdb/admin/settings/data/storage"
                encType="multipart/form-data"
                className="qdb-card qdb-form-stack"
            >
                <input type="hidden" name="csrf_token" value={session.csrfToken} />
                <h2 className="qdb-h2">Upload File (PNG, JPEG, PDF, ZIP, JSON, CSV, SQL, TXT)</h2>
                <input type="file" name="file" required className="qdb-input" />
                <button type="submit" className="qdb-btn qdb-btn-primary w-fit">
                    Upload &amp; Inspect File
                </button>
            </form>

            <div className="qdb-card qdb-table-wrap">
                <h2 className="qdb-h2">Stored Files ({files.length})</h2>
                <table className="qdb-table">
                    <thead>
                        <tr>
                            <th>Filename</th>
                            <th>MIME</th>
                            <th>Size</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {files.map(f => (
                            <tr key={f.id}>
                                <td>{f.file_name}</td>
                                <td className="qdb-mono">{f.mime_type}</td>
                                <td>{(Number(f.size_bytes) / 1024).toFixed(1)} KB</td>
                                <td className="flex gap-2">
                                    <a
                                        href={`/api/quickdb/admin/settings/data/storage?download=${encodeURIComponent(f.id)}`}
                                        className="qdb-btn qdb-btn-secondary"
                                    >
                                        Download
                                    </a>
                                    <form
                                        method="post"
                                        action="/api/quickdb/admin/settings/data/storage"
                                    >
                                        <input
                                            type="hidden"
                                            name="csrf_token"
                                            value={session.csrfToken}
                                        />
                                        <input type="hidden" name="action" value="delete" />
                                        <input type="hidden" name="file_id" value={f.id} />
                                        <button type="submit" className="qdb-btn qdb-btn-danger">
                                            Delete
                                        </button>
                                    </form>
                                </td>
                            </tr>
                        ))}
                        {files.length === 0 && (
                            <tr>
                                <td colSpan={4} className="qdb-muted">
                                    No files uploaded yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </PortalShell>
    );
}
