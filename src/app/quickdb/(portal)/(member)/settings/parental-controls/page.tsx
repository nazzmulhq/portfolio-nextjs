import type { Metadata } from "next";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { CsrfInput, Field, PageHeader, Panel, Switch } from "@src/components/quickdb-portal/ui";
import { EXTENSION_TOOLS, TOOL_CATEGORIES } from "@src/lib/qdb/catalog";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import { getParentalControls } from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Feature restrictions" };

export default async function SettingsParentalControlsPage({
    searchParams,
}: PageProps<"/quickdb/settings/parental-controls">) {
    const params = await searchParams;
    const session = await requireOnboardedPortalSession();
    const policy = await getParentalControls(session.user.id);
    const blocked = new Set(policy.restrictedFeatures);

    return (
        <>
            <PageHeader
                title="Feature restrictions"
                description="Limit what this account can use, for supervised learners or shared machines. Restrictions apply on top of the plan."
            />
            <Flash ok={firstParam(params.ok) ?? null} error={firstParam(params.error) ?? null} />

            <form method="post" action="/api/quickdb/admin/settings/parental-controls">
                <CsrfInput token={session.csrfToken} />
                <Panel footer={<SubmitButton pendingLabel="Saving">Save restrictions</SubmitButton>}>
                    <div className="qdb-form">
                        <Switch
                            name="is_enabled"
                            title="Turn on restrictions"
                            description="When off, the settings below are kept but not enforced."
                            defaultChecked={policy.isEnabled}
                        />
                        {TOOL_CATEGORIES.map(category => (
                            <fieldset key={category} className="qdb-tool-group">
                                <legend>Block {category.toLowerCase()} tools</legend>
                                <div className="qdb-check-grid">
                                    {EXTENSION_TOOLS.filter(t => t.category === category).map(tool => (
                                        <label key={tool.key} className="qdb-check">
                                            <input
                                                type="checkbox"
                                                name={`restricted_${tool.key}`}
                                                defaultChecked={blocked.has(tool.key)}
                                            />
                                            <span>{tool.name}</span>
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                        ))}
                        <div className="qdb-form-grid">
                            <Field label="Daily time limit" htmlFor="daily_usage_limit_minutes" hint="Minutes per day. Leave blank for no limit.">
                                <input
                                    id="daily_usage_limit_minutes"
                                    name="daily_usage_limit_minutes"
                                    type="number"
                                    min={5}
                                    max={1440}
                                    defaultValue={policy.dailyUsageLimitMinutes ?? ""}
                                    className="qdb-input"
                                />
                            </Field>
                            <Field label="AI content filter" htmlFor="content_filter_level">
                                <select
                                    id="content_filter_level"
                                    name="content_filter_level"
                                    defaultValue={policy.contentFilterLevel}
                                    className="qdb-select"
                                >
                                    <option value="none">Off</option>
                                    <option value="moderate">Moderate</option>
                                    <option value="strict">Strict</option>
                                </select>
                            </Field>
                        </div>
                    </div>
                </Panel>
            </form>
        </>
    );
}
