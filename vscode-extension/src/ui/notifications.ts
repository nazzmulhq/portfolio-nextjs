import * as vscode from "vscode";

export function notifyInfo(message: string): PromiseLike<string | undefined> {
    return vscode.window.showInformationMessage(message);
}

export function notifyError(message: string): PromiseLike<string | undefined> {
    return vscode.window.showErrorMessage(message);
}
