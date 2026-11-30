import * as vscode from "vscode";
import { ApiRequestError, assertSecureBaseUrl, NetworkOfflineError } from "./interceptors";
import type { TokenManager } from "../auth/tokenManager";

export class ApiClient {
    private tokenManager?: TokenManager;

    setTokenManager(manager: TokenManager): void {
        this.tokenManager = manager;
    }

    getBaseUrl(): string {
        const configured =
            vscode.workspace.getConfiguration("quickdb").get<string>("apiBaseUrl") ||
            "http://localhost:3000/api/quickdb";
        return assertSecureBaseUrl(configured);
    }

    async postPublic<T>(path: string, body: unknown): Promise<T> {
        const url = `${this.getBaseUrl()}${path}`;
        let res: Response;
        try {
            res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
        } catch (err) {
            throw new NetworkOfflineError(
                err instanceof Error ? err.message : "Network connection failed",
            );
        }

        const data = (await res.json().catch(() => ({}))) as {
            error?: { code?: string; message?: string };
        } & T;

        if (!res.ok) {
            throw new ApiRequestError(
                res.status,
                data.error?.code || "REQUEST_FAILED",
                data.error?.message || `HTTP ${res.status}`,
            );
        }
        return data;
    }

    async requestProtected<T>(
        method: "GET" | "POST" | "PUT",
        path: string,
        body?: unknown,
        retryOn401 = true,
    ): Promise<T> {
        if (!this.tokenManager) {
            throw new Error("TokenManager not initialized.");
        }

        const accessToken = await this.tokenManager.getValidAccessToken();
        const url = `${this.getBaseUrl()}${path}`;

        let res: Response;
        try {
            res = await fetch(url, {
                method,
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
                },
                body: body !== undefined ? JSON.stringify(body) : undefined,
            });
        } catch (err) {
            throw new NetworkOfflineError(
                err instanceof Error ? err.message : "Network connection failed",
            );
        }

        if (res.status === 401 && retryOn401) {
            // 401 invalid_token: single-flight refresh once and replay original request
            await this.tokenManager.forceRefreshAccessToken();
            return this.requestProtected<T>(method, path, body, false);
        }

        const data = (await res.json().catch(() => ({}))) as {
            error?: { code?: string; message?: string };
        } & T;

        if (!res.ok) {
            // 403 forbidden never triggers refresh; it indicates plan, suspension, or feature policy denial
            throw new ApiRequestError(
                res.status,
                data.error?.code || "REQUEST_FAILED",
                data.error?.message || `HTTP ${res.status}`,
            );
        }

        return data;
    }
}
