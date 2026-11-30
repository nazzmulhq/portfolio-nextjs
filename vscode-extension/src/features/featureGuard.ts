import * as vscode from "vscode";
import { ApiRequestError, NetworkOfflineError } from "../api/interceptors";
import type { AuthService } from "../auth/authService";
import type { FeatureKey } from "./featureRegistry";

const OFFLINE_MESSAGE =
    "You are signed in, but the service is currently unavailable. Connect to the internet to validate your subscription and use paid features.";

export class FeatureGuard {
    constructor(private readonly authService: AuthService) {}

    /**
     * Fail-Closed guard: never permits paid features offline or without live server entitlement verification.
     */
    async assertFeatureAllowed(featureKey: FeatureKey): Promise<boolean> {
        const state = this.authService.getState();

        if (state === "offline") {
            await vscode.window.showWarningMessage(OFFLINE_MESSAGE);
            return false;
        }
        if (state === "unauthenticated" || state === "session_expired") {
            const action = await vscode.window.showWarningMessage(
                "Please sign in to QuickDB to use this feature.",
                "Sign In",
            );
            if (action === "Sign In") {
                await this.authService.login();
            }
            return false;
        }
        if (state === "account_suspended") {
            await vscode.window.showErrorMessage(
                "Your QuickDB account is suspended. Contact your administrator.",
            );
            return false;
        }

        try {
            const fresh = await this.authService.loadEntitlements();
            if (
                fresh.subscription.status !== "active" &&
                fresh.subscription.status !== "trialing"
            ) {
                await vscode.window.showWarningMessage(
                    "Your subscription is not active. Upgrade or renew your plan in the portal.",
                );
                return false;
            }
            const feat = fresh.features[featureKey];
            if (!feat || !feat.enabled) {
                await vscode.window.showWarningMessage(
                    `Feature "${featureKey}" is not enabled on your current plan or was disabled by policy.`,
                );
                return false;
            }
            return true;
        } catch (err) {
            if (err instanceof NetworkOfflineError) {
                await vscode.window.showWarningMessage(OFFLINE_MESSAGE);
                return false;
            }
            if (err instanceof ApiRequestError) {
                await vscode.window.showErrorMessage(err.message);
                return false;
            }
            return false;
        }
    }
}
