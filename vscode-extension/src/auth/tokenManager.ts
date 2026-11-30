import { ApiRequestError } from "../api/interceptors";
import { QDB_ENDPOINTS } from "../api/endpoints";
import type { ApiClient } from "../api/apiClient";
import type { AuthStorage } from "./authStorage";

interface RefreshResponse {
    access_token: string;
    refresh_token: string;
    token_type: string;
    expires_in: number;
    device_id: string;
}

export class TokenManager {
    private refreshPromise?: Promise<string>;

    constructor(
        private readonly storage: AuthStorage,
        private readonly apiClient: ApiClient,
    ) {}

    async getValidAccessToken(): Promise<string> {
        const token = await this.storage.getAccessToken();
        if (token && !this.isExpiringSoon(token)) {
            return token;
        }
        return this.forceRefreshAccessToken();
    }

    async forceRefreshAccessToken(): Promise<string> {
        if (!this.refreshPromise) {
            this.refreshPromise = this.executeSingleFlightRefresh().finally(() => {
                this.refreshPromise = undefined;
            });
        }
        return this.refreshPromise;
    }

    private async executeSingleFlightRefresh(): Promise<string> {
        const refreshToken = await this.storage.getRefreshToken();
        if (!refreshToken) {
            throw new ApiRequestError(401, "LOGIN_REQUIRED", "No refresh token available.");
        }

        const deviceId = this.storage.getDeviceId();

        try {
            const data = await this.apiClient.postPublic<RefreshResponse>(
                QDB_ENDPOINTS.authRefresh,
                {
                    refresh_token: refreshToken,
                    ...(deviceId ? { device_id: deviceId } : {}),
                },
            );
            await this.storage.saveTokens(data.access_token, data.refresh_token, data.device_id);
            return data.access_token;
        } catch (err) {
            if (err instanceof ApiRequestError) {
                // Multi-window race grace: wait 250ms and re-read newly rotated token from SecretStorage
                if (err.status === 409 && err.code === "refresh_raced") {
                    await new Promise(resolve => setTimeout(resolve, 250));
                    const latestAccess = await this.storage.getAccessToken();
                    if (latestAccess && !this.isExpiringSoon(latestAccess)) {
                        return latestAccess;
                    }
                }
                if (err.status === 401 || err.code === "DEVICE_REVOKED" || err.code === "TOKEN_REVOKED") {
                    await this.storage.clearTokens();
                }
            }
            // NetworkOfflineError preserves refresh_token in SecretStorage
            throw err;
        }
    }

    private isExpiringSoon(jwtToken: string): boolean {
        try {
            const parts = jwtToken.split(".");
            if (parts.length !== 3) return true;
            const payloadJson = Buffer.from(parts[1], "base64url").toString("utf8");
            const payload = JSON.parse(payloadJson) as { exp?: number };
            if (typeof payload.exp !== "number") return true;
            const nowSec = Math.floor(Date.now() / 1000);
            return payload.exp - nowSec < 60;
        } catch {
            return true;
        }
    }
}
