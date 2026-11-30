type LogLevel = "info" | "warn" | "error";

const REDACTED_KEYS = new Set([
    "password",
    "secret",
    "token",
    "access_token",
    "refresh_token",
    "code_verifier",
    "csrf_token",
    "authorization",
    "cookie",
    "set-cookie",
    "stripe-signature",
    "smtp_password",
    "totp_secret",
    "secret_encrypted",
    "client_secret",
    "api_key",
    "magic_link",
    "launch_token",
]);

function shouldRedactKey(key: string): boolean {
    const lower = key.toLowerCase();
    if (REDACTED_KEYS.has(lower)) return true;
    return (
        lower.includes("secret") ||
        lower.includes("password") ||
        lower.includes("token") ||
        lower.includes("private_key")
    );
}

export function redactSensitiveData(value: unknown, depth = 0): unknown {
    if (depth > 6) return "[MAX_DEPTH]";
    if (value === null || value === undefined) return value;
    if (typeof value === "string") {
        if (value.startsWith("Bearer ")) return "Bearer [REDACTED]";
        if (value.length > 512) return `${value.slice(0, 512)}...`;
        return value;
    }
    if (Array.isArray(value)) {
        return value.map(item => redactSensitiveData(item, depth + 1));
    }
    if (typeof value === "object") {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
            if (shouldRedactKey(k)) {
                out[k] = "[REDACTED]";
            } else {
                out[k] = redactSensitiveData(v, depth + 1);
            }
        }
        return out;
    }
    return value;
}

function writeLog(level: LogLevel, event: string, meta?: Record<string, unknown>): void {
    const entry = {
        ts: new Date().toISOString(),
        level,
        service: "quickdb-platform",
        event,
        ...(meta ? { meta: redactSensitiveData(meta) } : {}),
    };
    const line = `${JSON.stringify(entry)}\n`;
    if (level === "error") {
        process.stderr.write(line);
    } else {
        process.stdout.write(line);
    }
}

export const qdbLogger = {
    info: (event: string, meta?: Record<string, unknown>) => writeLog("info", event, meta),
    warn: (event: string, meta?: Record<string, unknown>) => writeLog("warn", event, meta),
    error: (event: string, meta?: Record<string, unknown>) => writeLog("error", event, meta),
};
