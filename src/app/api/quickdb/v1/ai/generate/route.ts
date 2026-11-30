import { NextRequest } from "next/server";
import { apiError, apiJson, parseJsonBody } from "@src/lib/qdb/http";
import { extractClientIp } from "@src/lib/qdb/rateLimit";
import { withExtensionAuth } from "@src/lib/qdb/routers/apiHelpers";
import { aiGenerateSchema } from "@src/lib/qdb/sanitize";
import { generateProtectedAiSql } from "@src/lib/qdb/services/aiService";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
    return withExtensionAuth(req, async ctx => {
        const raw = await parseJsonBody(req);
        const parsed = aiGenerateSchema.safeParse(raw);
        if (!parsed.success) {
            return apiError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid AI prompt.");
        }

        const result = await generateProtectedAiSql({
            userId: ctx.user.id,
            prompt: parsed.data.prompt,
            contextSnippet: parsed.data.context_snippet,
            dialect: parsed.data.dialect,
            ipAddress: extractClientIp(req),
            userAgent: req.headers.get("user-agent") || "",
        });

        if (!result.ok) {
            return apiError(result.status, result.code, result.message);
        }

        return apiJson({
            dialect: result.dialect,
            sql: result.sql,
            explanation: result.explanation,
            conversation_id: result.conversationId,
            remaining_daily_quota: result.remainingDailyQuota,
        });
    });
}
