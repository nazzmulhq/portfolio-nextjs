import type { Metadata } from "next";
import Form from "next/form";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { formatDate } from "@src/components/quickdb-portal/format";
import { CsrfInput, EmptyRow, PageHeader, Panel } from "@src/components/quickdb-portal/ui";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import { listArchivedChats } from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Archived chats" };

const ACTION = "/api/quickdb/admin/settings/data/archived-chats";

export default async function SettingsArchivedChatsPage({
    searchParams,
}: PageProps<"/quickdb/settings/data/archived-chats">) {
    const params = await searchParams;
    const q = firstParam(params.q) || "";
    const session = await requireOnboardedPortalSession();
    const chats = await listArchivedChats(session.user.id, q);

    return (
        <>
            <PageHeader
                title="Archived chats"
                description="Conversations with the AI assistant that you archived. Restore one to see it in VS Code again."
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            <Panel flush>
                <Form action="/quickdb/settings/data/archived-chats" className="qdb-toolbar">
                    <div className="qdb-field qdb-grow">
                        <label htmlFor="q" className="qdb-label">
                            Search titles
                        </label>
                        <input id="q" name="q" type="search" defaultValue={q} className="qdb-input" />
                    </div>
                    <button type="submit" className="qdb-btn qdb-btn-secondary">
                        Search
                    </button>
                </Form>
                <div className="qdb-table-wrap">
                    <table className="qdb-table">
                        <thead>
                            <tr>
                                <th>Conversation</th>
                                <th>Archived</th>
                                <th />
                            </tr>
                        </thead>
                        <tbody>
                            {chats.map(c => (
                                <tr key={c.id}>
                                    <td>
                                        <div className="qdb-cell-main">{c.title}</div>
                                        {c.summary_text && <div className="qdb-cell-sub">{c.summary_text.slice(0, 100)}</div>}
                                    </td>
                                    <td>{formatDate(c.archived_at)}</td>
                                    <td className="qdb-actions">
                                        <div className="qdb-btn-row">
                                            <form method="post" action={ACTION} className="qdb-inline-form">
                                                <CsrfInput token={session.csrfToken} />
                                                <input type="hidden" name="action" value="restore" />
                                                <input type="hidden" name="chat_id" value={c.id} />
                                                <SubmitButton variant="secondary" size="sm" pendingLabel="Restoring">
                                                    Restore
                                                </SubmitButton>
                                            </form>
                                            <form method="post" action={ACTION} className="qdb-inline-form">
                                                <CsrfInput token={session.csrfToken} />
                                                <input type="hidden" name="action" value="delete" />
                                                <input type="hidden" name="chat_id" value={c.id} />
                                                <SubmitButton variant="danger" size="sm" confirmLabel="Confirm delete" pendingLabel="Deleting">
                                                    Delete
                                                </SubmitButton>
                                            </form>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {chats.length === 0 && (
                                <EmptyRow colSpan={3} title={q ? "No archived chats match that search" : "Nothing archived"}>
                                    {q ? "Try a shorter search." : "Archive a conversation in VS Code to keep it out of the way."}
                                </EmptyRow>
                            )}
                        </tbody>
                    </table>
                </div>
            </Panel>
        </>
    );
}
