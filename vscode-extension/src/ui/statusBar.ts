import * as vscode from "vscode";
import type { AuthService } from "../auth/authService";
import type { AuthState } from "../auth/authState";

export class StatusBarController implements vscode.Disposable {
    private readonly item: vscode.StatusBarItem;
    private readonly sub: vscode.Disposable;

    constructor(private readonly authService: AuthService) {
        this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
        this.sub = this.authService.onDidChangeState(state => this.render(state));
        this.render(this.authService.getState());
        this.item.show();
    }

    private render(state: AuthState): void {
        if (state === "authenticated") {
            const user = this.authService.getCurrentUser();
            const ent = this.authService.getEntitlements();
            const plan = ent?.subscription.planName || "Free";
            this.item.text = `$(check) QuickDB: ${user?.name || user?.email || "Signed In"} (${plan})`;
            this.item.command = "quickdb.account";
            this.item.tooltip = "Manage QuickDB account & subscription";
            return;
        }
        if (state === "offline") {
            this.item.text = "$(cloud-offline) QuickDB: Offline (Paid Locked)";
            this.item.command = "quickdb.account";
            this.item.tooltip = "Offline fail-closed mode: paid features disabled";
            return;
        }
        if (state === "checking" || state === "initializing" || state === "refreshing") {
            this.item.text = "$(sync~spin) QuickDB: Connecting...";
            this.item.command = "quickdb.account";
            return;
        }
        this.item.text = "$(account) QuickDB: Sign In";
        this.item.command = "quickdb.login";
        this.item.tooltip = "Click to sign in to QuickDB";
    }

    dispose(): void {
        this.sub.dispose();
        this.item.dispose();
    }
}
