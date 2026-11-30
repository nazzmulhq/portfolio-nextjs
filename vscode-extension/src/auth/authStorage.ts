import crypto from "node:crypto";
import * as vscode from "vscode";

const ACCESS_TOKEN_KEY = "quickdb.access_token";
const REFRESH_TOKEN_KEY = "quickdb.refresh_token";
const DEVICE_ID_KEY = "quickdb.device_id";
const INSTALL_FP_KEY = "quickdb.install_fingerprint";

export class AuthStorage {
    constructor(private readonly context: vscode.ExtensionContext) {}

    async saveTokens(accessToken: string, refreshToken: string, deviceId?: string): Promise<void> {
        await this.context.secrets.store(ACCESS_TOKEN_KEY, accessToken);
        await this.context.secrets.store(REFRESH_TOKEN_KEY, refreshToken);
        if (deviceId) {
            await this.context.globalState.update(DEVICE_ID_KEY, deviceId);
        }
    }

    async getAccessToken(): Promise<string | undefined> {
        return this.context.secrets.get(ACCESS_TOKEN_KEY);
    }

    async getRefreshToken(): Promise<string | undefined> {
        return this.context.secrets.get(REFRESH_TOKEN_KEY);
    }

    getDeviceId(): string | undefined {
        return this.context.globalState.get<string>(DEVICE_ID_KEY);
    }

    async getOrCreateInstallFingerprint(): Promise<string> {
        const existing = this.context.globalState.get<string>(INSTALL_FP_KEY);
        if (existing) return existing;
        const fresh = crypto.randomUUID();
        await this.context.globalState.update(INSTALL_FP_KEY, fresh);
        return fresh;
    }

    async clearTokens(): Promise<void> {
        await this.context.secrets.delete(ACCESS_TOKEN_KEY);
        await this.context.secrets.delete(REFRESH_TOKEN_KEY);
    }

    onSecretsChanged(listener: (key: string) => void): vscode.Disposable {
        return this.context.secrets.onDidChange(ev => {
            if (ev.key === ACCESS_TOKEN_KEY || ev.key === REFRESH_TOKEN_KEY) {
                listener(ev.key);
            }
        });
    }
}
