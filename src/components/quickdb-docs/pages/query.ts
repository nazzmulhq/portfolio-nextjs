import type { DocSection } from "../types";

export const QUERY: DocSection = {
    title: "Query",
    pages: [
        {
            slug: "query/console",
            title: "Query console",
            lead: "An SQL editor with tabs, autocomplete and linting, and a fast results grid underneath. One console per connection.",
            blocks: [
                { t: "shot", id: "console-03-results" },
                { t: "h2", text: "Open a console" },
                {
                    t: "list",
                    items: [
                        "Hover a connection and click **New query** (the first hover icon).",
                        "Right-click a connection (or a database) and choose **New SQL Query**.",
                        "Run **QuickDB: New SQL Query**, or click **SQL Console** in the Tools view.",
                    ],
                },
                {
                    t: "p",
                    text: "The connection is shown at the top right of the console. Click it to switch the console to another connection or database without losing your SQL. Click **+** next to the tabs for another query tab.",
                },
                { t: "h2", text: "Run SQL" },
                {
                    t: "table",
                    head: ["To", "Do this"],
                    rows: [
                        [
                            "Run the statement under the cursor",
                            "[[Ctrl/Cmd+Enter]] or **Run** {{1}}",
                        ],
                        [
                            "Run only part of the editor",
                            "Select it, then [[Ctrl/Cmd+Enter]]",
                        ],
                        ["Run every statement in order", "**Run all**"],
                        [
                            "Stop a long query",
                            "**Stop** cancels it on the server (PostgreSQL and MySQL)",
                        ],
                        [
                            "See the query plan",
                            "The plan icon next to **Run all** runs `EXPLAIN` inline; the gauge icon opens the [Query Profiler](/quickdb/docs/tools/performance)",
                        ],
                    ],
                },
                { t: "h2", text: "Work with the result" },
                {
                    t: "list",
                    items: [
                        "The header shows rows, columns and time {{2}}; hover the time to see how much was the database and how much the network.",
                        "**Filter rows** {{3}} narrows the result as you type. Click a column header to sort.",
                        "**Visualize** {{4}} sends the result to the [Visualization panel](/quickdb/docs/visualize/charts).",
                        "**Export** {{5}} saves the result to a file (CSV, JSON and more).",
                        "Drag the divider to resize the result, or double-click it (or press **Maximize**) to give the grid the whole height. The grid stays smooth with 100,000+ rows.",
                    ],
                },
                {
                    t: "p",
                    text: "If a query returns no rows, the console lists the likely reasons (an inner join on unrelated columns, a WHERE or HAVING that filters everything, an OFFSET past the end) and offers **Ask AI why**.",
                },
                { t: "h2", text: "Toolbar" },
                {
                    t: "table",
                    head: ["Button", "What it does"],
                    rows: [
                        [
                            "**AI**",
                            "Opens the [AI SQL Assistant](/quickdb/docs/ai/assistants) with this query. Its menu has **Explain query (AI)** and **Optimize query (AI)**.",
                        ],
                        ["Format", "Reformats the SQL, one clause per line."],
                        [
                            "Undo / Redo",
                            "[[Ctrl/Cmd+Z]] / [[Ctrl/Cmd+Shift+Z]]",
                        ],
                        ["Copy", "Copies the SQL to the clipboard."],
                        [
                            "Save",
                            "Saves the query to **Saved Queries**; it asks for a title.",
                        ],
                        ["Clear", "Empties the editor."],
                        [
                            "**Templates…**",
                            "Inserts a ready-made statement for this database.",
                        ],
                        [
                            "**Go to ▾**",
                            "Jumps to another QuickDB tool with this connection.",
                        ],
                    ],
                },
                { t: "h2", text: "Side panels" },
                {
                    t: "p",
                    text: "The strip on the right edge {{6}} opens four panels beside the editor: **Schema explorer** (click a name to insert it), **Query history** ([[Ctrl/Cmd+Alt+E]]), **Saved queries** and **SQL snippets**.",
                },
                { t: "shot", id: "console-08-schema-panel" },
                { t: "h2", text: "Read-only mode and transactions" },
                {
                    t: "p",
                    text: "The status bar under the editor has two switches:",
                },
                {
                    t: "list",
                    items: [
                        "**read-write / read-only**: in read-only mode the console refuses every statement that is not a SELECT, before it reaches the database. Use it on production connections.",
                        "**auto-commit**: on by default, so each statement commits immediately. Turn it off for manual transactions; the console then shows **Commit** and **Rollback** buttons and marks an uncommitted transaction until you finish it.",
                    ],
                },
                { t: "h2", text: "Non-SQL databases" },
                {
                    t: "p",
                    text: "The console speaks each engine's own language: Redis commands; MongoDB, including `db.runCommand({...})`; Elasticsearch SQL or Kibana-style requests (`GET /my-index/_search` followed by a JSON body); and small command sets for Kafka (`SHOW TOPICS`, `CONSUME <topic> [n]`, `PRODUCE <topic> <value>`…) and RabbitMQ (`SHOW QUEUES`, `PEEK`, `PUBLISH`…). Type `HELP` in the console for the full list for that engine.",
                },
            ],
        },
        {
            slug: "query/autocomplete",
            title: "Autocomplete and linting",
            lead: "The editor knows your schema: it suggests tables and columns, writes JOIN conditions, and flags mistakes before you run them.",
            blocks: [
                { t: "h2", text: "Autocomplete" },
                {
                    t: "shot",
                    id: "console-02-autocomplete",
                    caption:
                        "Typing `JOIN cu` suggests the `customers` table, with or without an alias.",
                },
                {
                    t: "list",
                    items: [
                        "Tables after `FROM` and `JOIN`, columns after `SELECT`, `WHERE`, `ON`, `GROUP BY` and `ORDER BY`, from the live schema.",
                        "Keywords and functions of the connection's own dialect.",
                        "**Auto-aliasing**: picking a table can add a short alias for you.",
                        "**Smart JOIN**: after `JOIN`, suggestions include the ready-made `ON` condition taken from the foreign keys.",
                        "Accept with [[Enter]] or [[Tab]]; dismiss with [[Esc]].",
                    ],
                },
                { t: "h2", text: "Live linting" },
                {
                    t: "p",
                    text: "Problems are underlined as you type, with a marker in the gutter. Hover one {{1}} to read it; many come with a one-click fix.",
                },
                {
                    t: "shot",
                    id: "console-05-lint",
                    caption:
                        'A misspelled table gets a **Replace with "products"** fix; `= NULL` is flagged because it never matches.',
                },
                {
                    t: "table",
                    head: ["The linter catches", "Example"],
                    rows: [
                        [
                            "Unknown tables, with a suggested fix",
                            "`FROM prodcts` → Did you mean `products`?",
                        ],
                        [
                            "Unknown columns",
                            "`o.totl` when `orders` has no such column",
                        ],
                        [
                            "Comparisons that never match",
                            "`price = NULL` (use `IS NULL`)",
                        ],
                        [
                            "Type mismatches",
                            "A numeric column compared to a string",
                        ],
                        ["Missing clauses", "A SELECT list with no `FROM`"],
                        [
                            "UPDATE or DELETE without WHERE",
                            "`DELETE FROM sessions`",
                        ],
                        [
                            "Syntax slips",
                            "Unterminated strings, unbalanced parentheses, stray commas",
                        ],
                    ],
                },
                { t: "h2", text: "Navigate and refactor" },
                {
                    t: "list",
                    items: [
                        "[[Ctrl/Cmd]]+click a table or alias to jump to where it is defined in the query.",
                        "[[F2]] renames an alias or identifier everywhere in the statement.",
                        "**Format** reflows the SQL, one clause per line.",
                    ],
                },
            ],
        },
        {
            slug: "query/builder",
            title: "Visual query builder",
            lead: "Build SELECT queries without writing SQL: put tables on a canvas, link them, tick columns, and run.",
            blocks: [
                {
                    t: "p",
                    text: "Every table and column name is checked against the live schema, and the SQL is written for the connection's dialect (quoting, and `LIMIT` / `OFFSET … FETCH` paging on SQL Server, Oracle and Db2).",
                },
                { t: "h2", text: "Build a query" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open the builder",
                            body: "Hover a connection and click **Query builder** (the second hover icon), right-click it and choose **Open Query Builder**, or run **QuickDB: Open Query Builder**.",
                        },
                        {
                            title: "Add the first table",
                            body: "Click **Select table** (later **Add table**) in the toolbar and pick a table, or right-click the canvas. The table appears as a card with its columns, keys and types.",
                            shot: "builder-01-from",
                        },
                        {
                            title: "Add the tables to join",
                            body: "Click **Add table** again. The list shows every table in the connection.",
                            shot: "builder-02-add-table",
                        },
                        {
                            title: "Link the join columns",
                            body: "Hover a column and click its link button {{1}}, then click the matching column on the other card {{2}}. A line labelled with the join type connects the two cards; the join can be **INNER**, **LEFT**, **RIGHT**, **FULL** or **CROSS**.",
                            shot: "builder-03-connect",
                        },
                        {
                            title: "Choose the columns",
                            body: "Tick the columns you want in the result; tick `*` to take every column of a table. Open **Columns & Where** on the left edge to set, per column, an aggregate, grouping, sort order and criteria (the WHERE), plus `LIMIT` and `OFFSET`.",
                        },
                        {
                            title: "Run it",
                            body: "Click **Run query**. The result appears under the canvas, with the row count and time in the toolbar.",
                            shot: "builder-04-run",
                        },
                        {
                            title: "Take the SQL with you",
                            body: "Switch to **Query (SQL)** to read the generated SQL. **Copy query** copies it; **Try now in Query Console** {{1}} opens it in a console so you can keep editing by hand.",
                            shot: "builder-05-sql",
                        },
                    ],
                },
                { t: "h2", text: "Also in the builder" },
                {
                    t: "list",
                    items: [
                        "**Subquery** and **Subquery JOIN**: use a hand-written subquery as the FROM table or as a joined table.",
                        "**Visualize**: chart the result in the [Visualization panel](/quickdb/docs/visualize/charts).",
                        "**Save** / **Saved**: keep builder queries and reopen them later.",
                        "INSERT, UPDATE and DELETE modes write values the way each column expects (numbers stay numbers, `NULL` is NULL, `=NOW()` passes an expression through) and ask before running, with an extra warning when there is no WHERE.",
                        "On engines without SQL (MongoDB, Redis, Kafka…) the builder runs its SELECT over a snapshot of the tables involved, and sends simple writes to the engine's own API.",
                    ],
                },
            ],
        },
        {
            slug: "query/history",
            title: "History, saved queries and snippets",
            lead: "Find any query you ran before, keep the ones you reuse, and build a library of SQL snippets.",
            blocks: [
                { t: "h2", text: "Query history" },
                {
                    t: "p",
                    text: "Every query you run is recorded with its connection and time (unless you turn off `quickdb.saveHistory`). Open it in two places:",
                },
                {
                    t: "list",
                    items: [
                        "In a console: the history panel on the right {{1}}, or [[Ctrl/Cmd+Alt+E]]. Click an entry to load it into the editor.",
                        "In the sidebar: the **Query History** view. Right-click an entry for **Open in Query Console**, **Copy Query** or **Ask AI About Query (Chat)**.",
                    ],
                },
                { t: "shot", id: "console-06-history" },
                { t: "h2", text: "Saved queries" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Save a query",
                            body: "Click the save icon in the console toolbar and give it a title. Saving again updates it; use **Save as new** to keep both.",
                        },
                        {
                            title: "Open it later",
                            body: "From the **Saved Queries** view in the sidebar, or the star panel beside the console editor.",
                        },
                        {
                            title: "Tidy up",
                            body: "Right-click a saved query to **Rename** or **Delete** it; **Clear All Saved Queries** empties the list.",
                        },
                    ],
                },
                { t: "h2", text: "SQL snippets" },
                {
                    t: "p",
                    text: "Snippets are reusable SQL with a name, description and tags. QuickDB starts you off with worked examples: newest rows, counts per group, duplicate finder, joins, monthly totals, NULL audits, running totals and a safe preview-before-DELETE.",
                },
                {
                    t: "list",
                    items: [
                        "Open the library with **QuickDB: SQL Snippets** (or **SQL Snippets** in the Tools view) to create, edit and delete snippets.",
                        "In a console, open the snippets panel {{1}} and click a snippet to insert it at the cursor.",
                    ],
                },
                { t: "shot", id: "console-07-snippets" },
            ],
        },
    ],
};
