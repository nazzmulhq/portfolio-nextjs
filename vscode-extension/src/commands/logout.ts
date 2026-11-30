import * as vscode from "vscode";
import type { AuthService } from "../auth/authService";

export function createLogoutCommandHandler(authService: AuthService) {
    return async () => {
        await authService.logout();
        await vscode.window.showInformationMessage("Signed out of QuickDB.");
    };
}
