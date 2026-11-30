import crypto from "node:crypto";
import os from "node:os";
import * as vscode from "vscode";
import type { ApiClient } from "../api/apiClient";
import { QDB_ENDPOINTS } from "../api/endpoints";
import type { AuthStorage } from "./authStorage";
import { startLoopbackCallbackServer } from "./callbackServer";

interface AuthorizeResponse {
    authorization_url: string;
    expires_in: number;
}

interface TokenExchangeResponse {
    access_token: string;
    refresh_token: string;
    token_type: string;
    expires_in: number;
    device_id: string;
}

export async function runExtensionLoginFlow(input: {
    apiClient: ApiClient;
    storage: AuthStorage;
    extensionVersion: string;
}): Promise<void> {
    const state = crypto.randomBytes(24).toString("base64url");
    const codeVerifier = crypto.randomBytes(48).toString("base64url");
    const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");

    const callbackServer = await startLoopbackCallbackServer(state);

    try {
        const authInit = await input.apiClient.postPublic<AuthorizeResponse>(
            QDB_ENDPOINTS.extensionAuthorize,
            {
                client_id: "vscode-extension",
                redirect_uri: callbackServer.redirectUri,
                code_challenge: codeChallenge,
                code_challenge_method: "S256",
                state,
            },
        );

        const action = await vscode.window.showInformationMessage(
            `Login link generated (valid for ${authInit.expires_in} seconds, single use only).`,
            "Open in Browser",
            "Copy URL",
        );

        if (action === "Open in Browser") {
            await vscode.env.openExternal(vscode.Uri.parse(authInit.authorization_url));
        } else if (action === "Copy URL") {
            await vscode.env.clipboard.writeText(authInit.authorization_url);
            await vscode.window.showInformationMessage(
                "Login URL copied! Paste it into your preferred browser within 30 seconds.",
            );
        } else {
            callbackServer.close();
            throw new Error("LOGIN_CANCELED");
        }

        const callback = await callbackServer.waitForCallback();
        const deviceFingerprint = await input.storage.getOrCreateInstallFingerprint();

        const exchanged = await input.apiClient.postPublic<TokenExchangeResponse>(
            QDB_ENDPOINTS.oauthToken,
            {
                grant_type: "authorization_code",
                client_id: "vscode-extension",
                code: callback.code,
                redirect_uri: callbackServer.redirectUri,
                code_verifier: codeVerifier,
                device_name: os.hostname() || "VS Code Workstation",
                platform: process.platform,
                extension_version: input.extensionVersion,
                device_fingerprint: deviceFingerprint,
            },
        );

        await input.storage.saveTokens(
            exchanged.access_token,
            exchanged.refresh_token,
            exchanged.device_id,
        );
    } catch (err) {
        callbackServer.close();
        throw err;
    }
}
