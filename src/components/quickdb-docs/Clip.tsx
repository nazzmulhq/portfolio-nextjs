import Inline from "./Inline";
import { CLIPS } from "./clips";
import type { Clip as ClipMeta } from "./types";

const CLIP_BASE = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/quickdb-docs/clips`;

/** Width of the "-sm" copy each clip also has, for small placements. */
const SMALL_W = 800;

/**
 * A short screen recording of QuickDB, played like a GIF (an animated WebP:
 * a fraction of a GIF's size, in full colour). Readers who ask for reduced
 * motion get its last frame as a still picture instead. The browser picks the
 * full-size or the 800 px copy from `sizes`.
 */
export default function Clip({
    id,
    caption,
    priority = false,
    bare = false,
    sizes = "(max-width: 900px) 100vw, 52rem",
}: {
    id: string;
    caption?: string;
    priority?: boolean;
    /** Just the framed picture, for cards that bring their own text. */
    bare?: boolean;
    /** How wide the clip is shown, as for <img sizes>. */
    sizes?: string;
}) {
    const clip: ClipMeta | undefined = (CLIPS as Record<string, ClipMeta>)[id];
    if (!clip) return null;
    const picture = (
        <div className="qd-figure-frame qd-clip-frame">
            <picture>
                <source
                    media="(prefers-reduced-motion: reduce)"
                    srcSet={`${CLIP_BASE}/${id}-still.webp`}
                />
                {/* A plain <img>: next/image can't sit in a <picture> whose source swaps in the still for reduced motion. */}
                <img
                    src={`${CLIP_BASE}/${id}.webp`}
                    srcSet={`${CLIP_BASE}/${id}-sm.webp ${SMALL_W}w, ${CLIP_BASE}/${id}.webp ${clip.w}w`}
                    sizes={sizes}
                    alt={clip.alt}
                    width={clip.w}
                    height={clip.h}
                    loading={priority ? "eager" : "lazy"}
                    fetchPriority={priority ? "high" : undefined}
                    decoding="async"
                />
            </picture>
        </div>
    );
    if (bare) return picture;
    return (
        <figure className="qd-figure qd-clip">
            {picture}
            {caption && (
                <figcaption>
                    <p className="qd-caption">
                        <Inline text={caption} />
                    </p>
                </figcaption>
            )}
        </figure>
    );
}
