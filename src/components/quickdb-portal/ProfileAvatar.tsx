import { initials } from "./format";

/** The member's uploaded photo, else their sign-in provider's picture, else initials. */
export default function ProfileAvatar({
    name,
    avatarUrl,
    size = "default",
}: {
    name: string;
    avatarUrl: string | null;
    size?: "small" | "default" | "large" | "xl";
}) {
    const sizeClass = { small: " qdb-avatar-sm", default: "", large: " qdb-avatar-lg", xl: " qdb-avatar-xl" }[size];
    return (
        <span
            className={`qdb-avatar${sizeClass}`}
            role="img"
            aria-label={avatarUrl ? `${name || "User"} profile photo` : `${name || "User"} initials`}
        >
            {avatarUrl ? (
                <img src={avatarUrl} alt="" referrerPolicy="no-referrer" loading="lazy" decoding="async" />
            ) : (
                <span aria-hidden="true">{initials(name)}</span>
            )}
        </span>
    );
}
