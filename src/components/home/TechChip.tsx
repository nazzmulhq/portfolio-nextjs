import { CSSProperties, FC } from "react";
import { iconFor } from "./techIcons";

/** Brand mark for a technology, or nothing when no mark exists. */
export const TechGlyph: FC<{ name: string; className?: string }> = ({
    name,
    className,
}) => {
    const icon = iconFor(name);
    if (!icon) return null;

    return (
        <svg
            aria-hidden
            className={className}
            fill={icon.stroke ? "none" : "currentColor"}
            stroke={icon.stroke ? "currentColor" : undefined}
            strokeLinecap={icon.stroke ? "round" : undefined}
            strokeLinejoin={icon.stroke ? "round" : undefined}
            strokeWidth={icon.stroke ? 1.6 : undefined}
            viewBox="0 0 24 24"
        >
            {icon.paths.map(d => (
                <path d={d} key={d} />
            ))}
        </svg>
    );
};

/** `--brand` lets CSS colour the mark on hover without a style per chip. */
export const brandStyle = (name: string): CSSProperties | undefined => {
    const hex = iconFor(name)?.hex;
    return hex ? ({ "--brand": hex } as CSSProperties) : undefined;
};

const TechChip: FC<{ name: string; size?: "sm" | "md" }> = ({
    name,
    size = "md",
}) => (
    <span
        className={`tech-chip${size === "sm" ? " tech-chip--sm" : ""}`}
        style={brandStyle(name)}
    >
        <TechGlyph name={name} />
        {name}
    </span>
);

export default TechChip;
