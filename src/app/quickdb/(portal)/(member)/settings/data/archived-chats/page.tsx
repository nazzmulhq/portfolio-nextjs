import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import { listArchivedChats } from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export default async function SettingsArchivedChatsPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; ok?: string }>;
}) {
    const params = await searchParams;
    const session = await requireOnboardedPortalSession();
    const chats = await listArchivedChats(session.user.id, params.q || "");

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/settings/data/archived-chats"
            pageTitle="Archived AI Chats"
            pageSubtitle="Search, restore, or permanently delete archived AI query conversations."
            okMessage={params.ok ? `Chat ${params.ok}.` : null}
        >
            <form
                method="get"
                action="/quickdb/admin/settings/data/archived-chats"
                className="qdb-card flex gap-3 items-end"
            >
                <div className="flex-1">
                    <label htmlFor="q" className="qdb-label">
                        Search Archived Chats
                    </label>
                    <input
                        id="q"
                        name="q"
                        defaultValue={params.q || ""}
                        placeholder="Search by title..."
                        className="qdb-input"
                    />
                </div>
                <button type="submit" className="qdb-btn qdb-btn-primary">
                    Search
                </button>
            </form>

            <div className="qdb-card qdb-table-wrap">
                <table className="qdb-table">
                    <thead>
                        <tr>
                            <th>Title</th>
                            <th>Archived At</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {chats.map(c => (
                            <tr key={c.id}>
                                <td>
                                    <div className="font-semibold">{c.title}</div>
                                    {c.summary_text && (
                                        <div className="qdb-muted qdb-mono">
                                            {c.summary_text.slice(0, 80)}
                                        </div>
                                    )}
                                </td>
                                <td className="qdb-muted">
                                    {c.archived_at ? new Date(c.archived_at).toISOString() : "—"}
                                </td>
                                <td className="flex gap-2">
                                    <form
                                        method="post"
                                        action="/api/quickdb/admin/settings/data/archived-chats"
                                    >
                                        <input
                                            type="hidden"
                                            name="csrf_token"
                                            value={session.csrfToken}
                                        />
                                        <input type="hidden" name="action" value="restore" />
                                        <input type="hidden" name="chat_id" value={c.id} />
                                        <button type="submit" className="qdb-btn qdb-btn-secondary">
                                            Restore
                                        </button>
                                    </form>
                                    <form
                                        method="post"
                                        action="/api/quickdb/admin/settings/data/archived-chats"
                                    >
                                        <input
                                            type="hidden"
                                            name="csrf_token"
                                            value={session.csrfToken}
                                        />
                                        <input type="hidden" name="action" value="delete" />
                                        <input type="hidden" name="chat_id" value={c.id} />
                                        <button type="submit" className="qdb-btn qdb-btn-danger">
                                            Delete
                                        </button>
                                    </form>
                                </td>
                            </tr>
                        ))}
                        {chats.length === 0 && (
                            <tr>
                                <td colSpan={3} className="qdb-muted">
                                    No archived AI conversations found.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </PortalShell>
    );
}
