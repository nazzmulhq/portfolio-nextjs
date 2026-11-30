import * as vscode from "vscode";
import type { AuthService } from "../auth/authService";

export function createAccountCommandHandler(authService: AuthService) {
    return async () => {
        const state = authService.getState();
        const user = authService.getCurrentUser();
        const ent = authService.getEntitlements();

        if (state !== "authenticated" || !user) {
            const action = await vscode.window.showInformationMessage(
                `QuickDB status: ${state}.`,
                "Sign In",
            );
            if (action === "Sign In") {
                await authService.login();
            }
            return;
        }

        const planLabel = ent
            ? `${ent.subscription.planName} (${ent.subscription.status})`
            : "Unknown";
        const action = await vscode.window.showInformationMessage(
            `Signed in as ${user.name || user.email} (${user.designation || "Member"}) · Plan: ${planLabel}`,
            "Open Portal",
            "Sign Out",
        );

        if (action === "Open Portal") {
            const apiUrl =
                vscode.workspace.getConfiguration("quickdb").get<string>("apiBaseUrl") ||
                "http://localhost:3000/api/quickdb";
            const origin = new URL(apiUrl).origin;
            await vscode.env.openExternal(vscode.Uri.parse(`${origin}/quickdb/dashboard`));
        } else if (action === "Sign Out") {
            await authService.logout();
        }
    };
}
