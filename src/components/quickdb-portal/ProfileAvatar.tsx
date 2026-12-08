import { initials } from "./format";

export default function ProfileAvatar({
    name,
    avatarUrl,
    size = "default",
}: {
    name: string;
    avatarUrl: string | null;
    size?: "default" | "large";
}) {
    return (
        <span
            className={`qdb-avatar${size === "large" ? " qdb-avatar-lg" : ""}`}
            role="img"
            aria-label={avatarUrl ? `${name || "User"} profile photo` : `${name || "User"} initials`}
        >
            {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- next/image is not used in the portal under its strict CSP.
                <img src={avatarUrl} alt="" referrerPolicy="no-referrer" />
            ) : (
                <span aria-hidden="true">{initials(name)}</span>
            )}
        </span>
    );
}
