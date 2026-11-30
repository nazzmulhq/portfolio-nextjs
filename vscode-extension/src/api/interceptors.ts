export class ApiRequestError extends Error {
    constructor(
        public readonly status: number,
        public readonly code: string,
        message: string,
    ) {
        super(message);
    }
}

export class NetworkOfflineError extends Error {
    constructor(message = "Network unavailable") {
        super(message);
    }
}

export function isLocalDevOrigin(url: URL): boolean {
    return (
        url.protocol === "http:" &&
        (url.hostname === "127.0.0.1" || url.hostname === "localhost")
    );
}

export function assertSecureBaseUrl(rawUrl: string): string {
    const cleaned = rawUrl.trim().replace(/\/+$/, "");
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "https:" && !isLocalDevOrigin(parsed)) {
        throw new Error("QuickDB API base URL must use HTTPS outside local development.");
    }
    return cleaned;
}
