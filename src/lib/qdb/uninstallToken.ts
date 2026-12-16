import crypto from "node:crypto";
import { getQdbConfig } from "./config";
import { hmacSha256Hex, timingSafeEqualStr } from "./crypto";

// The extension's uninstall hook runs after the extension is gone, without its
// session tokens (they live in the editor's secret storage). So each lease
// hands the extension a token tied to its device, which it keeps on disk for
// the hook: the hook can then report that device, and only that device, as
// uninstalled. A stolen token can do no more than sign that device out.

function uninstallSecret(): Buffer {
    return crypto
        .createHash("sha256")
        .update(getQdbConfig().cookieSigningSecret)
        .update(":qdb-uninstall-token")
        .digest();
}

export function uninstallTokenFor(deviceId: string): string {
    return hmacSha256Hex(uninstallSecret(), `uninstall:${deviceId}`);
}

export function isUninstallToken(deviceId: string, token: string): boolean {
    return timingSafeEqualStr(uninstallTokenFor(deviceId), token);
}
