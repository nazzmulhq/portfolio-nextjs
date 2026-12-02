/**
 * Content model for the QuickDB user guide (/quickdb).
 *
 * Pages are plain data so every route stays a statically generated Server
 * Component. Text fields accept a small inline markup, rendered by Inline.tsx:
 *   **bold**   `code`   [[Ctrl+Enter]] (a key)   [label](/href)   {{2}} (marker 2 of the nearest screenshot)
 */

export interface Mark {
    /** Number shown on the screenshot and in its legend. */
    n: number;
    /** Position as a percentage of the image width / height. */
    x: number;
    y: number;
    label: string;
}

export interface Shot {
    w: number;
    h: number;
    alt: string;
    marks: Mark[];
}

/** A screen recording of QuickDB, shown as an animated WebP (clips.ts). */
export interface Clip {
    w: number;
    h: number;
    /** Length in seconds, the held last frame included. */
    seconds: number;
    /** Has an 800 px "-sm" copy (the docs home's tour cards use it). */
    sm?: boolean;
    alt: string;
}

export interface Step {
    title: string;
    body?: string;
    list?: string[];
    /** A screenshot (id from shots.ts) shown under the step. */
    shot?: string;
    caption?: string;
}

export type Block =
    | { t: "p"; text: string }
    | { t: "h2"; text: string; id?: string }
    | { t: "h3"; text: string; id?: string }
    | { t: "steps"; items: Step[] }
    | { t: "shot"; id: string; caption?: string }
    | { t: "clip"; id: string; caption?: string }
    | { t: "list"; items: string[] }
    | { t: "note" | "tip" | "warn"; text: string }
    | { t: "table"; head: string[]; rows: string[][] }
    | { t: "code"; code: string; lang?: string }
    | { t: "cards"; items: { title: string; href: string; body: string }[] }
    | { t: "gallery" }
    | { t: "databases" };

export interface DocPage {
    /** URL path under /quickdb, e.g. "connections/create". */
    slug: string;
    title: string;
    /** One-sentence lead under the title; also the meta description. */
    lead: string;
    blocks: Block[];
}

export interface DocSection {
    title: string;
    pages: DocPage[];
}
