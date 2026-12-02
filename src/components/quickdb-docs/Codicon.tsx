const SPRITE = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/quickdb-docs/codicons.svg`;

/** A Codicon from the guide's sprite (the icons QuickDB's Tools view uses). */
export default function Codicon({
    name,
    color,
}: {
    name: string;
    color?: string;
}) {
    return (
        <svg
            className={`qd-ico${color ? ` qd-c-${color}` : ""}`}
            aria-hidden="true"
            focusable="false"
        >
            <use href={`${SPRITE}#${name}`} />
        </svg>
    );
}
