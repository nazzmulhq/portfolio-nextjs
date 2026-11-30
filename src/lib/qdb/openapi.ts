import { QDB_OAUTH_STATE_COOKIE_NAME } from "./csrf";

export const quickdbOpenApi = {
    openapi: "3.0.3",
    info: {
        title: "QuickDB Authentication API",
        version: "1.0.0",
        description: "OAuth sign-in endpoints used by the QuickDB web and VS Code clients.",
    },
    paths: {
        "/api/quickdb/auth/github": {
            get: {
                tags: ["GitHub OAuth"],
                summary: "Start GitHub sign-in",
                description:
                    "Starts the GitHub OAuth flow and redirects the browser to GitHub. The server stores the OAuth state in a short-lived, secure, HttpOnly cookie. Open this endpoint in a browser; Swagger's Try it out cannot complete a browser redirect flow.",
                responses: {
                    "303": {
                        description: "Redirect to GitHub authorization.",
                        headers: {
                            Location: {
                                description: "GitHub authorization URL.",
                                schema: { type: "string", format: "uri" },
                            },
                            "Set-Cookie": {
                                description: "Short-lived OAuth state cookie.",
                                schema: { type: "string" },
                            },
                        },
                    },
                },
            },
        },
        "/api/quickdb/auth/github/callback": {
            get: {
                tags: ["GitHub OAuth"],
                summary: "Complete GitHub sign-in",
                description:
                    "GitHub redirects the browser here after authorization. The code and state must match the OAuth state cookie created by the start endpoint. Register this URL as the GitHub OAuth app callback URL.",
                security: [{ OAuthStateCookie: [] }],
                parameters: [
                    {
                        name: "code",
                        in: "query",
                        required: true,
                        description: "Authorization code returned by GitHub.",
                        schema: { type: "string" },
                    },
                    {
                        name: "state",
                        in: "query",
                        required: true,
                        description: "OAuth state returned by GitHub.",
                        schema: { type: "string" },
                    },
                ],
                responses: {
                    "303": {
                        description:
                            "Redirect to the signed-in page, or to the login page with an OAuth error.",
                        headers: {
                            Location: {
                                description: "Post-authentication redirect URL.",
                                schema: { type: "string", format: "uri-reference" },
                            },
                            "Set-Cookie": {
                                description: "Clears the short-lived OAuth state cookie.",
                                schema: { type: "string" },
                            },
                        },
                    },
                    "500": {
                        description: "Authentication service is unavailable.",
                    },
                },
            },
        },
    },
    components: {
        securitySchemes: {
            OAuthStateCookie: {
                type: "apiKey",
                in: "cookie",
                name: QDB_OAUTH_STATE_COOKIE_NAME,
                description:
                    "Short-lived, HttpOnly state cookie set by the GitHub sign-in start endpoint.",
            },
        },
    },
} as const;
