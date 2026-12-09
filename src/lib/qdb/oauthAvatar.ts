export function normalizeOAuthAvatarUrl(value: string | null | undefined): string | null {
    if (!value) return null;

    try {
        const url = new URL(value);
        const hostname = url.hostname.toLowerCase();
        const isGoogleImageHost =
            hostname === "googleusercontent.com" || hostname.endsWith(".googleusercontent.com");
        const isGitHubImageHost = hostname === "avatars.githubusercontent.com";

        if (
            url.protocol !== "https:" ||
            url.username ||
            url.password ||
            url.port ||
            (!isGoogleImageHost && !isGitHubImageHost)
        ) {
            return null;
        }

        return url.href;
    } catch {
        return null;
    }
}
