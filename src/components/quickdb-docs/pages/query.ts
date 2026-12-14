import type { DocSection } from "../types";

export const QUERY: DocSection = {
    title: "Query",
    pages: [
        {
            slug: "query/console",
            title: "SQL Console",
            lead: "An SQL editor with tabs, autocomplete and linting, and a fast results grid underneath. One console per connection.",
            blocks: [
                {
                    t: "clip",
                    id: "tour-query",
                    caption:
                        "Typing a query with autocomplete, then running it.",
                },
                { t: "shot", id: "console-03-results" },
                { t: "h2", text: "Open a console" },
                {
                    t: "p",
                    text: "From a connection, the console opens already pointed at it: hover the connection and click **New query** (the first hover icon), or right-click a connection or a database and choose **New SQL Query**. From the Tools view it starts blank:",
                },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Click Query → SQL Console in the Tools view",
                            body: "Or run **QuickDB: New SQL Query**. A start page opens: **New Query** {{1}} for a blank console, or one of your saved queries {{2}} to reopen it.",
                            shot: "t-console-wizard",
                        },
                        {
                            title: "Pick the connection at the top right",
                            body: "A blank console asks for a connection first: open **Select connection** {{1}} at the top right. The SQL editor opens once a connection and database are set.",
                            shot: "t-console-blank",
                        },
                        {
                            title: "Pick the database and schema",
                            body: "On servers with several databases, choose the **Database** {{2}} the queries run in, and the **Schema** {{3}} where the database has schemas (on PostgreSQL it becomes the search path, so `orders` means `public.orders` here). Change any of the three at any time without losing your SQL.",
                            shot: "t-console",
                        },
                    ],
                },
                {
                    t: "p",
                    text: "Click **+** next to the tabs for another query tab; each tab keeps its own SQL.",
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
                            "The plan icon next to **Run all** runs `EXPLAIN` inline; the gauge icon opens the [Query Profiler](/quickdb/tools/indexes)",
                        ],
                    ],
                },
                { t: "h3", text: "Scripts, procedures and several results" },
                {
                    t: "p",
                    text: "A script runs one statement at a time on the same session, so `SET`, `USE`, temporary tables and an open transaction carry over from one statement to the next. Stored procedures, functions and triggers stay whole: MySQL `DELIMITER` blocks, PostgreSQL `$$` bodies, `BEGIN … END` routines, SQL Server `GO` batches and Oracle blocks ended by `/`. The run stops at the first error and **Go to line N** jumps to the statement that failed.",
                },
                {
                    t: "p",
                    text: "Every result set comes back: a switcher above the grid shows one at a time, and **Messages** lists each statement with its rows returned or affected and its time. A `CALL` that returns rows and a query starting with `WITH` show those rows, and columns with the same name stay apart (`id`, `id (2)`).",
                },
                { t: "h2", text: "Work with the result" },
                {
                    t: "list",
                    items: [
                        "The header shows rows, columns and time {{2}}; hover the time to see how much was the database and how much the network.",
                        "**Filter rows** {{3}} narrows the result as you type. Click a column header to sort.",
                        "**Visualize** {{4}} sends the result to the [Visualization panel](/quickdb/visualize/charts).",
                        "**Export** {{5}} saves the result to a file (formats below).",
                        "Hover a column header to see that column's statistics in the result: distinct values, NULLs (with a percentage), minimum and maximum.",
                        "Right-click a row to **Copy row**, **Copy as JSON** or **Copy as INSERT**.",
                        "Large results are paged (choose the page size at the bottom right). Drag the divider to resize the result, or double-click it (or press **Maximize**) to give the grid the whole height. The grid stays smooth with 100,000+ rows.",
                    ],
                },
                {
                    t: "p",
                    text: "If a query returns no rows, the console lists the likely reasons (an inner join on unrelated columns, a WHERE or HAVING that filters everything, an OFFSET past the end) and offers **Ask AI why**.",
                },
                { t: "h3", text: "Export the result" },
                {
                    t: "p",
                    text: "**Export** saves every row of the result as **CSV**, **TSV**, **JSON**, **Excel (.xlsx)**, **SQL INSERTs** or a **Markdown table**. For bigger exports with more options (JSON Lines, HTML, XML, quoting, BOM, compression), use [Export → A query's result](/quickdb/data/import).",
                },
                { t: "shot", id: "console-12-export" },
                { t: "h2", text: "Query parameters" },
                {
                    t: "p",
                    text: "Use named parameters (`:status`, `:min_total`) or positional ones (`?`) instead of pasting values into the SQL. When you run the statement, a **Bind query parameters** dialog asks for each value; placeholders inside quoted strings are ignored.",
                },
                {
                    t: "code",
                    lang: "sql",
                    code: "SELECT id, customer_id, status, total\nFROM orders\nWHERE status = :status\n  AND total > :min_total\nORDER BY total DESC;",
                },
                {
                    t: "shot",
                    id: "console-09-params",
                    caption: "Fill in the values and click **Run**.",
                },
                { t: "h2", text: "Safety check before destructive SQL" },
                {
                    t: "p",
                    text: "Before running `DROP TABLE`, `DROP DATABASE` / `DROP SCHEMA`, `TRUNCATE`, or a `DELETE` / `UPDATE` with no `WHERE`, the console stops and asks **Potentially destructive SQL detected… Execute anyway?** Click **Cancel** and nothing runs. (Comments are ignored, so `-- DROP TABLE` doesn't trigger it.) The editor also underlines an UPDATE or DELETE without WHERE as you type.",
                },
                { t: "shot", id: "console-10-danger" },
                {
                    t: "tip",
                    text: "For a database that must never change, switch the console to **read-only** (below): then non-SELECT statements are refused outright.",
                },
                { t: "h2", text: "Toolbar" },
                {
                    t: "table",
                    head: ["Button", "What it does"],
                    rows: [
                        [
                            "**AI**",
                            "Opens the [AI SQL Assistant](/quickdb/ai/chat) with this query. Its menu has **Explain query (AI)** and **Optimize query (AI)**.",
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
                            "Inserts a ready-made starting statement (below).",
                        ],
                        [
                            "**Go to ▾**",
                            "Jumps to another QuickDB tool with this connection.",
                        ],
                    ],
                },
                { t: "h3", text: "Templates" },
                {
                    t: "p",
                    text: "**Templates…** inserts a starting point at the cursor: **SELECT top rows**, **INSERT row**, **UPDATE with WHERE**, **DELETE with WHERE**, **JOIN two tables**, **Count per group**, **Find duplicates**, **Pagination**, **Create table**, **Add column** and **Create index**. They use placeholder names (`your_table`, `column_name`) and standard SQL with `LIMIT`; replace the names, and adjust paging on engines such as SQL Server or Oracle that use `TOP` / `FETCH FIRST` instead. The linter and autocomplete help with both.",
                },
                { t: "shot", id: "console-11-templates" },
                { t: "h2", text: "Side panels" },
                {
                    t: "p",
                    text: "The strip on the right edge {{6}} opens four panels beside the editor: **Schema explorer** (search tables or columns, click a name to insert it), **Query history** ([[Ctrl/Cmd+Alt+E]]), **Saved queries** (load, rename, delete) and **SQL snippets** (insert one, or save the current SQL as a new snippet).",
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
                {
                    t: "clip",
                    id: "tour-query",
                    caption:
                        "Suggestions for keywords, tables and columns as you type.",
                },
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
            title: "Query Builder",
            lead: "Build SELECT queries without writing SQL: put tables on a canvas, link them, tick columns, and run.",
            blocks: [
                {
                    t: "clip",
                    id: "tour-builder",
                    caption:
                        "Two tables joined on their foreign key, a few columns, the result and its SQL.",
                },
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
                            title: "Check or link the join columns",
                            body: "When a foreign key links the new table to one already on the canvas (`orders.customer_id` → `customers.id`), QuickDB joins them on it for you. Otherwise, or to join on other columns, hover a column and click its link button {{1}}, then click the matching column on the other card {{2}}. A line labelled with the join type connects the two cards; the join can be **INNER**, **LEFT**, **RIGHT**, **FULL** or **CROSS**.",
                            shot: "builder-03-connect",
                        },
                        {
                            title: "Choose the columns",
                            body: "Tick the columns you want in the result; tick `*` to take every column of a table. Open **Columns & Where** on the left edge to set, per column, an aggregate, grouping, sort order and criteria (the WHERE), plus `LIMIT` and `OFFSET`.",
                        },
                        {
                            title: "Group and aggregate",
                            body: "Pick an aggregate for a column (COUNT, COUNT DISTINCT, SUM, AVG, MIN or MAX; COUNT can take `*`) or group by it, and the other shown columns join GROUP BY, so the query is accepted by PostgreSQL, SQL Server, Oracle and MySQL's `ONLY_FULL_GROUP_BY` alike. Aggregates get readable names (`sum_total`, `count`). Sorting an aggregated column sorts by the aggregate, a grid filter on it becomes a HAVING condition, and each **HAVING** condition picks its own aggregate. SQL you edit into several statements runs as a script.",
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
                        "**Visualize**: chart the result in the [Visualization panel](/quickdb/visualize/charts).",
                        "**Save** / **Saved**: keep builder queries and reopen them later.",
                        "INSERT, UPDATE and DELETE modes write values the way each column expects (numbers stay numbers, `NULL` is NULL, `=NOW()` passes an expression through) and ask before running, with an extra warning when there is no WHERE.",
                        "On engines without SQL (MongoDB, Redis, Kafka…) the builder runs its SELECT over a snapshot of the tables involved, and sends simple writes to the engine's own API.",
                    ],
                },
            ],
        },
        {
            slug: "query/history",
            title: "Query History",
            lead: "Find any query you ran before, with its connection and time, and run it again.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-history",
                    caption:
                        "An entry's details on hover, then opening it in the Query Console.",
                },
                {
                    t: "p",
                    text: "Every query you run is recorded with its connection and time (unless you turn off `quickdb.saveHistory`). Open it in two places:",
                },
                {
                    t: "list",
                    items: [
                        "In a console: the history panel on the right {{1}}, or [[Ctrl/Cmd+Alt+E]]. Click an entry to load it into the editor, or copy it; **Clear** empties the history (after a confirmation).",
                        "In the sidebar: the **Query History** view. Right-click an entry for **Open in Query Console**, **Copy Query** or **Ask AI About Query (Chat)**.",
                    ],
                },
                { t: "shot", id: "console-06-history" },
                {
                    t: "tip",
                    text: "Queries you want to keep under a name belong in [Saved Queries](/quickdb/query/saved); reusable fragments in [SQL Snippets](/quickdb/query/snippets).",
                },
            ],
        },
        {
            slug: "query/saved",
            title: "Saved Queries",
            lead: "Keep the queries you reuse under a name, and reopen them from the sidebar, a console or the query library.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-saved",
                    caption:
                        "Opening a saved query: pick a connection and it opens in the console.",
                },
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
                { t: "h2", text: "The query library (Workspaces)" },
                {
                    t: "p",
                    text: "**QuickDB: Workspaces (Shared Queries)** shows your saved queries as a library with the full SQL of each. Click **Open** on **Local Library**. The library and the Saved Queries view are the same list, so a query saved in either place shows up in both.",
                },
                {
                    t: "list",
                    items: [
                        "**+ Share query** {{1}} adds a query: a name and the SQL.",
                        "**Run** {{2}} opens the query in a [SQL Console](/quickdb/query/console), ready to run (it asks which connection to use if you have more than one).",
                        "**✕** deletes the query (after a confirmation).",
                    ],
                },
                { t: "shot", id: "workspaces-01-library" },
                {
                    t: "note",
                    text: "Creating or joining a shared workspace with a code, and comments on queries, need the optional team service, which isn't part of the local release. Everything else here works offline.",
                },
            ],
        },
    ],
};
