import { NextRequest } from "next/server";
import { DEFAULT_USER_PREFERENCES } from "@src/lib/qdb/catalog";
import { redirect303 } from "@src/lib/qdb/http";
import { logSecurityEvent } from "@src/lib/qdb/rateLimit";
import { withPortalSessionPost } from "@src/lib/qdb/routers/formHelpers";
import { sanitizeAiPrompt } from "@src/lib/qdb/sanitize";
import {
    type AppPreferenceCategory,
    updateUserPreferenceCategory,
} from "@src/lib/qdb/services/settingsService";

export const dynamic = "force-dynamic";

const ALLOWED_CATEGORIES = new Set<AppPreferenceCategory>([
    "general",
    "appearance",
    "notifications",
    "voice",
    "personalization",
    "pets",
    "keyboard",
]);

function str(v: string | undefined, fallback: string, max = 200): string {
    return (v ?? fallback).trim().slice(0, max);
}

function bool(v: string | undefined): boolean {
    return v === "on" || v === "true";
}

export async function POST(
    req: NextRequest,
    ctx: RouteContext<"/api/quickdb/admin/settings/app/[category]">,
) {
    const { category } = await ctx.params;
    if (!ALLOWED_CATEGORIES.has(category as AppPreferenceCategory)) {
        return redirect303("/quickdb/admin/settings/app/general?error=invalid_category");
    }
    const cat = category as AppPreferenceCategory;

    return withPortalSessionPost(
        req,
        { errorRedirectBase: `/quickdb/admin/settings/app/${cat}` },
        async ({ session, form, ipAddress, userAgent }) => {
            let payload: Record<string, unknown> = {};

            if (cat === "general") {
                payload = {
                    language: str(form.language, "en", 16),
                    timezone: str(form.timezone, "UTC", 64),
                    locale: str(form.locale, "en-US", 24),
                    default_workspace_behavior: str(form.default_workspace_behavior, "restore_last", 40),
                    auto_update_channel: form.auto_update_channel === "insiders" ? "insiders" : "stable",
                };
            } else if (cat === "appearance") {
                payload = {
                    theme: ["dark", "light", "system"].includes(form.theme) ? form.theme : "dark",
                    accent_color: /^#[0-9a-fA-F]{6}$/.test(form.accent_color || "")
                        ? form.accent_color
                        : "#3fdd9f",
                    sidebar_density: form.sidebar_density === "compact" ? "compact" : "comfortable",
                    code_font_size: Math.max(11, Math.min(24, Number(form.code_font_size || 14))),
                };
            } else if (cat === "notifications") {
                payload = {
                    email_security_alerts: bool(form.email_security_alerts),
                    email_billing_alerts: bool(form.email_billing_alerts),
                    in_app_alerts: bool(form.in_app_alerts),
                    product_announcements: bool(form.product_announcements),
                    webhook_alerts: bool(form.webhook_alerts),
                };
            } else if (cat === "voice") {
                payload = {
                    enabled: bool(form.enabled),
                    voice_model: str(form.voice_model, "alloy-studio", 40),
                    input_language: str(form.input_language, "en-US", 24),
                    output_language: str(form.output_language, "en-US", 24),
                    speech_speed: Math.max(0.5, Math.min(2.0, Number(form.speech_speed || 1.0))),
                };
            } else if (cat === "personalization") {
                const sanitized = sanitizeAiPrompt("ok", form.custom_instructions || "");
                if (sanitized.flaggedInjection) {
                    await logSecurityEvent({
                        eventType: "PROMPT_INJECTION_ATTEMPT",
                        severity: "high",
                        userId: session.user.id,
                        ipAddress,
                        userAgent,
                        requestPath: req.nextUrl.pathname,
                    });
                    return redirect303(
                        "/quickdb/admin/settings/app/personalization?error=disallowed_instructions",
                    );
                }
                payload = {
                    custom_instructions: sanitized.cleanSystemInstructions,
                    coding_style: str(form.coding_style, "clean-typed", 40),
                    tone: str(form.tone, "concise", 32),
                    verbosity: str(form.verbosity, "balanced", 32),
                };
            } else if (cat === "pets") {
                payload = {
                    enabled: bool(form.enabled),
                    companion_theme: str(form.companion_theme, "mint-byte", 40),
                    animation_speed: form.animation_speed === "calm" ? "calm" : "normal",
                };
            } else if (cat === "keyboard") {
                if (form.action === "reset") {
                    payload = DEFAULT_USER_PREFERENCES.keyboard;
                } else {
                    payload = {
                        open_palette: str(form.open_palette, "Ctrl+Shift+Q", 40),
                        run_query: str(form.run_query, "Ctrl+Enter", 40),
                        ai_assist: str(form.ai_assist, "Ctrl+Shift+A", 40),
                        toggle_sidebar: str(form.toggle_sidebar, "Ctrl+B", 40),
                    };
                }
            }

            await updateUserPreferenceCategory(session.user.id, cat, payload);
            return redirect303(`/quickdb/admin/settings/app/${cat}?ok=saved`);
        },
    );
}
