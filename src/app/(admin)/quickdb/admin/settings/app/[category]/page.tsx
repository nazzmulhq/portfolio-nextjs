import { notFound } from "next/navigation";
import PortalShell from "@src/components/quickdb-portal/PortalShell";
import { requireOnboardedPortalSession } from "@src/lib/qdb/portalAuth";
import {
    type AppPreferenceCategory,
    getUserPreferencesBundle,
} from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

const CATEGORY_META: Record<
    AppPreferenceCategory,
    { title: string; subtitle: string }
> = {
    general: {
        title: "General Settings",
        subtitle: "Language, timezone, locale, workspace restore behavior, and update channel.",
    },
    appearance: {
        title: "Appearance",
        subtitle: "Theme mode, accent color, sidebar density, and code editor typography.",
    },
    notifications: {
        title: "Notifications",
        subtitle: "Configure security, billing, in-app, and webhook notifications.",
    },
    voice: {
        title: "Voice Assistant",
        subtitle: "Voice model, input/output language, and speech speed preferences.",
    },
    personalization: {
        title: "AI Personalization",
        subtitle: "Custom system instructions, coding style, and verbosity presets (prompt-injection protected).",
    },
    pets: {
        title: "Workspace Pets",
        subtitle: "Configure the companion workspace mascot and animation settings.",
    },
    keyboard: {
        title: "Keyboard Shortcuts",
        subtitle: "Customize keybindings synced directly to your VS Code extension.",
    },
};

