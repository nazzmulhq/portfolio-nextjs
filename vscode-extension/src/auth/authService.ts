import * as vscode from "vscode";
import type { ApiClient } from "../api/apiClient";
import { QDB_ENDPOINTS } from "../api/endpoints";
import { ApiRequestError, NetworkOfflineError } from "../api/interceptors";
import type { EntitlementService, ExtensionEntitlementsDto } from "../subscription/entitlementService";
import type { AuthState, AuthStateListener } from "./authState";
import type { AuthStorage } from "./authStorage";
import { runExtensionLoginFlow } from "./loginFlow";
import type { TokenManager } from "./tokenManager";

export interface CurrentUserDto {
    id: string;
    email: string;
    name: string | null;
    designation: string | null;
    onboarding_completed: boolean;
    roles: string[];
}

export class AuthService {
    private state: AuthState = "initializing";
    private currentUser: CurrentUserDto | null = null;
    private readonly listeners = new Set<AuthStateListener>();

    constructor(
        private readonly context: vscode.ExtensionContext,
        private readonly storage: AuthStorage,
        private readonly tokenManager: TokenManager,
        private readonly apiClient: ApiClient,
        private readonly entitlementService: EntitlementService,
    ) {}

    onDidChangeState(listener: AuthStateListener): vscode.Disposable {
        this.listeners.add(listener);
        return { dispose: () => this.listeners.delete(listener) };
    }

    getState(): AuthState {
        return this.state;
    }

    getCurrentUser(): CurrentUserDto | null {
        return this.currentUser;
    }

    getEntitlements(): ExtensionEntitlementsDto | null {
        return this.entitlementService.getCached();
    }

    private setState(next: AuthState): void {
        this.state = next;
        for (const listener of this.listeners) {
            listener(next);
        }
    }

    /**
     * Startup auth check — NEVER opens browser automatically.
     */
    async initialize(): Promise<void> {
        this.setState("checking");
        const refreshToken = await this.storage.getRefreshToken();
        if (!refreshToken) {
            this.currentUser = null;
            this.entitlementService.clear();
            this.setState("unauthenticated");
            return;
        }

        try {
            await this.tokenManager.forceRefreshAccessToken();
            await this.loadCurrentUser();
            const ent = await this.loadEntitlements();
            if (ent.subscription.status !== "active" && ent.subscription.status !== "trialing") {
                this.setState("subscription_expired");
                return;
            }
            this.setState("authenticated");
        } catch (err) {
            this.classifyErrorState(err);
        }
    }

    async login(): Promise<void> {
        this.setState("checking");
        const extVersion = this.context.extension.packageJSON.version || "1.3.0";
        try {
            await runExtensionLoginFlow({
                apiClient: this.apiClient,
                storage: this.storage,
                extensionVersion: extVersion,
            });
            await this.loadCurrentUser();
            await this.loadEntitlements();
            this.setState("authenticated");
            await vscode.window.showInformationMessage(
                `Signed in to QuickDB as ${this.currentUser?.email || "user"}.`,
            );
        } catch (err) {
            if (err instanceof Error && err.message === "LOGIN_CANCELED") {
                this.setState(this.currentUser ? "authenticated" : "unauthenticated");
                return;
            }
            this.classifyErrorState(err);
            await vscode.window.showErrorMessage(
                err instanceof Error ? err.message : "QuickDB login failed.",
            );
        }
    }

    async logout(): Promise<void> {
        try {
            await this.apiClient.requestProtected("POST", QDB_ENDPOINTS.authLogout);
        } catch {
            // Proceed to wipe local SecretStorage even if network/token already invalidated
        }
        await this.storage.clearTokens();
        this.currentUser = null;
        this.entitlementService.clear();
        this.setState("unauthenticated");
    }

    async loadCurrentUser(): Promise<CurrentUserDto> {
        this.currentUser = await this.apiClient.requestProtected<CurrentUserDto>(
            "GET",
            QDB_ENDPOINTS.authMe,
        );
        return this.currentUser;
    }

    async loadEntitlements(): Promise<ExtensionEntitlementsDto> {
        return this.entitlementService.refresh();
    }

    async sendHeartbeat(): Promise<void> {
        try {
            await this.apiClient.requestProtected("POST", QDB_ENDPOINTS.extensionHeartbeat, {});
            if (this.state === "offline") {
                await this.initialize();
            }
        } catch (err) {
            this.classifyErrorState(err);
        }
    }

    private classifyErrorState(err: unknown): void {
        if (err instanceof NetworkOfflineError) {
            // Preserve SecretStorage refresh token; fail closed on paid features
            this.setState("offline");
            return;
        }
        if (err instanceof ApiRequestError) {
            if (err.code === "ACCOUNT_SUSPENDED") {
                this.setState("account_suspended");
                return;
            }
            if (err.code === "SUBSCRIPTION_REQUIRED") {
                this.setState("subscription_expired");
                return;
            }
            if (err.status === 401 || err.code === "DEVICE_REVOKED" || err.code === "SESSION_REVOKED") {
                this.setState("session_expired");
                return;
            }
            this.setState("feature_denied");
            return;
        }
        this.setState("unauthenticated");
    }
}
