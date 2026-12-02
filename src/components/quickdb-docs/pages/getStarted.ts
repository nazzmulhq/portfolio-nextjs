import type { DocSection } from "../types";

export const GET_STARTED: DocSection = {
    title: "Get started",
    pages: [
        {
            slug: "get-started/install",
            title: "Install QuickDB",
            lead: "Find QuickDB in VS Code's Extensions view, click Install, and open it from the Activity Bar. It takes about a minute.",
            blocks: [
                {
                    t: "clip",
                    id: "install",
                    caption:
                        "The whole install, recorded in VS Code: search for QuickDB, Install, trust the publisher, then open QuickDB.",
                },
                { t: "h2", text: "Install from the Extensions view" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open the Extensions view and search for quickdb",
                            body: "Click the Extensions icon in the Activity Bar {{1}} (or press [[Ctrl/Cmd+Shift+X]]) and type `quickdb` in the search box {{2}}. QuickDB is the first result {{3}}: the green brain, published by **Nazmul Haque**. Click its **Install** button {{4}}, or click the result to read about it first.",
                            shot: "install-01-search",
                        },
                        {
                            title: "Or open its page and install from there",
                            body: "Clicking the result opens QuickDB's page in the editor, with its name {{1}}, publisher {{2}}, downloads and rating, and an **Install** button {{3}}. The **Details** tab shows what QuickDB does; the extension's identifier is `quickdb.quickdb`.",
                            shot: "install-02-details",
                        },
                        {
                            title: "Trust the publisher",
                            body: "The first time you install an extension from a publisher, VS Code asks whether you trust them. Click **Trust Publisher & Install** {{1}}. QuickDB downloads (about 77 MB, database drivers included) and installs. No restart is needed.",
                            shot: "install-03-trust",
                        },
                        {
                            title: "Open QuickDB",
                            body: "A QuickDB icon (a brain) appears in the Activity Bar {{1}}. Click it to open the QuickDB sidebar. On a first run, **Connections** {{2}} is empty and offers **Add Connection** {{3}} and **Create Sample DB**, a demo database to try everything on. Next: [Connect to your first database](/quickdb/get-started/connect).",
                            shot: "install-04-done",
                        },
                    ],
                },
                {
                    t: "tip",
                    text: "Other ways to install: the [VS Code Marketplace page](https://marketplace.visualstudio.com/items?itemName=QuickDB.quickdb) has an **Install** button that opens VS Code, and from a terminal `code --install-extension quickdb.quickdb` does the same.",
                },
                {
                    t: "h2",
                    text: "Cursor, Windsurf, VSCodium and other editors",
                },
                {
                    t: "p",
                    text: "Editors that use the Open VSX registry install QuickDB from [Open VSX](https://open-vsx.org/extension/quickdb/quickdb). Everything in this guide works the same way there; only the AI features that borrow the editor's own model depend on the editor (see [Set up AI](/quickdb/ai/settings)).",
                },
                { t: "h2", text: "What you need" },
                {
                    t: "list",
                    items: [
                        "VS Code 1.85 or newer (or a compatible editor).",
                        "Network access to the database you want to open. File databases (SQLite, DuckDB, CSV, Excel, Parquet) only need the file.",
                        "Node.js 18 or newer only if you connect external AI clients through MCP; QuickDB writes the path to your Node.js into their config for you.",
                    ],
                },
                {
                    t: "note",
                    text: "QuickDB runs entirely on your machine. Connections, saved queries, history, charts and dashboards are stored locally; nothing is sent to a QuickDB server.",
                },
                { t: "h2", text: "Desktop app" },
                {
                    t: "p",
                    text: "A standalone QuickDB desktop app for Windows (`.exe`), macOS (`.dmg`) and Linux (`.AppImage` / `.deb`) is in development, built on the same panels and database core as the extension. Until it ships, everything in this guide is about the VS Code extension.",
                },
            ],
        },
        {
            slug: "get-started/connect",
            title: "Connect to your first database",
            lead: "Create a connection in four clicks: pick the engine, fill in what it asks for, test it, and save it.",
            blocks: [
                {
                    t: "clip",
                    id: "tour-connect",
                    caption: "Adding a PostgreSQL connection, start to finish.",
                },
                {
                    t: "p",
                    text: "This walkthrough connects to a SQLite file, because it needs nothing but a path. The same form handles all 85 engines; it changes its fields to match the engine you pick (host and port for servers, an account for Snowflake, a file for SQLite and DuckDB). See [Create a connection](/quickdb/connections/create) for the server engines.",
                },
                { t: "h2", text: "Steps" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open the New Connection form",
                            body: "In the QuickDB sidebar, click **+** in the Connections title bar {{2}}, or the **Add Connection** button {{3}}. You can also run **QuickDB: Add Connection** from the Command Palette ([[Ctrl/Cmd+Shift+P]]).",
                            shot: "connect-01-empty-sidebar",
                        },
                        {
                            title: "Pick the database engine",
                            body: "The left column lists every engine. Type in the search box {{1}} (for example `postgres`, `cockroach` or `duck`) and click a tile {{2}}. Here, **SQLite** is selected, so the form asks for a **Connection name** {{3}} and a **Database file** {{4}}.",
                            shot: "connect-02-form",
                        },
                        {
                            title: "Fill in the details",
                            body: "Give the connection a name you will recognise in the sidebar, then the engine's own fields. For SQLite, type the path or click **Browse…** to pick the file. Optionally pick a **color** {{5}} (red for production is a common habit) and decide whether AI clients may use this connection {{6}}.",
                        },
                        {
                            title: "Test the connection",
                            body: "Click **Test connection** {{2}}. QuickDB opens a real connection with the settings in the form and reports the result underneath {{3}}. If it fails, the message is the driver's own error, so it tells you exactly what is wrong (host, port, password, SSL, file path).",
                            shot: "connect-03-test",
                        },
                        {
                            title: "Create it",
                            body: "Click **Create connection** {{4}}. The tab closes and the connection appears in the Connections view, ready to expand.",
                            shot: "connect-04-created",
                        },
                    ],
                },
                {
                    t: "tip",
                    text: "Have a connection URL already? For server engines, paste a `postgres://`, `mysql://`, `mongodb://` or `redis://` URL into **Quick fill from connection URL** and the host, port, user, password and database fill themselves in.",
                },
                { t: "h2", text: "No database yet? Use the sample" },
                {
                    t: "p",
                    text: "Click **Create Sample DB** in the empty Connections view, or run **QuickDB: Create Sample Database**. QuickDB adds a connection called **Sample Database**: an in-memory SQLite database with `users`, `products` and `orders` tables and a `user_orders_view` view, filled with demo rows. It is ideal for trying every feature in this guide; because it is an in-memory database, use it for experimenting rather than for data you want to keep.",
                },
                { t: "shot", id: "sample-01" },
                { t: "h2", text: "What next" },
                {
                    t: "cards",
                    items: [
                        {
                            title: "Run your first query",
                            href: "/quickdb/get-started/first-query",
                            body: "Open a console and run SQL against the new connection.",
                        },
                        {
                            title: "Browse tables",
                            href: "/quickdb/connections/explorer",
                            body: "Expand the connection to see tables, row counts and columns.",
                        },
                        {
                            title: "Open a table",
                            href: "/quickdb/data/table-viewer",
                            body: "Look at rows, filter them and edit them in a grid.",
                        },
                    ],
                },
            ],
        },
        {
            slug: "get-started/first-query",
            title: "Run your first query",
            lead: "Open a Query Console on a connection, write SQL with autocomplete, and run it with Ctrl/Cmd+Enter.",
            blocks: [
                {
                    t: "clip",
                    id: "tour-query",
                    caption:
                        "Typing a query with autocomplete, then running it.",
                },
                { t: "h2", text: "Steps" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open a console on the connection",
                            body: "Hover the connection in the sidebar. A row of action icons appears; the first one, **New query** {{1}}, opens a Query Console bound to that connection. Right-click the connection and choose **New SQL Query** for the same thing.",
                            shot: "console-00-hover",
                        },
                        {
                            title: "Write the query",
                            body: "Type SQL in the editor. Suggestions come from the live schema: table names after `FROM` and `JOIN`, columns after `SELECT` and `WHERE`, plus the keywords and functions of this database's dialect. Press [[Enter]] or [[Tab]] to accept one.",
                            shot: "console-02-autocomplete",
                        },
                        {
                            title: "Run it",
                            body: "Press [[Ctrl/Cmd+Enter]] or click **Run** {{1}}. QuickDB runs the statement under the cursor (or the selected text). **Run all** runs every statement in the editor in order.",
                        },
                        {
                            title: "Read the result",
                            body: "Rows appear in the grid below the editor, with the row count, column count and time {{2}}. Type in **Filter rows** {{3}} to narrow the result, click **Visualize** {{4}} to chart it, or **Export** {{5}} it to a file.",
                            shot: "console-03-results",
                        },
                    ],
                },
                {
                    t: "p",
                    text: "The query used above, against the sample shop database, adds up revenue per country:",
                },
                {
                    t: "code",
                    lang: "sql",
                    code: "SELECT c.country,\n       COUNT(*)               AS orders,\n       ROUND(SUM(o.total), 2) AS revenue\nFROM orders o\nJOIN customers c ON c.id = o.customer_id\nWHERE o.status <> 'cancelled'\nGROUP BY c.country\nORDER BY revenue DESC;",
                },
                {
                    t: "tip",
                    text: "Not comfortable writing SQL yet? The [Query Builder](/quickdb/query/builder) builds the same query from clicks, and the [AI SQL Assistant](/quickdb/ai/chat) writes it from a sentence.",
                },
            ],
        },
        {
            slug: "get-started/interface",
            title: "Find your way around",
            lead: "The QuickDB sidebar has four views: Connections, Tools, Query History and Saved Queries. Everything else opens as an editor tab.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-interface",
                    caption:
                        "The QuickDB sidebar's four views, then every QuickDB command in the Command Palette.",
                },
                {
                    t: "shot",
                    id: "connect-04-created",
                    caption:
                        "The QuickDB sidebar: **Connections** at the top, the **Tools** tree, then **Query History** and **Saved Queries**.",
                },
                { t: "h2", text: "Connections" },
                {
                    t: "p",
                    text: "Your databases. Expand one to browse its databases, schemas, tables, views and columns; hover it for quick actions; right-click for everything else. See [Browse with the schema explorer](/quickdb/connections/explorer).",
                },
                { t: "h2", text: "Tools" },
                {
                    t: "p",
                    text: "Every QuickDB tool, grouped the way this guide is. Click one to open it; tools that need a connection or table ask for it inside the panel.",
                },
                {
                    t: "table",
                    head: ["Group", "Tools"],
                    rows: [
                        [
                            "**Dashboard**",
                            "[Dashboard](/quickdb/visualize/dashboards)",
                        ],
                        [
                            "**Query**",
                            "[SQL Console](/quickdb/query/console), [Query Builder](/quickdb/query/builder), [ERD Diagram](/quickdb/schema/erd), [Aggregation Builder](/quickdb/query/aggregation), [Pivot Table](/quickdb/query/pivot), [SQL Snippets](/quickdb/query/snippets)",
                        ],
                        [
                            "**Import / Export & Backup**",
                            "[Import Database](/quickdb/data/import), [Export Database](/quickdb/data/export), [Backup Database](/quickdb/data/backup), [Restore Database](/quickdb/data/restore), [Transfer Data](/quickdb/data/transfer)",
                        ],
                        [
                            "**Compare & Move Data**",
                            "[Data Compare](/quickdb/data/compare), [Schema Compare](/quickdb/schema/compare), [Seed Data](/quickdb/data/seed)",
                        ],
                        [
                            "**Insights & Health**",
                            "[Database Health](/quickdb/tools/health), [Data Profile](/quickdb/tools/profile), [Index Analysis](/quickdb/tools/indexes), [Query Profiler](/quickdb/tools/profiler), [Server Monitor](/quickdb/tools/monitor)",
                        ],
                        [
                            "**Design & Generate**",
                            "[Code Generator](/quickdb/schema/code), [Schema Docs](/quickdb/schema/docs), [Migration Generator](/quickdb/schema/migrations)",
                        ],
                        [
                            "**Security**",
                            "[Users & Privileges](/quickdb/tools/users)",
                        ],
                        [
                            "**AI**",
                            "[AI Settings (Provider / Key)](/quickdb/ai/settings), [AI SQL Assistant](/quickdb/ai/sql), [AI Chat](/quickdb/ai/chat), [AI Advisor (Index/Perf)](/quickdb/ai/advisor), [AI Data Quality](/quickdb/ai/quality), [ML Playground](/quickdb/tools/ml)",
                        ],
                        [
                            "**MCP**",
                            "[MCP Tools](/quickdb/mcp/tools), [Setup MCP for AI Clients](/quickdb/mcp/setup)",
                        ],
                    ],
                },
                { t: "h2", text: "Query History and Saved Queries" },
                {
                    t: "p",
                    text: "Every query you run is kept in **Query History** (turn this off with the `quickdb.saveHistory` setting). Queries you save from a console go to **Saved Queries**. Click either to open it in a console. See [History, saved queries and snippets](/quickdb/query/history).",
                },
                { t: "h2", text: "The Command Palette" },
                {
                    t: "p",
                    text: "Every QuickDB action is also a command. Press [[Ctrl/Cmd+Shift+P]] and type `QuickDB` to list them. The [commands reference](/quickdb/reference/commands) lists them all.",
                },
                { t: "h2", text: "Pickers when nothing is selected" },
                {
                    t: "p",
                    text: "Commands that act on a connection, database or table can be started from the Command Palette or the Tools view with nothing selected. QuickDB then opens a picker tab with cards: choose the connection, then the database (on servers with several) and the table. **← Back** steps back; the last step either runs the action there (create or drop a database, drop a table, remove a connection) with the result shown in place, or hands over to the right panel (the connection form, the table designer, a query console).",
                },
                {
                    t: "shot",
                    id: "wizard-01",
                    caption:
                        "**QuickDB: Edit Table** run from the Command Palette: first pick the connection…",
                },
                {
                    t: "shot",
                    id: "wizard-02-tables",
                    caption: "…then the table to open in the designer.",
                },
                {
                    t: "p",
                    text: "Dropping a table from the picker asks for confirmation and lets you choose **Use CASCADE** (disable foreign-key checks, the default) or **No CASCADE** (fail if other tables reference it). **Do another** repeats the action without closing the tab.",
                },
                { t: "h2", text: "Go to" },
                {
                    t: "p",
                    text: "Most panels have a **Go to ▾** menu in their toolbar. It jumps to another QuickDB tool with the same connection already selected, for example from a query result straight to the Visualization panel or the ERD.",
                },
            ],
        },
    ],
};
