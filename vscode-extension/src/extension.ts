import * as vscode from "vscode";
import { ApiClient } from "./api/apiClient";
import { QDB_ENDPOINTS } from "./api/endpoints";
import { AuthService } from "./auth/authService";
import { AuthStorage } from "./auth/authStorage";
import { TokenManager } from "./auth/tokenManager";
import { createAccountCommandHandler } from "./commands/account";
import { createLoginCommandHandler } from "./commands/login";
import { createLogoutCommandHandler } from "./commands/logout";
import { FeatureGuard } from "./features/featureGuard";
import { FEATURE_KEYS } from "./features/featureRegistry";
import { PreferencesSyncService } from "./settings/preferencesSyncService";
import { EntitlementService } from "./subscription/entitlementService";
import { notifyError, notifyInfo } from "./ui/notifications";
import { StatusBarController } from "./ui/statusBar";

export async function activate(context: vscode.ExtensionContext): Promise<void> {
    const authStorage = new AuthStorage(context);
    const apiClient = new ApiClient();
    const tokenManager = new TokenManager(authStorage, apiClient);
    apiClient.setTokenManager(tokenManager);

    const entitlementService = new EntitlementService(apiClient);
    const authService = new AuthService(
        context,
        authStorage,
        tokenManager,
        apiClient,
        entitlementService,
    );
    const preferencesSync = new PreferencesSyncService(apiClient);
    const featureGuard = new FeatureGuard(authService);
    const statusBar = new StatusBarController(authService);

    const heartbeatTimer = setInterval(() => {
        if (authService.getState() === "authenticated" || authService.getState() === "offline") {
            void authService.sendHeartbeat();
        }
    }, 60_000);

    context.subscriptions.push(
        statusBar,
        { dispose: () => clearInterval(heartbeatTimer) },
        authStorage.onSecretsChanged(() => {
            void authService.initialize();
        }),
        vscode.window.registerUriHandler({
            handleUri(uri) {
                if (uri.path === "/auth-complete") {
                    void notifyInfo("QuickDB authentication complete.");
                }
            },
        }),
        vscode.commands.registerCommand("quickdb.login", createLoginCommandHandler(authService)),
        vscode.commands.registerCommand("quickdb.logout", createLogoutCommandHandler(authService)),
        vscode.commands.registerCommand("quickdb.account", createAccountCommandHandler(authService)),
        vscode.commands.registerCommand("quickdb.syncPreferences", async () => {
            try {
                const prefs = await preferencesSync.fetchPreferences();
                await notifyInfo(
                    `Synced QuickDB preferences (theme: ${String(prefs.appearance.theme || "dark")}).`,
                );
            } catch (err) {
                await notifyError(
                    err instanceof Error ? err.message : "Unable to sync preferences.",
                );
            }
        }),
        vscode.commands.registerCommand("quickdb.aiGenerate", async () => {
            const allowed = await featureGuard.assertFeatureAllowed(FEATURE_KEYS.aiGeneration);
            if (!allowed) return;
            const prompt = await vscode.window.showInputBox({
                prompt: "Describe the SQL query you want QuickDB AI to generate",
                placeHolder: "List top 20 active users created this month",
            });
            if (!prompt) return;
            try {
                const res = await apiClient.requestProtected<{ sql: string }>(
                    "POST",
                    QDB_ENDPOINTS.aiGenerate,
                    { prompt, dialect: "mysql" },
                );
                await notifyInfo(`Generated SQL:\n${res.sql}`);
            } catch (err) {
                await notifyError(err instanceof Error ? err.message : "AI generation failed.");
            }
        }),
    );

    // Silent startup session restore (never opens browser automatically)
    await authService.initialize();
}
