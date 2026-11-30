import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import { getParentalControls } from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export default async function SettingsParentalControlsPage({
    searchParams,
}: {
    searchParams: Promise<{ ok?: string; error?: string }>;
}) {
    const params = await searchParams;
    const session = await requireOnboardedPortalSession();
    const policy = await getParentalControls(session.user.id);

    return (
        <PortalShell
            session={session}
            currentPath="/quickdb/admin/settings/parental-controls"
            pageTitle="Parental & Policy Controls"
            pageSubtitle="Restrict specific AI/voice features, enforce daily time caps, and configure content filters."
            okMessage={params.ok === "saved" ? "Policy updated and entitlement caches refreshed." : null}
            errorMessage={params.error || null}
        >
            <form
                method="post"
                action="/api/quickdb/admin/settings/parental-controls"
                className="qdb-card qdb-form-stack max-w-2xl"
            >
                <input type="hidden" name="csrf_token" value={session.csrfToken} />

                <label className="qdb-checkbox-row">
                    <input
                        type="checkbox"
                        name="is_enabled"
                        defaultChecked={policy.isEnabled}
                        className="mt-1"
                    />
                    <span>
                        <strong>Enable Supervision / Policy Restrictions</strong>
                    </span>
                </label>

                <div>
                    <label htmlFor="restricted_features" className="qdb-label">
                        Restricted Feature Keys (comma-separated)
                    </label>
                    <input
                        id="restricted_features"
                        name="restricted_features"
                        defaultValue={policy.restrictedFeatures.join(", ")}
                        placeholder="ai_generation, voice_assistant"
                        className="qdb-input qdb-mono"
                    />
                </div>

                <div>
                    <label htmlFor="daily_usage_limit_minutes" className="qdb-label">
                        Daily Usage Cap (Minutes, blank for unlimited)
                    </label>
                    <input
                        id="daily_usage_limit_minutes"
                        name="daily_usage_limit_minutes"
                        type="number"
                        min={5}
                        max={1440}
                        defaultValue={policy.dailyUsageLimitMinutes ?? ""}
                        className="qdb-input"
                    />
                </div>

                <div>
                    <label htmlFor="content_filter_level" className="qdb-label">
                        Content Filter Level
                    </label>
                    <select
                        id="content_filter_level"
                        name="content_filter_level"
                        defaultValue={policy.contentFilterLevel}
                        className="qdb-select"
                    >
                        <option value="none">None</option>
                        <option value="moderate">Moderate</option>
                        <option value="strict">Strict</option>
                    </select>
                </div>

                <button type="submit" className="qdb-btn qdb-btn-primary">
                    Save Policy Controls
                </button>
            </form>
        </PortalShell>
    );
}
