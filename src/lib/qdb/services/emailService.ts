import nodemailer from "nodemailer";
import { getQdbConfig } from "../config";
import { qdbLogger } from "../logger";
import { kvSetEx } from "../redis";
import { escapeHtml } from "../sanitize";

export async function sendMagicLoginEmail(input: {
    email: string;
    magicUrl: string;
    isExtensionFlow: boolean;
}): Promise<{ devPreviewKey?: string }> {
    const cfg = getQdbConfig();
    const subject = "Sign in to QuickDB (One-Time Login Link)";
    const safeUrl = escapeHtml(input.magicUrl);
    const contextLabel = input.isExtensionFlow
        ? "VS Code Extension & Web Portal"
        : "QuickDB Account Portal";

    const html = `<!doctype html>
<html lang="en">
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#090b12; color:#e6ecf5; padding:32px;">
    <div style="max-width:520px; margin:0 auto; background:#10141f; border:1px solid #1e2638; border-radius:12px; padding:28px;">
      <h2 style="margin:0 0 12px; color:#3fdd9f;">QuickDB Passwordless Sign-In</h2>
      <p style="margin:0 0 16px; color:#9aa7bd; font-size:14px;">
        Use the single-use button below to sign in to your <strong>${escapeHtml(contextLabel)}</strong>.
        This link expires in 15 minutes and works only once.
      </p>
      <p style="margin:24px 0;">
        <a href="${safeUrl}" style="display:inline-block; background:#3fdd9f; color:#03130d; font-weight:700; padding:12px 20px; border-radius:8px; text-decoration:none;">
          Sign in to QuickDB
        </a>
      </p>
      <p style="margin:0; font-size:12px; color:#6b778d;">
        If you did not request this email, you can safely ignore it.
      </p>
    </div>
  </body>
</html>`;

    const text = `Sign in to QuickDB (${contextLabel}): ${input.magicUrl}\nExpires in 15 minutes. Single-use only.`;

    if (cfg.emailProvider === "resend" && cfg.resendApiKey) {
        const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${cfg.resendApiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                from: cfg.emailFrom,
                to: [input.email],
                subject,
                html,
                text,
            }),
        });
        if (!res.ok) {
            throw new Error(`Resend email delivery failed (${res.status})`);
        }
        return {};
    }

    if (cfg.emailProvider === "smtp" && cfg.smtpHost) {
        const transporter = nodemailer.createTransport({
            host: cfg.smtpHost,
            port: cfg.smtpPort,
            secure: cfg.smtpPort === 465,
            auth: cfg.smtpUser
                ? {
                      user: cfg.smtpUser,
                      pass: cfg.smtpPassword,
                  }
                : undefined,
        });
        await transporter.sendMail({
            from: cfg.emailFrom,
            to: input.email,
            subject,
            text,
            html,
        });
        return {};
    }

    // Console / dev mode: log only in non-production and store short preview key for /quickdb/check-email
    qdbLogger.info("dev_magic_link_generated", {
        email: input.email,
        isExtensionFlow: input.isExtensionFlow,
    });
    if (!cfg.isProd) {
        const previewKey = `dev_magic_preview:${Date.now()}`;
        await kvSetEx(previewKey, JSON.stringify({ email: input.email, url: input.magicUrl }), 300);
        process.stdout.write(`[QuickDB Dev Magic Link] ${input.email} -> ${input.magicUrl}\n`);
        return { devPreviewKey: previewKey };
    }

    return {};
}
