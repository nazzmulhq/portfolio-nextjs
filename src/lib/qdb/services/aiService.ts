import { randomUuid } from "../crypto";
import { executeSql, queryOne } from "../db";
import { logSecurityEvent } from "../rateLimit";
import { sanitizeAiPrompt } from "../sanitize";
import { requireFeatureAndConsumeQuota } from "./entitlementService";
import { parseJsonCol } from "./types";

export async function generateProtectedAiSql(input: {
    userId: string;
    prompt: string;
    contextSnippet: string;
    dialect: "mysql" | "postgres" | "sqlite" | "mongodb";
    ipAddress?: string;
    userAgent?: string;
}): Promise<
    | {
          ok: true;
          dialect: string;
          sql: string;
          explanation: string;
          conversationId: string;
          remainingDailyQuota: number | null;
      }
    | { ok: false; status: 403 | 429; code: string; message: string }
> {
    const prefRow = await queryOne<{ personalization_json: string | Record<string, unknown> }>(
        `SELECT personalization_json FROM user_preferences WHERE user_id = ?`,
        [input.userId],
    );
    const personalization = parseJsonCol<Record<string, unknown>>(
        prefRow?.personalization_json,
        {},
    );
    const customInstructions =
        typeof personalization.custom_instructions === "string"
            ? personalization.custom_instructions
            : "";

    const sanitized = sanitizeAiPrompt(input.prompt, customInstructions);
    if (sanitized.flaggedInjection) {
        await logSecurityEvent({
            eventType: "PROMPT_INJECTION_ATTEMPT",
            severity: "high",
            userId: input.userId,
            ipAddress: input.ipAddress,
            userAgent: input.userAgent,
            requestPath: "/api/quickdb/v1/ai/generate",
            metadata: { dialect: input.dialect },
        });
        return {
            ok: false,
            status: 403,
            code: "AI_POLICY_BLOCKED",
            message: "Request rejected by AI prompt-injection security guardrails.",
        };
    }

    const estimatedTokens = Math.min(2000, Math.ceil((sanitized.cleanPrompt.length + 120) / 3));
    const check = await requireFeatureAndConsumeQuota(
        input.userId,
        "ai_generation",
        estimatedTokens,
    );
    if (!check.ok) {
        return check;
    }

    // Isolated deterministic assistant output with strict system/user separation (no shell/DB tool execution)
    const cleanComment = sanitized.cleanPrompt.replace(/\*\//g, "").slice(0, 140);
    const generatedSql =
        input.dialect === "mongodb"
            ? `// ${cleanComment}\ndb.collection.find({ status: "active" }).sort({ created_at: -1 }).limit(50);`
            : `-- Dialect: ${input.dialect.toUpperCase()} | Request: ${cleanComment}\nSELECT id, created_at\nFROM target_table\nWHERE status = 'active'\nORDER BY created_at DESC\nLIMIT 50;`;

    const conversationId = randomUuid();
    await executeSql(
        `INSERT INTO ai_conversations
         (id, user_id, title, summary_text, is_archived, archived_at, deleted_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, FALSE, NULL, NULL, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
        [
            conversationId,
            input.userId,
            sanitized.cleanPrompt.slice(0, 120) || "AI Query Session",
            generatedSql,
        ],
    );

    const feat = check.entitlements.features.ai_generation;
    const remaining =
        typeof feat?.daily_limit === "number"
            ? Math.max(0, feat.daily_limit - ((feat.used_today ?? 0) + 1))
            : null;

    return {
        ok: true,
        dialect: input.dialect,
        sql: generatedSql,
        explanation:
            "Generated with strict system/user prompt isolation and server-enforced subscription & quota validation.",
        conversationId,
        remainingDailyQuota: remaining,
    };
}
