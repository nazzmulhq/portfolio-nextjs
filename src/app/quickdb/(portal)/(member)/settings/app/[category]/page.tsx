import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SubmitButton from "@src/components/quickdb-portal/client/SubmitButton";
import { firstParam, Flash } from "@src/components/quickdb-portal/Flash";
import { CsrfInput, Field, PageHeader, Panel, Switch } from "@src/components/quickdb-portal/ui";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import {
    type AppPreferenceCategory,
    getUserPreferencesBundle,
} from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

const CATEGORY_META: Record<AppPreferenceCategory, { title: string; description: string }> = {
    general: {
        title: "General",
        description: "Language, region and what happens when the extension starts.",
    },
    appearance: {
        title: "Appearance",
        description: "Theme, accent and editor type size. Synced to the extension.",
    },
    notifications: {
        title: "Notifications",
        description: "Choose which emails and in-app alerts you receive.",
    },
    voice: {
        title: "Voice",
        description: "Voice model, languages and speaking speed for the voice assistant.",
    },
    personalization: {
        title: "AI personalization",
        description: "Standing instructions and style for the AI SQL assistant. Filtered for prompt injection.",
    },
    pets: {
        title: "Companion",
        description: "The small workspace companion that keeps you company in the editor.",
    },
    keyboard: {
        title: "Keyboard",
        description: "Shortcuts synced to the QuickDB extension.",
    },
};

function isCategory(value: string): value is AppPreferenceCategory {
    return value in CATEGORY_META;
}

export async function generateMetadata({ params }: PageProps<"/quickdb/settings/app/[category]">): Promise<Metadata> {
    const { category } = await params;
    return { title: isCategory(category) ? CATEGORY_META[category].title : "Preferences" };
}

