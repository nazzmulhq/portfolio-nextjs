/**
 * Screenshot metadata for the QuickDB user guide: size, alt text and numbered
 * markers (x / y are percentages of the image).
 * Generated from the screenshot pipeline (real QuickDB 1.2.27 panels captured in VS Code
 * against a sample SQLite database). Re-generate rather than hand-edit.
 */

import type { Shot } from "./types";

export const SHOTS = {
    "ai-chat": { w: 1600, h: 1000, alt: "AI Chat", marks: [] },
    "ai-settings": {
        w: 1600,
        h: 1000,
        alt: "AI Settings: choose a provider and model, then send a test message",
        marks: [],
    },
    "ai-sql": { w: 1600, h: 1000, alt: "AI SQL Assistant", marks: [] },
    "builder-01-from": {
        w: 1600,
        h: 1000,
        alt: "Pick the first table; its columns appear on the canvas",
        marks: [],
    },
    "builder-02-add-table": {
        w: 1600,
        h: 1000,
        alt: "Add table lists every table in the connection",
        marks: [],
    },
    "builder-03-connect": {
        w: 1600,
        h: 1000,
        alt: "Click the link button on a column, then on the matching column of the other table",
        marks: [
            { n: 1, x: 59.72, y: 51.89, label: "Start: orders.customer_id" },
            { n: 2, x: 37.5, y: 44.61, label: "Finish: customers.id" },
        ],
    },
    "builder-04-run": {
        w: 1600,
        h: 1000,
        alt: "The joined query runs; the result appears under the canvas",
        marks: [],
    },
    "builder-05-sql": {
        w: 1600,
        h: 1000,
        alt: "The SQL the builder wrote, with the ON condition from the link",
        marks: [{ n: 1, x: 19.14, y: 80, label: "Open in the Query Console" }],
    },
    "compare-02-schema-result": {
        w: 1600,
        h: 1000,
        alt: "The verdict, a per-table list of differences, and a side-by-side column view",
        marks: [],
    },
    "compare-03-schema-sql": {
        w: 1600,
        h: 1000,
        alt: "The migration SQL that syncs the target to the source",
        marks: [],
    },
    "compare-04-data-pick": {
        w: 1600,
        h: 1000,
        alt: "Data Compare: two tables and the key columns that match rows",
        marks: [{ n: 1, x: 96.18, y: 27, label: "Compare" }],
    },
    "compare-05-data-result": {
        w: 1600,
        h: 1000,
        alt: "Rows only in the source, only in the target, and changed rows",
        marks: [],
    },
    "connect-01-empty-sidebar": {
        w: 1440,
        h: 1120,
        alt: "QuickDB sidebar with no connections yet",
        marks: [
            {
                n: 1,
                x: 3.61,
                y: 43.93,
                label: "QuickDB icon in the Activity Bar",
            },
            { n: 2, x: 38.89, y: 9.11, label: "+ Add Connection" },
            { n: 3, x: 26.39, y: 36.5, label: "Add Connection button" },
        ],
    },
    "connect-02-form": {
        w: 1600,
        h: 1000,
        alt: "New Connection panel: engine grid on the left, connection details on the right",
        marks: [
            { n: 1, x: 35.94, y: 21, label: "Search the engines" },
            { n: 2, x: 31.62, y: 30.56, label: "Pick the engine" },
            { n: 3, x: 73.41, y: 24.56, label: "Connection name" },
            { n: 4, x: 71.06, y: 35.22, label: "Engine-specific fields" },
            { n: 5, x: 73.41, y: 44.5, label: "Color coding" },
            { n: 6, x: 57.95, y: 63.48, label: "Expose to MCP" },
        ],
    },
    "connect-03-test": {
        w: 1600,
        h: 1000,
        alt: "Connection details filled in and a successful test result",
        marks: [
            { n: 1, x: 71.06, y: 35.22, label: "File path" },
            { n: 2, x: 52.54, y: 93.22, label: "Test connection" },
            { n: 3, x: 73.41, y: 75, label: "Result of the test" },
            { n: 4, x: 93.81, y: 93.22, label: "Create connection" },
        ],
    },
    "connect-04-created": {
        w: 1600,
        h: 1000,
        alt: "The new connection appears in the Connections view",
        marks: [],
    },
    "console-00-hover": {
        w: 1600,
        h: 600,
        alt: "Hover a connection to reveal its actions; the first one opens a new query",
        marks: [{ n: 1, x: 38.69, y: 27.39, label: "New query" }],
    },
    "console-02-autocomplete": {
        w: 1600,
        h: 1000,
        alt: "Autocomplete suggests tables from the live schema as you type",
        marks: [
            { n: 1, x: 39.68, y: 20.33, label: "Schema-aware suggestions" },
        ],
    },
    "console-03-results": {
        w: 1600,
        h: 1000,
        alt: "Query results in the grid below the editor",
        marks: [
            { n: 1, x: 36.39, y: 9.89, label: "Run (Ctrl/Cmd+Enter)" },
            { n: 2, x: 36.37, y: 50.33, label: "Rows, columns and time" },
            { n: 3, x: 52.45, y: 50.33, label: "Filter the result" },
            { n: 4, x: 84.71, y: 50.33, label: "Chart this result" },
            { n: 5, x: 91.11, y: 50.33, label: "Export" },
            { n: 6, x: 98.33, y: 53.06, label: "Side panels" },
        ],
    },
    "console-05-lint": {
        w: 1600,
        h: 660,
        alt: "Live linting flags an unknown column and offers a fix",
        marks: [
            { n: 1, x: 12.65, y: 30.09, label: "Problem under the cursor" },
        ],
    },
    "console-06-history": {
        w: 1600,
        h: 1000,
        alt: "The history panel lists earlier queries; click one to load it",
        marks: [{ n: 1, x: 98.37, y: 18.33, label: "History" }],
    },
    "console-07-snippets": {
        w: 1600,
        h: 1000,
        alt: "Snippets: reusable SQL you can insert with a click",
        marks: [{ n: 1, x: 98.37, y: 25.89, label: "Snippets" }],
    },
    "console-08-schema-panel": {
        w: 1600,
        h: 1000,
        alt: "The schema panel beside the editor; click a name to insert it",
        marks: [{ n: 1, x: 98.37, y: 14.56, label: "Schema explorer" }],
    },
    "dash-00-list": {
        w: 1600,
        h: 1000,
        alt: "The Dashboards list: each saved board with its widget count",
        marks: [],
    },
    "dash-01-board": {
        w: 1600,
        h: 1000,
        alt: "A dashboard with KPI cards, a chart and a table, each running its own query",
        marks: [],
    },
    "dash-02-new": {
        w: 1600,
        h: 1000,
        alt: "A new, empty dashboard with buttons to add charts, tables and KPI cards",
        marks: [
            { n: 1, x: 16.52, y: 6.78, label: "Name" },
            { n: 2, x: 69.41, y: 6.78, label: "Add widgets" },
            { n: 3, x: 90.96, y: 6.78, label: "Save" },
        ],
    },
    "dash-03-card": {
        w: 1600,
        h: 1000,
        alt: "Each widget has its own title, connection and SQL; Run query loads its fields and a preview",
        marks: [
            { n: 1, x: 36.25, y: 41.11, label: "SQL for this widget" },
            { n: 2, x: 36.25, y: 47.33, label: "Run → preview" },
            { n: 3, x: 78.98, y: 65.29, label: "Save widget" },
        ],
    },
    "dash-04-chart": {
        w: 1600,
        h: 1000,
        alt: "A chart widget: pick a chart style and the fields, with a live preview",
        marks: [],
    },
    "dash-05-report": {
        w: 1600,
        h: 1000,
        alt: "Report view: the board without editing controls; Edit switches back",
        marks: [],
    },
    "design-01-columns": {
        w: 1600,
        h: 1000,
        alt: "The table designer: every column with its type, keys, NOT NULL, defaults and comments",
        marks: [
            { n: 1, x: 7.43, y: 12.13, label: "Tabs" },
            { n: 2, x: 6.6, y: 15.46, label: "Add column" },
            { n: 3, x: 94.98, y: 93.89, label: "Apply Changes" },
        ],
    },
    "design-02-add-column": {
        w: 1600,
        h: 1000,
        alt: "A new column being added; the panel below edits every property of the selected column",
        marks: [{ n: 1, x: 13.22, y: 58.07, label: "Column properties" }],
    },
    "design-03-indexes": {
        w: 1600,
        h: 1000,
        alt: "Indexes tab: method, column order and partial WHERE",
        marks: [],
    },
    "design-04-fks": {
        w: 1600,
        h: 1000,
        alt: "Foreign Keys tab: referenced table and columns, ON DELETE / ON UPDATE",
        marks: [],
    },
    "design-05-sql": {
        w: 1600,
        h: 1000,
        alt: "SQL Preview: exactly the statements Apply Changes will run",
        marks: [],
    },
    "erd-01-open": {
        w: 1600,
        h: 600,
        alt: "The ERD diagram hover action on a connection",
        marks: [{ n: 1, x: 43.44, y: 27.39, label: "ERD diagram" }],
    },
    "erd-02-diagram": {
        w: 1600,
        h: 1000,
        alt: "The ERD lays out every table with its columns, keys and foreign-key lines",
        marks: [
            { n: 1, x: 85.89, y: 6.44, label: "Auto layout" },
            { n: 2, x: 90.73, y: 6.44, label: "Zoom to fit" },
        ],
    },
    "explorer-01-tables": {
        w: 1600,
        h: 1200,
        alt: "Expanded connection showing its tables with row counts, and the hover actions on the connection row",
        marks: [
            { n: 1, x: 12, y: 13.69, label: "Connection (click to expand)" },
            { n: 2, x: 47, y: 13.69, label: "Hover actions" },
            { n: 3, x: 33.19, y: 19.05, label: "Find table" },
            { n: 4, x: 57.75, y: 28.39, label: "Tables with row counts" },
        ],
    },
    "explorer-02-columns": {
        w: 1600,
        h: 1200,
        alt: "A table expanded to show its columns and types, with hover actions on the table row",
        marks: [
            { n: 1, x: 6.63, y: 41.39, label: "Click a table to open it" },
            { n: 2, x: 32.42, y: 49.14, label: "Columns and their types" },
        ],
    },
    "explorer-03-connection-menu": {
        w: 1600,
        h: 1400,
        alt: "Right-click menu of a connection",
        marks: [],
    },
    "explorer-04-table-menu": {
        w: 1600,
        h: 1520,
        alt: "Right-click menu of a table",
        marks: [],
    },
    "explorer-05-find": {
        w: 1600,
        h: 760,
        alt: "Find table narrows the tree as you type",
        marks: [{ n: 1, x: 33.19, y: 30.09, label: "Type part of a name" }],
    },
    "gen-code": {
        w: 1600,
        h: 1485,
        alt: "Code Generator: Prisma models (or 14 other targets) generated from your tables",
        marks: [],
    },
    "gen-docs": {
        w: 1600,
        h: 1000,
        alt: "Schema Docs: a browsable data dictionary",
        marks: [],
    },
    "gen-migration": {
        w: 1600,
        h: 1000,
        alt: "Migration Generator: up / down scripts for your migration tool",
        marks: [],
    },
    "gen-seed": {
        w: 1600,
        h: 1485,
        alt: "Seed Data: realistic sample rows, generated per column",
        marks: [],
    },
    "io-backup": {
        w: 1600,
        h: 1000,
        alt: "Backup: timestamped dumps with compression and retention",
        marks: [],
    },
    "io-export": {
        w: 1600,
        h: 1000,
        alt: "Export: tables or a query result to SQL, CSV, JSON, Excel and more",
        marks: [],
    },
    "io-import": {
        w: 1600,
        h: 1000,
        alt: "Import: preview, map columns, then insert, upsert or update",
        marks: [],
    },
    "mcp-setup": {
        w: 1600,
        h: 1000,
        alt: "MCP Setup: choose clients and the connections each may see",
        marks: [],
    },
    "mcp-tools": {
        w: 1600,
        h: 1000,
        alt: "MCP Tools: every tool QuickDB exposes to AI agents",
        marks: [],
    },
    "ml-playground": { w: 1600, h: 1000, alt: "ML Playground", marks: [] },
    "table-01-viewer": {
        w: 1600,
        h: 1000,
        alt: "The Table Viewer showing the orders table",
        marks: [
            { n: 1, x: 47.09, y: 8.11, label: "Row actions" },
            { n: 2, x: 59.05, y: 15.89, label: "Filter expression" },
            { n: 3, x: 84.51, y: 8.11, label: "View modes" },
            { n: 4, x: 96.45, y: 8.11, label: "Export" },
        ],
    },
    "table-02-filter": {
        w: 1600,
        h: 1000,
        alt: "Rows filtered with a WHERE-style expression",
        marks: [],
    },
    "table-03-edit": {
        w: 1600,
        h: 379,
        alt: "An edited cell is highlighted, and Save shows how many changes are pending",
        marks: [
            {
                n: 1,
                x: 78.25,
                y: 49.85,
                label: "Edited cell, highlighted until saved",
            },
            { n: 2, x: 47.71, y: 8.48, label: "Save (with change count)" },
            { n: 3, x: 53.07, y: 8.48, label: "Discard" },
        ],
    },
    "table-04-new-row": {
        w: 1600,
        h: 1000,
        alt: "A new row being filled in on the last page; it is inserted when you Save",
        marks: [
            { n: 1, x: 52.5, y: 86.5, label: "New pending row" },
            { n: 2, x: 26.38, y: 5.89, label: "Add" },
            { n: 3, x: 35.69, y: 94.67, label: "Pending changes" },
        ],
    },
    "table-05-cell-menu": {
        w: 1600,
        h: 1000,
        alt: "Right-click menu of a cell",
        marks: [],
    },
    "table-06-preview-dml": {
        w: 1600,
        h: 1000,
        alt: "Preview SQL Changes lists the exact statements Save will run",
        marks: [
            { n: 1, x: 43.58, y: 25, label: "Row marked for deletion" },
            { n: 2, x: 40.07, y: 60.58, label: "Exact SQL per change" },
            { n: 3, x: 78.86, y: 67.72, label: "Run it" },
        ],
    },
    "table-07-fk": {
        w: 1600,
        h: 379,
        alt: "Hovering a foreign-key cell shows a button that opens the referenced row",
        marks: [
            { n: 1, x: 34.2, y: 40.3, label: "Open the referenced customer" },
        ],
    },
    "table-08-fk-opened": {
        w: 1600,
        h: 1000,
        alt: "The referenced customer opens in its own tab, filtered to that row",
        marks: [],
    },
    "table-09-transpose": {
        w: 1600,
        h: 1000,
        alt: "Transpose view: each row becomes a column",
        marks: [],
    },
    "table-10-text": {
        w: 1600,
        h: 1000,
        alt: "Text view: the page as an aligned plain-text table",
        marks: [],
    },
    "table-11-tree": {
        w: 1600,
        h: 1000,
        alt: "Tree view of the rows",
        marks: [],
    },
    "tools-aggregation": {
        w: 1600,
        h: 1485,
        alt: "Aggregation Builder: GROUP BY and aggregates without writing SQL",
        marks: [],
    },
    "tools-health": {
        w: 1600,
        h: 1485,
        alt: "Database Health: rows and size for every table",
        marks: [],
    },
    "tools-index": {
        w: 1600,
        h: 1000,
        alt: "Index Analysis: unused, duplicate and missing indexes",
        marks: [],
    },
    "tools-monitor": {
        w: 1600,
        h: 1000,
        alt: "Server Monitor: server status and sessions",
        marks: [],
    },
    "tools-profile": {
        w: 1600,
        h: 1485,
        alt: "Data Profile: nulls, distinct values, min and max for each column",
        marks: [],
    },
    "tools-snippets": {
        w: 1600,
        h: 1000,
        alt: "SQL Snippets library",
        marks: [],
    },
    "tools-users": {
        w: 1600,
        h: 1485,
        alt: "Users & Privileges explains when an engine (like SQLite) has no users",
        marks: [],
    },
    "viz-01-from-console": {
        w: 1600,
        h: 1000,
        alt: "Run a query, then click Visualize above the results",
        marks: [
            { n: 1, x: 7.63, y: 13.11, label: "Your query" },
            { n: 2, x: 84.71, y: 48, label: "Visualize" },
        ],
    },
    "viz-02-panel": {
        w: 1600,
        h: 1000,
        alt: "The Visualization panel opens with the result loaded and fields picked automatically",
        marks: [
            { n: 1, x: 14.93, y: 16.78, label: "Chart type" },
            { n: 2, x: 14.93, y: 39.9, label: "X field" },
            { n: 3, x: 14.93, y: 47.38, label: "Y field" },
            { n: 4, x: 51.4, y: 6.56, label: "Chart title" },
            { n: 5, x: 32.45, y: 11.67, label: "Live preview" },
            { n: 6, x: 87.34, y: 6.56, label: "Save / Download" },
        ],
    },
    "viz-03-grouped": {
        w: 1600,
        h: 1000,
        alt: "Choosing a Group / Color field splits each column by category",
        marks: [{ n: 1, x: 14.93, y: 54.86, label: "Group / Color field" }],
    },
    "viz-04-type-picker": {
        w: 1600,
        h: 1000,
        alt: "The chart type list is searchable and shows a thumbnail for each style",
        marks: [
            { n: 1, x: 14.93, y: 16.78, label: "Type to search the styles" },
        ],
    },
    "viz-05-line": {
        w: 1600,
        h: 1000,
        alt: "The same data as a multi-series line chart, one line per category",
        marks: [],
    },
    "viz-06-gallery": {
        w: 1600,
        h: 1000,
        alt: "The visual gallery: pick a chart style by its picture, see the fields it expects, then Apply Template",
        marks: [
            { n: 1, x: 16.63, y: 22.89, label: "Categories" },
            { n: 2, x: 46.91, y: 24.67, label: "Search" },
            { n: 3, x: 78.02, y: 46.26, label: "Fields it expects" },
            { n: 4, x: 78.16, y: 82.11, label: "Apply Template" },
        ],
    },
    "viz-07-options": {
        w: 1600,
        h: 1000,
        alt: "Style & Options: add guided settings such as title, legend, labels and colors",
        marks: [
            { n: 1, x: 16.32, y: 59.44, label: "Search options" },
            { n: 2, x: 14.93, y: 54.12, label: "Add option" },
        ],
    },
    "viz-08-download": {
        w: 900,
        h: 390,
        alt: "Download the chart as PNG, SVG, standalone HTML or its JSON spec",
        marks: [],
    },
} satisfies Record<string, Shot>;

export type ShotId = keyof typeof SHOTS;