export default async function SettingsAppCategoryPage({
    params,
    searchParams,
}: {
    params: Promise<{ category: string }>;
    searchParams: Promise<{ ok?: string; error?: string }>;
}) {
    const { category } = await params;
    const query = await searchParams;
    if (!(category in CATEGORY_META)) {
        notFound();
    }
    const cat = category as AppPreferenceCategory;
    const meta = CATEGORY_META[cat];
    const session = await requireOnboardedPortalSession();
    const prefs = await getUserPreferencesBundle(session.user.id);

    return (
        <PortalShell
            session={session}
            currentPath={`/quickdb/admin/settings/app/${cat}`}
            pageTitle={meta.title}
            pageSubtitle={meta.subtitle}
            okMessage={query.ok === "saved" ? "Preferences saved and ready for extension sync." : null}
            errorMessage={
                query.error === "disallowed_instructions"
                    ? "Custom instructions blocked by AI prompt-injection security guardrails."
                    : query.error || null
            }
        >
            <form
                method="post"
                action={`/api/quickdb/admin/settings/app/${cat}`}
                className="qdb-card qdb-form-stack max-w-2xl"
            >
                <input type="hidden" name="csrf_token" value={session.csrfToken} />

                {cat === "general" && (
                    <>
                        <div>
                            <label htmlFor="language" className="qdb-label">Language</label>
                            <input id="language" name="language" defaultValue={prefs.general.language} className="qdb-input" />
                        </div>
                        <div>
                            <label htmlFor="timezone" className="qdb-label">Timezone</label>
                            <input id="timezone" name="timezone" defaultValue={prefs.general.timezone} className="qdb-input" />
                        </div>
                        <div>
                            <label htmlFor="locale" className="qdb-label">Locale</label>
                            <input id="locale" name="locale" defaultValue={prefs.general.locale} className="qdb-input" />
                        </div>
                        <div>
                            <label htmlFor="default_workspace_behavior" className="qdb-label">Workspace Startup Behavior</label>
                            <select id="default_workspace_behavior" name="default_workspace_behavior" defaultValue={prefs.general.default_workspace_behavior} className="qdb-select">
                                <option value="restore_last">Restore Last Session</option>
                                <option value="blank">Start Empty Workspace</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="auto_update_channel" className="qdb-label">Update Channel</label>
                            <select id="auto_update_channel" name="auto_update_channel" defaultValue={prefs.general.auto_update_channel} className="qdb-select">
                                <option value="stable">Stable</option>
                                <option value="insiders">Insiders</option>
                            </select>
                        </div>
                    </>
                )}

                {cat === "appearance" && (
                    <>
                        <div>
                            <label htmlFor="theme" className="qdb-label">Theme Mode</label>
                            <select id="theme" name="theme" defaultValue={prefs.appearance.theme} className="qdb-select">
                                <option value="dark">Dark</option>
                                <option value="light">Light</option>
                                <option value="system">System</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="accent_color" className="qdb-label">Accent Hex Color</label>
                            <input id="accent_color" name="accent_color" defaultValue={prefs.appearance.accent_color} className="qdb-input qdb-mono" />
                        </div>
                        <div>
                            <label htmlFor="sidebar_density" className="qdb-label">Sidebar Density</label>
                            <select id="sidebar_density" name="sidebar_density" defaultValue={prefs.appearance.sidebar_density} className="qdb-select">
                                <option value="comfortable">Comfortable</option>
                                <option value="compact">Compact</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="code_font_size" className="qdb-label">Code Font Size (px)</label>
                            <input id="code_font_size" name="code_font_size" type="number" min={11} max={24} defaultValue={prefs.appearance.code_font_size} className="qdb-input" />
                        </div>
                    </>
                )}

                {cat === "notifications" && (
                    <>
                        <label className="qdb-checkbox-row">
                            <input type="checkbox" name="email_security_alerts" defaultChecked={prefs.notifications.email_security_alerts} className="mt-1" />
                            <span>Email alerts for new devices &amp; token reuse detections</span>
                        </label>
                        <label className="qdb-checkbox-row">
                            <input type="checkbox" name="email_billing_alerts" defaultChecked={prefs.notifications.email_billing_alerts} className="mt-1" />
                            <span>Email alerts for billing renewals &amp; failed invoices</span>
                        </label>
                        <label className="qdb-checkbox-row">
                            <input type="checkbox" name="in_app_alerts" defaultChecked={prefs.notifications.in_app_alerts} className="mt-1" />
                            <span>In-app VS Code &amp; portal notifications</span>
                        </label>
                        <label className="qdb-checkbox-row">
                            <input type="checkbox" name="product_announcements" defaultChecked={prefs.notifications.product_announcements} className="mt-1" />
                            <span>Product updates and release notes</span>
                        </label>
                        <label className="qdb-checkbox-row">
                            <input type="checkbox" name="webhook_alerts" defaultChecked={prefs.notifications.webhook_alerts} className="mt-1" />
                            <span>Forward security events to configured workspace webhook</span>
                        </label>
                    </>
                )}

                {cat === "voice" && (
                    <>
                        <label className="qdb-checkbox-row">
                            <input type="checkbox" name="enabled" defaultChecked={prefs.voice.enabled} className="mt-1" />
                            <span>Enable Voice Assistant in Extension &amp; Portal</span>
                        </label>
                        <div>
                            <label htmlFor="voice_model" className="qdb-label">Voice Model</label>
                            <select id="voice_model" name="voice_model" defaultValue={prefs.voice.voice_model} className="qdb-select">
                                <option value="alloy-studio">Alloy Studio</option>
                                <option value="echo-calm">Echo Calm</option>
                                <option value="nova-crisp">Nova Crisp</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="input_language" className="qdb-label">Input Language</label>
                            <input id="input_language" name="input_language" defaultValue={prefs.voice.input_language} className="qdb-input" />
                        </div>
                        <div>
                            <label htmlFor="output_language" className="qdb-label">Output Language</label>
                            <input id="output_language" name="output_language" defaultValue={prefs.voice.output_language} className="qdb-input" />
                        </div>
                        <div>
                            <label htmlFor="speech_speed" className="qdb-label">Speech Speed (0.5 - 2.0)</label>
                            <input id="speech_speed" name="speech_speed" type="number" step="0.1" min={0.5} max={2.0} defaultValue={prefs.voice.speech_speed} className="qdb-input" />
                        </div>
                    </>
                )}

                {cat === "personalization" && (
                    <>
                        <div>
                            <label htmlFor="custom_instructions" className="qdb-label">Custom AI Instructions</label>
                            <textarea
                                id="custom_instructions"
                                name="custom_instructions"
                                rows={4}
                                defaultValue={prefs.personalization.custom_instructions}
                                placeholder="Prefer parameterized queries, explicit indexes, and concise explanations."
                                className="qdb-textarea"
                            />
                        </div>
                        <div>
                            <label htmlFor="coding_style" className="qdb-label">SQL / Coding Style</label>
                            <input id="coding_style" name="coding_style" defaultValue={prefs.personalization.coding_style} className="qdb-input" />
                        </div>
                        <div>
                            <label htmlFor="tone" className="qdb-label">Tone</label>
                            <select id="tone" name="tone" defaultValue={prefs.personalization.tone} className="qdb-select">
                                <option value="concise">Concise</option>
                                <option value="detailed">Detailed</option>
                                <option value="executive">Executive</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="verbosity" className="qdb-label">Verbosity</label>
                            <select id="verbosity" name="verbosity" defaultValue={prefs.personalization.verbosity} className="qdb-select">
                                <option value="minimal">Minimal</option>
                                <option value="balanced">Balanced</option>
                                <option value="thorough">Thorough</option>
                            </select>
                        </div>
                    </>
                )}

                {cat === "pets" && (
                    <>
                        <label className="qdb-checkbox-row">
                            <input type="checkbox" name="enabled" defaultChecked={prefs.pets.enabled} className="mt-1" />
                            <span>Show Companion Mascot in Workspace</span>
                        </label>
                        <div>
                            <label htmlFor="companion_theme" className="qdb-label">Companion Theme</label>
                            <select id="companion_theme" name="companion_theme" defaultValue={prefs.pets.companion_theme} className="qdb-select">
                                <option value="mint-byte">Mint Byte</option>
                                <option value="pixel-owl">Pixel Owl</option>
                                <option value="terminal-fox">Terminal Fox</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="animation_speed" className="qdb-label">Animation Speed</label>
                            <select id="animation_speed" name="animation_speed" defaultValue={prefs.pets.animation_speed} className="qdb-select">
                                <option value="normal">Normal</option>
                                <option value="calm">Calm</option>
                            </select>
                        </div>
                    </>
                )}

                {cat === "keyboard" && (
                    <>
                        <div>
                            <label htmlFor="open_palette" className="qdb-label">Open Command Palette</label>
                            <input id="open_palette" name="open_palette" defaultValue={prefs.keyboard.open_palette} className="qdb-input qdb-mono" />
                        </div>
                        <div>
                            <label htmlFor="run_query" className="qdb-label">Run Query</label>
                            <input id="run_query" name="run_query" defaultValue={prefs.keyboard.run_query} className="qdb-input qdb-mono" />
                        </div>
                        <div>
                            <label htmlFor="ai_assist" className="qdb-label">AI Assist</label>
                            <input id="ai_assist" name="ai_assist" defaultValue={prefs.keyboard.ai_assist} className="qdb-input qdb-mono" />
                        </div>
                        <div>
                            <label htmlFor="toggle_sidebar" className="qdb-label">Toggle Sidebar</label>
                            <input id="toggle_sidebar" name="toggle_sidebar" defaultValue={prefs.keyboard.toggle_sidebar} className="qdb-input qdb-mono" />
                        </div>
                    </>
                )}

                <div className="flex gap-3">
                    <button type="submit" className="qdb-btn qdb-btn-primary">
                        Save {meta.title}
                    </button>
                    {cat === "keyboard" && (
                        <button type="submit" name="action" value="reset" className="qdb-btn qdb-btn-secondary">
                            Reset Defaults
                        </button>
                    )}
                </div>
            </form>
        </PortalShell>
    );
}
