/**
 * Screen recordings of QuickDB for the user guide (animated WebP plus a still
 * frame each, in public/images/quickdb-docs/clips/).
 * Generated from the clip pipeline. Re-generate rather than hand-edit.
 */

import type { Clip } from "./types";

export const CLIPS = {
    install: {
        w: 1280,
        h: 800,
        seconds: 29.6,
        alt: "Installing QuickDB: open the Extensions view, search for quickdb, click Install, trust the publisher, then open QuickDB from its new icon",
    },
    "tour-browse": {
        w: 1280,
        h: 800,
        seconds: 13.9,
        alt: "Opening the orders table from the sidebar, then filtering it to shipped orders over 500",
    },
    "tour-builder": {
        w: 1280,
        h: 800,
        seconds: 20.6,
        alt: "Building a query visually: two joined tables, a few ticked columns, the result, and the generated SQL",
    },
    "tour-chart": {
        w: 1280,
        h: 800,
        seconds: 17.4,
        alt: "Charting the result: a title, bars coloured by status, then revenue as the value",
    },
    "tour-compare": {
        w: 1280,
        h: 800,
        seconds: 9.4,
        alt: "Comparing the products table in two PostgreSQL databases and listing the rows that differ",
    },
    "tour-connect": {
        w: 1280,
        h: 800,
        seconds: 20.2,
        alt: "Adding a PostgreSQL connection: pick the engine, fill in the host, user, password and database, test it and create it",
    },
    "tour-dashboard": {
        w: 1280,
        h: 800,
        seconds: 7.5,
        alt: "Opening a dashboard of live charts",
    },
    "tour-erd": {
        w: 1280,
        h: 800,
        seconds: 14.8,
        alt: "Opening the ERD diagram, fitting it to the window and dragging a table into place",
    },
    "tour-jobs": {
        w: 1280,
        h: 800,
        seconds: 14.1,
        alt: "Running a scheduled job, opening its history and the rows it returned, then the Monitoring History charts",
    },
    "tour-query": {
        w: 1280,
        h: 800,
        seconds: 16.8,
        alt: "Writing a query in the SQL console with autocomplete suggestions, then running it",
    },
} satisfies Record<string, Clip>;

export type ClipId = keyof typeof CLIPS;
