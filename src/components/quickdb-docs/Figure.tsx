import Image from "next/image";
import type { CSSProperties } from "react";
import Inline from "./Inline";
import { SHOTS } from "./shots";
import type { Shot } from "./types";

const IMG_BASE = "/images/quickdb-docs";

/**
 * A real QuickDB screenshot with numbered markers drawn over the parts the
 * text refers to, and a matching legend underneath. Marker positions are
 * percentages, so they stay put at every width.
 */
export default function Figure({
    id,
    caption,
    priority = false,
}: {
    id: string;
    caption?: string;
    priority?: boolean;
}) {
    const shot: Shot | undefined = (SHOTS as Record<string, Shot>)[id];
    if (!shot) return null;
    return (
        <figure className="qd-figure">
            <div className="qd-figure-frame">
                <Image
                    src={`${IMG_BASE}/${id}.webp`}
                    alt={shot.alt}
                    width={shot.w}
                    height={shot.h}
                    sizes="(max-width: 900px) 100vw, 52rem"
                    priority={priority}
                    loading={priority ? undefined : "lazy"}
                />
                {shot.marks.map(m => (
                    <span
                        key={m.n}
                        className="qd-marker"
                        style={
                            {
                                "--mx": `${m.x}%`,
                                "--my": `${m.y}%`,
                            } as CSSProperties
                        }
                        aria-hidden="true"
                    >
                        {m.n}
                    </span>
                ))}
            </div>
            {(caption || shot.marks.length > 0) && (
                <figcaption>
                    {caption && (
                        <p className="qd-caption">
                            <Inline text={caption} />
                        </p>
                    )}
                    {shot.marks.length > 0 && (
                        <ol className="qd-legend">
                            {shot.marks.map(m => (
                                <li key={m.n}>
                                    <span
                                        className="qd-marker-inline"
                                        aria-hidden="true"
                                    >
                                        {m.n}
                                    </span>
                                    {m.label}
                                </li>
                            ))}
                        </ol>
                    )}
                </figcaption>
            )}
        </figure>
    );
}