export default async function SettingsAppCategoryPage({
    params,
    searchParams,
}: PageProps<"/quickdb/settings/app/[category]">) {
    const { category } = await params;
    const query = await searchParams;
    if (!isCategory(category)) notFound();

    const meta = CATEGORY_META[category];
    const session = await requireOnboardedPortalSession();
    const prefs = await getUserPreferencesBundle(session.user.id);

    return (
        <>
            <PageHeader title={meta.title} description={meta.description} />
            <Flash ok={firstParam(query.ok) ?? null} error={firstParam(query.error) ?? null} />

            <form method="post" action={`/api/quickdb/admin/settings/app/${category}`}>
                <CsrfInput token={session.csrfToken} />
                <Panel
                    footer={
                        <>
                            <span className="qdb-hint">Changes sync to the extension the next time it checks in.</span>
                            <SubmitButton pendingLabel="Saving">Save changes</SubmitButton>
                        </>
                    }
                >
                    <div className="qdb-form">
                        {category === "general" && (
                            <>
                                <div className="qdb-form-grid-3">
                                    <Field label="Language" htmlFor="language">
                                        <input id="language" name="language" defaultValue={prefs.general.language} className="qdb-input" />
                                    </Field>
                                    <Field label="Locale" htmlFor="locale">
                                        <input id="locale" name="locale" defaultValue={prefs.general.locale} className="qdb-input" />
                                    </Field>
                                    <Field label="Time zone" htmlFor="timezone">
                                        <input id="timezone" name="timezone" defaultValue={prefs.general.timezone} className="qdb-input" />
                                    </Field>
                                </div>
                                <div className="qdb-form-grid">
                                    <Field label="On startup" htmlFor="default_workspace_behavior">
                                        <select
                                            id="default_workspace_behavior"
                                            name="default_workspace_behavior"
                                            defaultValue={prefs.general.default_workspace_behavior}
                                            className="qdb-select"
                                        >
                                            <option value="restore_last">Reopen my last session</option>
                                            <option value="blank">Start with an empty workspace</option>
                                        </select>
                                    </Field>
                                    <Field label="Update channel" htmlFor="auto_update_channel">
                                        <select
                                            id="auto_update_channel"
                                            name="auto_update_channel"
                                            defaultValue={prefs.general.auto_update_channel}
                                            className="qdb-select"
                                        >
                                            <option value="stable">Stable</option>
                                            <option value="insiders">Insiders (early builds)</option>
                                        </select>
                                    </Field>
                                </div>
                            </>
                        )}

                        {category === "appearance" && (
                            <div className="qdb-form-grid">
                                <Field label="Theme" htmlFor="theme">
                                    <select id="theme" name="theme" defaultValue={prefs.appearance.theme} className="qdb-select">
                                        <option value="system">Match my system</option>
                                        <option value="dark">Dark</option>
                                        <option value="light">Light</option>
                                    </select>
                                </Field>
                                <Field label="Accent color" htmlFor="accent_color" hint="Hex value, for example #3fdd9f">
                                    <input
                                        id="accent_color"
                                        name="accent_color"
                                        defaultValue={prefs.appearance.accent_color}
                                        className="qdb-input qdb-data"
                                    />
                                </Field>
                                <Field label="Sidebar density" htmlFor="sidebar_density">
                                    <select
                                        id="sidebar_density"
                                        name="sidebar_density"
                                        defaultValue={prefs.appearance.sidebar_density}
                                        className="qdb-select"
                                    >
                                        <option value="comfortable">Comfortable</option>
                                        <option value="compact">Compact</option>
                                    </select>
                                </Field>
                                <Field label="Editor font size" htmlFor="code_font_size" hint="11 to 24 px">
                                    <input
                                        id="code_font_size"
                                        name="code_font_size"
                                        type="number"
                                        min={11}
                                        max={24}
                                        defaultValue={prefs.appearance.code_font_size}
                                        className="qdb-input"
                                    />
                                </Field>
                            </div>
                        )}

                        {category === "notifications" && (
                            <div>
                                <Switch
                                    name="email_security_alerts"
                                    title="Security alerts by email"
                                    description="New devices, unusual sign-ins and revoked sessions."
                                    defaultChecked={prefs.notifications.email_security_alerts}
                                />
                                <Switch
                                    name="email_billing_alerts"
                                    title="Billing emails"
                                    description="Renewals, receipts and failed payments."
                                    defaultChecked={prefs.notifications.email_billing_alerts}
                                />
                                <Switch
                                    name="in_app_alerts"
                                    title="In-app alerts"
                                    description="Notices inside VS Code and this portal."
                                    defaultChecked={prefs.notifications.in_app_alerts}
                                />
                                <Switch
                                    name="product_announcements"
                                    title="Product updates"
                                    description="Release notes and new features, at most once a month."
                                    defaultChecked={prefs.notifications.product_announcements}
                                />
                                <Switch
                                    name="webhook_alerts"
                                    title="Forward security events to a webhook"
                                    description="Uses the webhook configured for your workspace."
                                    defaultChecked={prefs.notifications.webhook_alerts}
                                />
                            </div>
                        )}

                        {category === "voice" && (
                            <>
                                <Switch
                                    name="enabled"
                                    title="Voice assistant"
                                    description="Talk to the AI assistant in the extension and portal."
                                    defaultChecked={prefs.voice.enabled}
                                />
                                <div className="qdb-form-grid">
                                    <Field label="Voice" htmlFor="voice_model">
                                        <select id="voice_model" name="voice_model" defaultValue={prefs.voice.voice_model} className="qdb-select">
                                            <option value="alloy-studio">Alloy Studio</option>
                                            <option value="echo-calm">Echo Calm</option>
                                            <option value="nova-crisp">Nova Crisp</option>
                                        </select>
                                    </Field>
                                    <Field label="Speaking speed" htmlFor="speech_speed" hint="0.5 to 2.0">
                                        <input
                                            id="speech_speed"
                                            name="speech_speed"
                                            type="number"
                                            step="0.1"
                                            min={0.5}
                                            max={2.0}
                                            defaultValue={prefs.voice.speech_speed}
                                            className="qdb-input"
                                        />
                                    </Field>
                                    <Field label="Input language" htmlFor="input_language">
                                        <input id="input_language" name="input_language" defaultValue={prefs.voice.input_language} className="qdb-input" />
                                    </Field>
                                    <Field label="Output language" htmlFor="output_language">
                                        <input id="output_language" name="output_language" defaultValue={prefs.voice.output_language} className="qdb-input" />
                                    </Field>
                                </div>
                            </>
                        )}

                        {category === "personalization" && (
                            <>
                                <Field
                                    label="Standing instructions"
                                    htmlFor="custom_instructions"
                                    hint="Applied to every AI request, for example your naming conventions."
                                >
                                    <textarea
                                        id="custom_instructions"
                                        name="custom_instructions"
                                        rows={4}
                                        defaultValue={prefs.personalization.custom_instructions}
                                        placeholder="Prefer parameterized queries, explicit indexes and short explanations."
                                        className="qdb-textarea"
                                    />
                                </Field>
                                <div className="qdb-form-grid-3">
                                    <Field label="Code style" htmlFor="coding_style">
                                        <input id="coding_style" name="coding_style" defaultValue={prefs.personalization.coding_style} className="qdb-input" />
                                    </Field>
                                    <Field label="Tone" htmlFor="tone">
                                        <select id="tone" name="tone" defaultValue={prefs.personalization.tone} className="qdb-select">
                                            <option value="concise">Concise</option>
                                            <option value="detailed">Detailed</option>
                                            <option value="executive">Executive summary</option>
                                        </select>
                                    </Field>
                                    <Field label="Detail" htmlFor="verbosity">
                                        <select id="verbosity" name="verbosity" defaultValue={prefs.personalization.verbosity} className="qdb-select">
                                            <option value="minimal">Minimal</option>
                                            <option value="balanced">Balanced</option>
                                            <option value="thorough">Thorough</option>
                                        </select>
                                    </Field>
                                </div>
                            </>
                        )}

                        {category === "pets" && (
                            <>
                                <Switch name="enabled" title="Show the companion" defaultChecked={prefs.pets.enabled} />
                                <div className="qdb-form-grid">
                                    <Field label="Companion" htmlFor="companion_theme">
                                        <select id="companion_theme" name="companion_theme" defaultValue={prefs.pets.companion_theme} className="qdb-select">
                                            <option value="mint-byte">Mint Byte</option>
                                            <option value="pixel-owl">Pixel Owl</option>
                                            <option value="terminal-fox">Terminal Fox</option>
                                        </select>
                                    </Field>
                                    <Field label="Animation" htmlFor="animation_speed">
                                        <select id="animation_speed" name="animation_speed" defaultValue={prefs.pets.animation_speed} className="qdb-select">
                                            <option value="normal">Normal</option>
                                            <option value="calm">Calm</option>
                                        </select>
                                    </Field>
                                </div>
                            </>
                        )}

                        {category === "keyboard" && (
                            <div className="qdb-form-grid">
                                {(
                                    [
                                        ["open_palette", "Open command palette", prefs.keyboard.open_palette],
                                        ["run_query", "Run query", prefs.keyboard.run_query],
                                        ["ai_assist", "Ask the AI assistant", prefs.keyboard.ai_assist],
                                        ["toggle_sidebar", "Toggle sidebar", prefs.keyboard.toggle_sidebar],
                                    ] as const
                                ).map(([key, label, value]) => (
                                    <Field key={key} label={label} htmlFor={key}>
                                        <input id={key} name={key} defaultValue={value} className="qdb-input qdb-data" />
                                    </Field>
                                ))}
                            </div>
                        )}
                    </div>
                </Panel>
            </form>

            {category === "keyboard" && (
                <form method="post" action={`/api/quickdb/admin/settings/app/${category}`} className="qdb-inline-form">
                    <CsrfInput token={session.csrfToken} />
                    <SubmitButton
                        name="action"
                        value="reset"
                        variant="ghost"
                        confirmLabel="Click again to restore defaults"
                        pendingLabel="Restoring"
                    >
                        Restore default shortcuts
                    </SubmitButton>
                </form>
            )}
        </>
    );
}
