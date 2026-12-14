import type { DocPage } from "../types";

/*
 * One page per entry in QuickDB's Tools view that used to share a page with
 * another tool. Screenshots prefixed "t-" are QuickDB against a PostgreSQL
 * "shop" database, so the full picker row (Connection → Database → Schema →
 * Table) is visible; on SQLite only the Connection (and Table) pickers show.
 */

const PICKERS =
    "The pickers at the top right work the same in every tool: **Connection** first; then **Database** on servers that hold several databases (PostgreSQL, MySQL, SQL Server, ClickHouse, Snowflake…), and **Schema** when the database has schemas; then **Table** for tools that work on one table. Each picker appears once the one before it is set, and a file database such as SQLite only shows **Connection** (and **Table**).";

export const TOOL_PAGES: DocPage[] = [
    /* ── Query ─────────────────────────────────────────────────────── */
    {
        slug: "query/aggregation",
        title: "Aggregation Builder",
        lead: "Group and summarise a table without writing SQL: pick what to group by and what to count or add up, and QuickDB writes and runs the query.",
        blocks: [
            {
                t: "clip",
                id: "tool-aggregation",
                caption:
                    "Grouping orders by status and running the aggregation.",
            },
            {
                t: "p",
                text: "Open it from the Tools view (**Query → Aggregation Builder**) or run **QuickDB: Aggregation Builder**.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the table at the top right",
                        body: "Choose the **Connection** {{1}}, the **Database** {{2}} and **Schema** {{3}} if asked, then the **Table** {{4}}. The left column fills with the building blocks for that table.",
                        shot: "t-agg",
                    },
                    {
                        title: "Choose what to group by",
                        body: "Under **Group by** {{7}}, pick one or more columns, for example `status`. Each distinct value becomes one result row.",
                    },
                    {
                        title: "Choose the aggregates",
                        body: "**Aggregates** starts with `COUNT(*)`. Click **+ Add** for more and pick the function (**COUNT**, **SUM**, **AVG**, **MIN**, **MAX**) and the column, for example `SUM(total)`.",
                    },
                    {
                        title: "Narrow and sort (optional)",
                        list: [
                            "**Where (filters)**: keep only some rows before grouping, for example `status <> 'cancelled'`.",
                            "**Having (on aggregates)**: keep only some groups after grouping, for example `COUNT(*) > 100`.",
                            "**Order by**: sort on a column or an aggregate, **ASC** or **DESC**.",
                            "**Limit**: how many groups to return (100 by default).",
                        ],
                    },
                    {
                        title: "Run it",
                        body: "The SQL is shown above the result and updates as you build. Click **Run** {{5}} to execute it; the result grid shows one row per group. **Copy SQL** copies the statement and **Open in Console** {{6}} opens it in a [SQL Console](/quickdb/query/console) to keep editing.",
                    },
                ],
            },
            { t: "note", text: PICKERS },
            {
                t: "tip",
                text: "On engines without SQL aggregates (MongoDB, Redis, Kafka, vector stores…) the builder reads up to 20,000 rows the engine's own way and aggregates them itself; the result says when it came from a sample.",
            },
        ],
    },
    {
        slug: "query/pivot",
        title: "Pivot Table",
        lead: "Cross-tab a table into a grid: one row per value of one column, one column per value of another, and a count, sum or average in each cell.",
        blocks: [
            {
                t: "clip",
                id: "tool-pivot",
                caption:
                    "Orders pivoted by status, with the sum of their totals.",
            },
            {
                t: "p",
                text: "Open it from the Tools view (**Query → Pivot Table**) or run **QuickDB: Pivot Table**.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the table and load its rows",
                        body: "At the top right choose the **Connection** {{1}}, **Database** {{2}}, **Schema** {{3}} and **Table** {{4}}. The number beside **Load** {{5}} is how many rows to read (5,000 by default, up to 50,000); click **Load**. The count of loaded rows shows on the right.",
                        shot: "t-pivot",
                    },
                    {
                        title: "Build the grid",
                        body: "Fill the four fields {{6}}:",
                        list: [
                            "**Rows**: the column whose values become the grid's rows, for example `status`.",
                            "**Columns** (optional): a second column whose values become the grid's columns, for example `country`. Leave it on **(none)** for a single column of totals.",
                            "**Aggregate**: **Count**, **Sum**, **Average**, **Min** or **Max**.",
                            "**Value**: the numeric column to aggregate (not needed for Count), for example `total`.",
                        ],
                    },
                    {
                        title: "Read it",
                        body: "The grid recalculates as you change any field. In the example, each order status shows the sum of its order totals.",
                    },
                ],
            },
            {
                t: "note",
                text: "The pivot is calculated from the rows you loaded. For a table with more rows than the limit, raise the limit or use the [Aggregation Builder](/quickdb/query/aggregation), which lets the database do the grouping.",
            },
        ],
    },
    {
        slug: "query/snippets",
        title: "SQL Snippets",
        lead: "A library of reusable SQL with names, descriptions and tags, available in every console.",
        blocks: [
            {
                t: "clip",
                id: "tool-snippets",
                caption:
                    "Filtering the snippet library, then starting a snippet of your own.",
            },
            {
                t: "p",
                text: "Snippets are reusable SQL with a name, description and tags. QuickDB starts you off with worked examples: newest rows, counts per group, duplicate finder, joins, monthly totals, NULL audits, running totals and a safe preview-before-DELETE.",
            },
            { t: "h2", text: "The snippet library" },
            {
                t: "steps",
                items: [
                    {
                        title: "Open it",
                        body: "Click **Query → SQL Snippets** in the Tools view, or run **QuickDB: SQL Snippets**. The library opens in its own tab.",
                        shot: "tools-snippets",
                    },
                    {
                        title: "Find a snippet",
                        body: "Type in **Filter…** to search names, descriptions and SQL, or click a tag.",
                    },
                    {
                        title: "Use it",
                        body: "**Insert at cursor** puts it into the console you used last; **Copy** copies the SQL.",
                    },
                    {
                        title: "Create or change one",
                        body: "**New** opens the form: a **Name** (for example *Find duplicate emails*), a **Description**, **Tags** (pick existing ones or type new ones) and the **SQL**. **Save** stores it; **Edit** and **Delete** work on any snippet.",
                    },
                ],
            },
            { t: "h2", text: "Snippets inside a console" },
            {
                t: "list",
                items: [
                    "In a [SQL Console](/quickdb/query/console), open the snippets panel {{1}} on the right edge and click a snippet to insert it at the cursor.",
                    "To keep the SQL you are writing, use the save form at the top of the same panel: a **Snippet name**, an optional description, and tags.",
                ],
            },
            { t: "shot", id: "console-07-snippets" },
        ],
    },

    /* ── Import / Export & Backup ──────────────────────────────────── */
    {
        slug: "data/import",
        title: "Import Database",
        lead: "Load a file into a database: SQL scripts and dumps, SQLite files, CSV, JSON and Excel, with a preview and column mapping.",
        blocks: [
            {
                t: "clip",
                id: "tool-import",
                caption:
                    "Choosing what to import: this database's backups, or every database's.",
            },
            {
                t: "p",
                text: "Import, Export, Backup, Restore and Transfer are one panel with five tabs. Open the Import tab from the Tools view (**Import / Export & Backup → Import Database**), with **QuickDB: Import Database**, or from a connection's right-click menu.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick where the data goes",
                        body: "The **Import** tab {{1}} is selected at the top right. Under the title, pick the **Connection** {{2}} and the **Database** {{3}} to import into (and a schema, if the engine has them).",
                        shot: "t-import",
                    },
                    {
                        title: "Choose a file",
                        body: "Click **Browse for a file…** {{4}}, or pick one of the **QuickDB backups** {{5}} listed on the right. QuickDB looks at the file's real format, not just its extension: `.sql` / `.sql.gz` scripts, PostgreSQL `pg_dump` archives (custom, tar or a directory: pick its `toc.dat`), SQLite database files, JSON, JSON Lines, Excel and CSV.",
                    },
                    {
                        title: "Check the reading options and preview (CSV / JSON)",
                        body: "Delimiter (comma, semicolon, tab or pipe), header row, encoding (including Windows-1252 and UTF-16), quote character, trimming, lines to skip and the NULL marker. The live preview suggests a type for each column.",
                        shot: "io-import",
                    },
                    {
                        title: "Map the columns",
                        body: "Into an existing table, columns are matched by name; change or skip any of them. Into a new table, set the column names and types.",
                    },
                    {
                        title: "Choose how rows meet existing ones",
                        body: "**Insert**, **Skip** duplicates, **Upsert** or **Update only**, on the key columns you pick (QuickDB uses `ON DUPLICATE KEY` on MySQL, `ON CONFLICT` on PostgreSQL and SQLite, `MERGE` on SQL Server and Oracle).",
                    },
                    {
                        title: "Decide what happens on errors, then import",
                        body: "**Continue past errors**, **Stop at the first error**, or **All or nothing** in one transaction (PostgreSQL, SQLite, MySQL). Replacing or emptying an existing table always asks first. Progress is shown while it runs.",
                    },
                ],
            },
            {
                t: "tip",
                text: "For one table, right-click it in the sidebar and choose **Import Data**. A QuickDB backup is restored with [Restore Database](/quickdb/data/restore).",
            },
        ],
    },
    {
        slug: "data/export",
        title: "Export Database",
        lead: "Save tables, or a query's result, as SQL, JSON, CSV, Excel, JSON Lines, HTML, XML or Markdown.",
        blocks: [
            {
                t: "clip",
                id: "tool-export",
                caption: "Exporting every table as CSV files.",
            },
            {
                t: "p",
                text: "Open it from the Tools view (**Import / Export & Backup → Export Database**), with **QuickDB: Export Database**, or from a connection's right-click menu.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the database",
                        body: "With the **Export** tab {{1}} selected, choose the **Connection** {{2}} and **Database** {{3}} under the title. The counters on the right show how many tables and rows are selected.",
                        shot: "t-export",
                    },
                    {
                        title: "Choose what to export",
                        body: "Under **Export from** {{5}}, keep **Tables** and tick the ones you want {{4}} (**Select all** / **Clear**, or filter by name), or switch to **A query's result** to export the rows a SELECT returns.",
                    },
                    {
                        title: "Choose the format",
                        body: "Under **Output format** {{6}}:",
                        list: [
                            "**SQL** (recommended): schema plus INSERT statements that restore on the same engine, with indexes, constraints and foreign keys after the data. Options: schema / data / both, DROP, IF NOT EXISTS, rows per INSERT, a transaction, `.sql.gz` compression, and upserts so the file replays over existing rows.",
                            "**JSON**: one file with all tables. **JSON Lines**: one object per line, one file per table.",
                            "**CSV**: one file per table in a folder; choose the delimiter, the quote policy, LF or CRLF line endings, and a UTF-8 BOM for Excel.",
                            "**Excel**: one workbook, one sheet per table.",
                            "**HTML**, **XML** and **Markdown** for reading and sharing.",
                        ],
                    },
                    {
                        title: "Export",
                        body: "Click the export button at the bottom and pick where to save. Progress is shown, and you can cancel.",
                        shot: "io-export",
                    },
                ],
            },
            {
                t: "tip",
                text: "For one table, right-click it and choose **Export Data (CSV/JSON)**. The table viewer's **CSV** and **JSON** buttons export just the rows on screen.",
            },
        ],
    },
    {
        slug: "data/backup",
        title: "Backup Database",
        lead: "Take a timestamped backup of a database, compressed, with old backups cleaned up for you.",
        blocks: [
            {
                t: "clip",
                id: "tool-backup",
                caption:
                    "Backing up a whole database to a compressed SQL script.",
            },
            {
                t: "p",
                text: "Open it from the Tools view (**Import / Export & Backup → Backup Database**) or run **QuickDB: Backup Database**.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the database",
                        body: "Under the title choose the **Connection** {{1}} and **Database** {{2}}.",
                        shot: "t-backup",
                    },
                    {
                        title: "Pick the tables",
                        body: "Every table is ticked by default {{3}}; untick any you don't need.",
                    },
                    {
                        title: "Check where it goes",
                        body: "**Backup folder** {{4}} shows the folder (the `quickdb.backupDir` setting, a “QuickDB Backups” folder in your home directory by default); **Change…** picks another. Each backup is a new timestamped file named after the connection and database.",
                    },
                    {
                        title: "Set the options",
                        body: "Under **Backup options** {{5}}:",
                        list: [
                            "**Compress (.gz)**: usually 5 to 10 times smaller; Restore reads it directly.",
                            "**Keep**: for example **The newest 10 backups**. Older backups of this database are deleted after a successful backup; other files are never touched.",
                            "**Schema only**: table definitions without rows.",
                            "**Advanced options…** for the rest of the SQL export settings.",
                        ],
                    },
                    {
                        title: "Back up",
                        body: "Click the backup button. Earlier backups of this database are listed underneath, ready for [Restore Database](/quickdb/data/restore).",
                        shot: "io-backup",
                    },
                ],
            },
            {
                t: "note",
                text: "MongoDB backups use canonical Extended JSON, so ObjectId, Date, Decimal128 and Long values survive the round trip.",
            },
        ],
    },
    {
        slug: "data/restore",
        title: "Restore Database",
        lead: "Load a backup or a dump into a database, all-or-nothing where the engine allows it.",
        blocks: [
            {
                t: "clip",
                id: "tool-restore",
                caption:
                    "Picking a backup to restore and the options for tables that already exist.",
            },
            {
                t: "p",
                text: "Open it from the Tools view (**Import / Export & Backup → Restore Database**) or run **QuickDB: Restore Database from Backup**.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick where to restore",
                        body: "With the **Restore** tab {{1}} selected, choose the **Connection** {{2}} and **Database** {{3}} under the title. It can be a different database or server from the one the backup came from.",
                        shot: "t-restore",
                    },
                    {
                        title: "Choose a backup",
                        body: "Pick one from **QuickDB backups** {{5}} on the right (**This database** or **All databases**), or **Browse for a file…** {{4}}: QuickDB backups, `.sql` / `.sql.gz` scripts, `pg_dump` archives and SQLite files.",
                    },
                    {
                        title: "Decide about existing tables",
                        body: "When the backup creates tables that already exist, choose to keep them (the file's rows are added) or replace them (dropped and recreated, after a confirmation that lists each table).",
                    },
                    {
                        title: "Restore",
                        body: "QuickDB asks for confirmation, runs the file, and reports exactly what failed, if anything.",
                    },
                ],
            },
        ],
    },
    {
        slug: "data/transfer",
        title: "Transfer Data",
        lead: "Copy tables to another database, on the same engine or a different one (MySQL ↔ PostgreSQL ↔ SQLite…).",
        blocks: [
            {
                t: "clip",
                id: "tool-transfer",
                caption:
                    "Picking the target connection and the tables to copy.",
            },
            {
                t: "p",
                text: "Open it from the Tools view (**Import / Export & Backup → Transfer Data**) or run **QuickDB: Transfer Data to Another Database**.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the source",
                        body: "Under the title choose the **Connection** {{1}} and **Database** {{2}} to copy from, then tick the tables {{3}}.",
                        shot: "t-transfer",
                    },
                    {
                        title: "Pick the target",
                        body: "Under **Copy to** {{4}} choose the target connection, database and schema. Here the shop tables go to `shop_staging` on the same server; the panel says whether column types are kept as they are (same engine) or mapped.",
                    },
                    {
                        title: "Choose what to do with what is already there",
                        body: "Under **Transfer options** {{5}}:",
                        list: [
                            "**If a table already exists on the target**: **Add rows**, **Empty it first** or **Recreate**. Missing tables are always created; emptying or dropping asks for confirmation first.",
                            "**Rows whose key already exists**: **Insert (fail)**, **Skip** or **Update**.",
                            "**Rows per statement** (500 by default) and **On error**: **Continue** or stop.",
                        ],
                    },
                    {
                        title: "Copy",
                        body: "Click **Copy N tables**. QuickDB maps column types, keeps primary keys and converts values (booleans, binary, JSON, dates).",
                    },
                ],
            },
            {
                t: "note",
                text: "Transfer copies columns, primary keys and rows (in key order). Other indexes, foreign keys and views stay behind; for an exact same-engine copy use [Backup](/quickdb/data/backup) and [Restore](/quickdb/data/restore).",
            },
        ],
    },

    /* ── Insights & Health ─────────────────────────────────────────── */
    {
        slug: "tools/health",
        title: "Database Health",
        lead: "See which tables are biggest: every table's row count and size, and the database totals.",
        blocks: [
            {
                t: "clip",
                id: "tool-health",
                caption:
                    "Loading every table's row count and size, with the database totals.",
            },
            {
                t: "p",
                text: "Open it from the Tools view (**Insights & Health → Database Health**) or run **QuickDB: Database Health**.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the database at the top right",
                        body: "Choose the **Connection** {{1}}, then the **Database** {{2}} and **Schema** {{3}}, and click **Load** {{4}}.",
                        shot: "t-health",
                    },
                    {
                        title: "Read the totals",
                        body: "The cards {{5}} show how many tables there are, the total number of rows and the total size on disk.",
                    },
                    {
                        title: "Read the table list",
                        body: "Each table {{6}} has its rows, its size and a bar for its share of the database. Sort by size, rows or name, or type in **Filter tables…** to narrow the list.",
                    },
                ],
            },
            {
                t: "p",
                text: "MySQL, PostgreSQL and SQL Server report rows and on-disk size (data plus indexes) per table; SQLite, CSV and Excel, MongoDB (collStats), Redis (memory per key), Elasticsearch, Kafka, RabbitMQ and ClickHouse report sizes their own way; any other engine gets row counts.",
            },
            {
                t: "tip",
                text: "Found a big table? [Data Profile](/quickdb/tools/profile) shows what is inside each of its columns, and [Index Analysis](/quickdb/tools/indexes) shows whether its indexes pull their weight.",
            },
        ],
    },
    {
        slug: "tools/profile",
        title: "Data Profile",
        lead: "See what is inside every column of a table: how complete it is, how many distinct values it has, and its minimum and maximum.",
        blocks: [
            {
                t: "clip",
                id: "tool-profile",
                caption:
                    "Profiling a table: completeness, nulls, distinct values and range per column.",
            },
            {
                t: "p",
                text: "Open it from the Tools view (**Insights & Health → Data Profile**) or run **QuickDB: Profile Table Data**.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the table",
                        body: "At the top right choose the **Connection** {{1}}, **Database** {{2}}, **Schema** {{3}} and **Table** {{4}}. Profiling starts as soon as you pick the table; **Profile** {{5}} runs it again.",
                        shot: "t-profile",
                    },
                    {
                        title: "Read each column",
                        body: "One row per column {{6}}, under a line with the table's row and column counts:",
                        list: [
                            "**Type**: the column's database type.",
                            "**Completeness**: the share of rows where it is not NULL, with a bar.",
                            "**Nulls**: how many rows are NULL.",
                            "**Distinct**: how many different values it holds.",
                            "**Min / Max**: the smallest and largest value (numbers, dates and text alike).",
                        ],
                    },
                ],
            },
            {
                t: "tip",
                text: "The profile marks columns worth a second look: **All values distinct (candidate key)** and **Single value across all rows**. A column that is mostly NULL may be unused. For a fuller report with suggested fixes, try [AI Data Quality](/quickdb/ai/quality).",
            },
            {
                t: "note",
                text: "Distinct counts scan the whole table, so they can be slow on very large tables; up to 80 columns are profiled. SQL engines profile with one aggregate query. Engines without SQL aggregates (MongoDB, Redis, Kafka, vector stores…) are profiled from up to 20,000 rows, and the result says so.",
            },
        ],
    },
    {
        slug: "tools/indexes",
        title: "Index Analysis",
        lead: "Find indexes that cost you writes and disk space without helping reads: duplicates, and indexes made redundant by a wider one.",
        blocks: [
            {
                t: "clip",
                id: "tool-indexes",
                caption:
                    "Loading the index analysis, then only the indexes with issues.",
            },
            {
                t: "p",
                text: "Open it from the Tools view (**Insights & Health → Index Analysis**) or run **QuickDB: Index Analysis**.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the database and load",
                        body: "At the top right choose the **Connection** {{1}}, **Database** {{2}} and **Schema** {{3}}, then click **Load** {{4}}.",
                        shot: "t-index",
                    },
                    {
                        title: "Read the summary",
                        body: "The counter {{6}} shows how many indexes there are and how many are flagged. **Only issues** {{5}} hides the healthy ones; the filter box narrows by table or index name.",
                    },
                    {
                        title: "Check the flagged indexes",
                        body: "Indexes are listed per table with their kind (**unique** or ordinary) and columns. Two kinds of waste are flagged:",
                        list: [
                            "**duplicate**: the same columns as another index on the table. In the example, `idx_products_category` and `idx_products_category_dup` both index `category_id`: drop one.",
                            "**redundant**: its columns are the leading part (a left prefix) of a wider index, which can usually serve the same queries. `idx_orders_customer (customer_id)` is covered by `idx_orders_customer_created (customer_id, created_at)`.",
                        ],
                    },
                ],
            },
            {
                t: "note",
                text: "Unique indexes are never flagged, because they enforce a rule as well as speed up lookups. Index Analysis doesn't suggest new indexes; for suggestions based on how a table is queried, use the [AI Advisor](/quickdb/ai/advisor).",
            },
        ],
    },
    {
        slug: "tools/profiler",
        title: "Query Profiler",
        lead: "See how the database runs a query: the execution plan as a tree, with estimated and actual rows and the time each step takes.",
        blocks: [
            {
                t: "clip",
                id: "tool-profiler",
                caption: "Explain Analyze on a join query.",
            },
            {
                t: "p",
                text: "Open it from the Tools view (**Insights & Health → Query Profiler**), run **QuickDB: Query Profiler**, or click the profile icon in a [SQL Console](/quickdb/query/console) to profile the query you are writing.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the database",
                        body: "At the top right choose the **Connection** {{1}}, **Database** {{2}} and **Schema** {{3}}.",
                        shot: "t-profiler",
                    },
                    {
                        title: "Paste the query",
                        body: "Type or paste a SELECT into the box {{6}}.",
                    },
                    {
                        title: "Explain or Explain Analyze",
                        list: [
                            "**Explain** {{4}} asks the database for its estimated plan without running the query.",
                            "**Explain Analyze** {{5}} runs the query to capture real row counts and timings; it is only allowed for read-only SELECTs.",
                        ],
                    },
                    {
                        title: "Read the plan",
                        body: "Each node of the tree is one step (Sort, Aggregate, Hash Join, Seq Scan on a table…) with its cost and the estimated against the actual rows and time. A big gap between estimated and actual rows, or a Seq Scan over a large table, is where to look first. Above the tree: the execution time, planning time and the round trip (including the network), where the engine reports them. **EXPLAIN statement** shows exactly what QuickDB ran.",
                    },
                ],
            },
            {
                t: "p",
                text: "Plans are available for PostgreSQL and MySQL, Oracle (`EXPLAIN PLAN`, or actual rows and timings with `ALLSTATS LAST`), SQL Server (estimated or actual XML plans), Snowflake, DuckDB, SQLite, ClickHouse, Trino, Druid, Pinot and Vertica, MongoDB (`explain` with executionStats) and Elasticsearch (the profile API).",
            },
        ],
    },
    {
        slug: "tools/monitor",
        title: "Server Monitor",
        lead: "Watch what the server is doing right now: connections, uptime, active queries, and every running session, with a Kill button.",
        blocks: [
            {
                t: "clip",
                id: "tool-monitor",
                caption:
                    "Running queries, refreshed by hand and then every 3 seconds.",
            },
            {
                t: "p",
                text: "Open it from the Tools view (**Insights & Health → Server Monitor**) or run **QuickDB: Server Monitor**.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the connection",
                        body: "Choose the **Connection** {{1}} at the top right; the monitor looks at the whole server, so there is no database picker. Click **Refresh** {{2}}, or turn on **Auto (3s)** {{3}} to refresh every three seconds.",
                        shot: "t-monitor",
                    },
                    {
                        title: "Read the status",
                        body: "The cards {{4}} show active connections (out of the server's maximum), uptime since the last restart, how many queries are running and the server version. PostgreSQL also shows commits, rollbacks and the cache hit ratio.",
                    },
                    {
                        title: "Check running queries",
                        body: "**Active processes** {{5}} lists each session that is running something, with its user, state, duration and query. On servers that allow it, **Kill** stops one (after a confirmation).",
                    },
                ],
            },
            {
                t: "p",
                text: "Kill works on MySQL, PostgreSQL and SQL Server sessions, MongoDB operations (killOp), Redis clients (CLIENT KILL), Elasticsearch tasks, RabbitMQ connections and ClickHouse queries (KILL QUERY). Stopping a session is its own plan action, **Stop sessions**: without it Kill shows a 🔒 (or is hidden), and `KILL` or `pg_terminate_backend` in the SQL Console is refused the same way.",
            },
            {
                t: "shot",
                id: "tools-monitor",
                caption:
                    "On SQLite, Server Monitor shows file statistics (size, pages, page size) instead of sessions.",
            },
            {
                t: "tip",
                text: "To keep a history of these numbers over time, with charts and alerts, watch the connection in [Monitoring History](/quickdb/tools/monitoring).",
            },
        ],
    },

    /* ── Design & Generate ─────────────────────────────────────────── */
    {
        slug: "schema/code",
        title: "Code Generator",
        lead: "Turn tables into typed code: TypeScript, Zod, Prisma, Drizzle, TypeORM, Pydantic, SQLAlchemy, Django, Go, Rust, Java, C#, GraphQL, JSON Schema or SQL DDL.",
        blocks: [
            {
                t: "clip",
                id: "tool-codegen",
                caption: "Choosing tables and generating a Prisma schema.",
            },
            {
                t: "p",
                text: "Open it from the Tools view (**Design & Generate → Code Generator**) or run **QuickDB: Generate Code from Schema…**.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the schema",
                        body: "At the top right choose the **Connection** {{1}}, **Database** {{2}} and **Schema** {{3}}. The tables and views appear on the left.",
                        shot: "t-codegen",
                    },
                    {
                        title: "Tick the tables",
                        body: "Tick tables {{4}} one by one, filter them by name, or use **All tables** / **None**. The code on the right updates as you tick.",
                    },
                    {
                        title: "Pick the target",
                        body: "Use the target picker above the code: **TypeScript** types, **Zod**, **Prisma**, **Drizzle**, **TypeORM**, **Pydantic**, **SQLAlchemy 2.0**, **Django**, **Go** structs, **Rust** structs, **Java JPA**, **C# EF Core**, **GraphQL** SDL, **JSON Schema** or **SQL DDL**.",
                    },
                    {
                        title: "Set the options",
                        list: [
                            "**Native names** or **Column names**, **Singular classes**, **Relations** and **Comments**.",
                            "How types come out: **NULL** as `T | null` or optional, **Dates** as `Date` or string, **64-bit ints** as number, string or bigint, **Decimals** as string or number.",
                        ],
                    },
                    {
                        title: "Use the code",
                        body: "**Copy** it, **Open in editor**, or **Save…** to one file or one file per entity in a folder.",
                    },
                ],
            },
            {
                t: "p",
                text: "Types are read exactly per engine (MySQL `tinyint(1)` → boolean, unsigned ranges, `DECIMAL(p,s)`, PostgreSQL enums and domains, ClickHouse `Nullable` / `LowCardinality`…), with identity and generated columns, defaults, arrays, composite keys and relations from foreign keys. Insert types (`NewCustomer` in the example) leave generated columns out and make defaulted columns optional.",
            },
        ],
    },
    {
        slug: "schema/docs",
        title: "Schema Docs",
        lead: "A browsable data dictionary of a schema: every table, column, key, index and relationship, exportable as Markdown, HTML or JSON.",
        blocks: [
            {
                t: "clip",
                id: "tool-schemadocs",
                caption: "Generating schema docs and opening a table's page.",
            },
            {
                t: "p",
                text: "Open it from the Tools view (**Design & Generate → Schema Docs**) or run **QuickDB: Generate Schema Docs…**.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the schema and generate",
                        body: "At the top right choose the **Connection** {{1}}, **Database** {{2}} and **Schema** {{3}}. Tick **Exact row counts** {{4}} to `COUNT(*)` every table instead of using the catalog's estimate (slower on big tables), and **DDL** {{5}} to include each table's CREATE statement. Click **Generate** {{6}} (**Read again** later).",
                        shot: "t-schemadocs",
                    },
                    {
                        title: "Browse the overview",
                        body: "Counts of tables, views, columns, foreign keys, indexes and routines, the total rows and size, then every table with its columns, rows, size and links, and the largest tables.",
                    },
                    {
                        title: "Open a table",
                        body: "Pick it on the left: its columns with PK / FK / UQ / index badges, foreign keys and the tables that reference it (click to follow), constraints, indexes, triggers, view definitions and its DDL.",
                    },
                    {
                        title: "Export it",
                        body: "Choose **Markdown** (tick **ER diagram (Mermaid)** to include a diagram), a self-contained **HTML** page with search, or **JSON**; then **Copy**, **Open in editor** or **Save…**. **✨ Describe tables with AI** writes a description for each table.",
                    },
                ],
            },
        ],
    },
    {
        slug: "schema/migrations",
        title: "Migration Generator",
        lead: "Write a migration that recreates a schema from the database's own DDL, with its down script, in the format of your migration tool.",
        blocks: [
            {
                t: "clip",
                id: "tool-migration",
                caption:
                    "Reading the schema, then a migration in Prisma Migrate format.",
            },
            {
                t: "p",
                text: "Open it from the Tools view (**Design & Generate → Migration Generator**) or run **QuickDB: Generate Migration…**.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Read the schema",
                        body: "At the top right choose the **Connection** {{1}}, **Database** {{2}} and **Schema** {{3}}, then click **Read schema** {{4}} (**Read again** after changes).",
                        shot: "t-migration",
                    },
                    {
                        title: "Pick what to include",
                        body: "Tick objects on the left, or filter by kind (**Extensions**, **Types**, **Sequences**, **Tables**, **Views**, **Routines**). A table brings the types, sequences and functions it needs, and the generator warns when a foreign key's table is left out. Above the code, **Tables**, **Indexes** and **Foreign keys** switch whole groups on or off.",
                    },
                    {
                        title: "Choose the format and name",
                        body: "Plain up / down **SQL scripts**, **Flyway**, **Liquibase** (a changeset per object, with rollbacks), **golang-migrate**, **goose**, **dbmate**, **Prisma Migrate**, **Drizzle Kit**, **Knex**, **TypeORM** or **Alembic**. Set the migration **name** and the version / timestamp used in the file names.",
                    },
                    {
                        title: "Save the files",
                        body: "The up and down files appear as tabs. **Copy**, **Open in editor**, or **Save** them (two files for most formats).",
                    },
                ],
            },
            {
                t: "p",
                text: "The migration recreates the schema on an empty database in a safe order: extensions, enum and domain types, sequences, tables, routines, views in dependency order, indexes, foreign keys last (so cycles work), triggers and comments. To migrate one database to match another, use [Schema Compare](/quickdb/schema/compare) instead.",
            },
        ],
    },

    /* ── Security ──────────────────────────────────────────────────── */
    {
        slug: "tools/users",
        title: "Users & Privileges",
        lead: "See what every database user and role can do, object by object, and change it without writing SQL: grant, revoke, role membership, create, edit and drop, always seeing the statements first.",
        blocks: [
            {
                t: "clip",
                id: "tool-users",
                caption: "A role's grants, then the Row Security (RLS) tab.",
            },
            {
                t: "p",
                text: "Open it from the Tools view (**Security → Users & Privileges**) or run **QuickDB: Users & Privileges**.",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the connection",
                        body: "Choose the **Connection** {{1}} at the top right; **Refresh** {{2}} reloads the list. The full editor below works on MySQL / MariaDB and PostgreSQL / CockroachDB.",
                        shot: "t-users",
                    },
                    {
                        title: "Browse users and roles",
                        body: "The **Users & Roles** tab lists every account; search by name, host or attribute, and filter to **Users**, **Roles** or **Super** users (built-in accounts are hidden until you tick **Show built-in**). Select one {{4}} to see its sign-in state, connection limit, password expiry and a count of its privileges, then its **Privileges** object by object (server, database, schema, table, columns, sequences, functions; ★ marks WITH GRANT OPTION), the roles it is a **Member of** and its full script.",
                    },
                    {
                        title: "Grant and revoke",
                        list: [
                            "**+ Grant** opens the grant builder: choose what it is on (database, schema, all tables in a schema, a table, columns, sequences, functions), pick the object from the server's own lists, tick privileges from the engine's list, and add **With grant option**. On PostgreSQL, **Also objects created later** adds the matching default privileges.",
                            "The statements preview live under the builder; **Grant** or **Revoke** runs them.",
                            "Close a privilege's tag to revoke just that one, or use the bin on a row to revoke everything on that object; **+** on a row grants more on it.",
                            "**Member of** adds or removes role membership, with **Admin option**.",
                        ],
                    },
                    {
                        title: "Create, edit and drop",
                        list: [
                            "**Create user or role** {{3}}: name, password (or generate one), on MySQL the host (`%` by default); on PostgreSQL LOGIN, CREATEDB, CREATEROLE and the other flags, connection limit, valid until and the roles to join.",
                            "**Edit** renames the account and changes its password, flags, limits and expiry; **Block sign-in** locks it (MySQL) or removes LOGIN (PostgreSQL).",
                            "**Drop** removes it. On PostgreSQL it can first reassign or drop what the role owns, which DROP ROLE otherwise refuses.",
                        ],
                        body: "Every change shows the exact statements, passwords masked, and waits for your confirmation before it runs.",
                    },
                    {
                        title: "Check row-level security",
                        body: "The **Row Security (RLS)** tab {{1}} lists the policies where the engine has them (PostgreSQL): table, policy name {{2}}, command, roles, and the `USING` / `WITH CHECK` expressions.",
                        shot: "t-users-rls",
                    },
                ],
            },
            {
                t: "warn",
                text: "Grants and policies are read from the database the connection opens. For a connection that browses all databases, that is the server's default database (`postgres` on PostgreSQL), so table grants in other databases don't show. Set **Database** in the [connection's settings](/quickdb/connections/manage) to see that database's grants.",
            },
            {
                t: "shot",
                id: "tools-users",
                caption:
                    "Where a concept doesn't exist, the panel says why: SQLite has no users; access is controlled by the file's permissions.",
            },
            {
                t: "p",
                text: "Besides SQL servers, this works on MongoDB (users and privileges), Redis ACLs, RabbitMQ users and vhost permissions, Elasticsearch security users, Kafka ACLs and ClickHouse.",
            },
        ],
    },

    /* ── AI ────────────────────────────────────────────────────────── */
    {
        slug: "ai/sql",
        title: "AI SQL Assistant",
        lead: "Write SQL from a sentence, or explain, optimise, fix and document SQL you already have, with your schema as context.",
        blocks: [
            {
                t: "p",
                text: "Open it from the Tools view (**AI → AI SQL Assistant**), run **QuickDB: AI SQL Assistant**, or click **AI** in a [SQL Console](/quickdb/query/console), which sends the current query. It needs an AI provider: see [AI Settings](/quickdb/ai/settings).",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the schema",
                        body: "At the top right choose the **Connection** {{1}}, **Database** {{2}} and **Schema** {{3}}. The schema is sent to the model as context so table and column names are right.",
                        shot: "t-aisql",
                    },
                    {
                        title: "Pick the task",
                        body: "{{4}} **NL → SQL** writes a query from a description; **Explain**, **Optimize**, **Fix** and **Document** work on SQL you paste.",
                    },
                    {
                        title: "Describe what you want",
                        body: "Type in the box {{6}}, for example *revenue per country last quarter, top 5*, and click **Generate** {{5}}.",
                    },
                    {
                        title: "Use the result",
                        body: "**Open in Console** puts the SQL in a console, where you run and edit it. Nothing runs on its own.",
                    },
                ],
            },
            { t: "shot", id: "ai-sql" },
        ],
    },
    {
        slug: "ai/chat",
        title: "AI Chat",
        lead: "Chat with an AI about your database: it writes SQL, runs it when you say so, shows the result as a table or chart, and explains it.",
        blocks: [
            {
                t: "p",
                text: "Open it from the Tools view (**AI → AI Chat**) or run **QuickDB: AI Chat**. It needs an AI provider: see [AI Settings](/quickdb/ai/settings).",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Start a chat on a connection",
                        body: "Click **New chat** {{1}} and pick the **Connection** {{2}} at the top (then the database and schema; **Pin tables** keeps chosen tables in context). The header shows how many tables and foreign keys the model sees.",
                        shot: "t-aichat",
                    },
                    {
                        title: "Ask in plain words",
                        body: "Type in the box {{3}} or click a starter question. Answers stream in; **Stop**, **Regenerate** and editing a question (↑ in an empty box) work as you'd expect.",
                    },
                    {
                        title: "Run what it suggests",
                        body: "SQL in an answer has **Run**, **Open in Console** and **Copy**. Nothing runs until you click Run, and statements that change data ask first.",
                    },
                    {
                        title: "Work with the result",
                        body: "Results show inline: sort, filter, click a cell for its full value, or switch to a **Chart**. **Copy** as CSV, TSV, JSON or Markdown, or **Save** every row to a file. **✦ Ask about this** sends that result to the model (at most 30 rows); **✦ Fix with AI** appears when a query fails.",
                    },
                ],
            },
            { t: "shot", id: "ai-chat" },
            {
                t: "note",
                text: "Row data is never sent unless you click **Ask about this**. Conversations are saved locally, with search, rename, delete and **Export as Markdown**.",
            },
            { t: "h2", text: "@quickdb in Copilot Chat" },
            {
                t: "p",
                text: "In VS Code's Chat view, type `@quickdb` and ask about your data. The model you picked in the chat answers from the connection's schema, running queries through QuickDB's tools (shown with their SQL and results) and drawing charts, then answers from the results. Follow-up questions remember the earlier queries.",
            },
            {
                t: "list",
                items: [
                    "**No need to name a connection**: @quickdb uses the one you mention; else the one the conversation is about; else the open connection whose tables your question names (“orders” → the shop database); else the one you used last, and it says which it chose. Connections that aren't open are never opened just to look.",
                    "**Writes still ask**: anything that changes data needs your approval once, in QuickDB's write dialog.",
                    "**Works with Copilot's Auto model**: if the chat's model fails or answers with nothing, another model of the same provider answers.",
                ],
            },
            {
                t: "table",
                head: ["Slash command", "What it does"],
                rows: [
                    ["`/list-connections`", "List all database connections"],
                    ["`/list-tables`", "List the tables in a database"],
                    [
                        "`/describe-table`",
                        "Show a table's columns, types and keys",
                    ],
                    ["`/get-schema`", "The complete schema of a database"],
                    ["`/execute-query`", "Run a SQL query"],
                    [
                        "`/get-rows`",
                        "Get rows from a table with filters and sorting",
                    ],
                    ["`/count-rows`", "Count rows, with an optional filter"],
                    [
                        "`/search-value`",
                        "Search for a text value across a table's columns",
                    ],
                    ["`/insert-row`", "Insert a row (asks first)"],
                    [
                        "`/update-rows`",
                        "Update rows matching a filter (asks first)",
                    ],
                    [
                        "`/delete-rows`",
                        "Delete rows matching a filter (asks first)",
                    ],
                    ["`/history`", "View and re-run query history"],
                ],
            },
            { t: "h3", text: "QuickDB tools in Copilot agent mode" },
            {
                t: "p",
                text: "QuickDB also registers 32 tools with VS Code, so Copilot's agent mode (and any chat that can use tools) can call them directly. You can also point a chat at one with `#`, for example `#quickdb-schema` or `#quickdb-query`. They cover connections and schema (`list_connections`, `list_databases`, `list_tables`, `describe_table`, `get_schema`, `get_foreign_keys`, `find_in_database`, `database_objects`, `get_object_definition`), reading data (`execute_query`, `get_rows`, `count_rows`, `search_value`, `sample_rows`, `distinct_values`, `table_stats`, `explain_query`), writing (`execute_write`, `insert_row`, `update_rows`, `delete_rows`, always confirmed), insights (`database_health`, `index_analysis`, `data_profile`, `server_status`, `list_users`, `health_check`), and visuals (`visualize_query`, `visualize_data`, `chart_types`, `chart_gallery`, `design_erd`). Each name starts with `quickdb_`.",
            },
        ],
    },
    {
        slug: "ai/advisor",
        title: "AI Advisor (Index/Perf)",
        lead: "Get index and performance advice for a table, based on how it is queried, with the statements to apply it.",
        blocks: [
            {
                t: "p",
                text: "Open it from the Tools view (**AI → AI Advisor (Index/Perf)**) or run **QuickDB: AI Advisor (Index & Performance)**. It needs an AI provider: see [AI Settings](/quickdb/ai/settings).",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the table",
                        body: "At the top right choose the **Connection** {{1}}, **Database** {{2}}, **Schema** {{3}} and **Table** {{4}}.",
                        shot: "t-aiadvisor",
                    },
                    {
                        title: "Add a workload query (optional)",
                        body: "Paste a slow or representative query that uses the table into **Workload query** {{6}}. Leave it empty to use your recent query history for that table.",
                    },
                    {
                        title: "Analyze",
                        body: "Click **Analyze** {{5}}. You get **Recommendations** in plain words and **Recommended statements** (such as `CREATE INDEX`). **Copy** them, or **Open in Console** to review and run them; nothing runs on its own.",
                    },
                ],
            },
            {
                t: "tip",
                text: "To find indexes you can drop, use [Index Analysis](/quickdb/tools/indexes); to see why one query is slow, the [Query Profiler](/quickdb/tools/profiler).",
            },
        ],
    },
    {
        slug: "ai/quality",
        title: "AI Data Quality",
        lead: "Have an AI review a table's column profile for missing values, suspicious ranges and likely duplicates, with queries to check each finding.",
        blocks: [
            {
                t: "p",
                text: "Open it from the Tools view (**AI → AI Data Quality**) or run **QuickDB: AI Data Quality**. It needs an AI provider: see [AI Settings](/quickdb/ai/settings).",
            },
            {
                t: "steps",
                items: [
                    {
                        title: "Pick the table and analyze",
                        body: "At the top right choose the **Connection** {{1}}, **Database** {{2}}, **Schema** {{3}} and **Table** {{4}}, then click **Analyze** {{5}}.",
                        shot: "t-aiquality",
                    },
                    {
                        title: "QuickDB profiles the table first",
                        body: "It measures each column (NULLs, distinct values, ranges), the same numbers as [Data Profile](/quickdb/tools/profile), and sends that column summary (which includes each column's minimum and maximum) to the model, not the rows themselves.",
                    },
                    {
                        title: "Read the findings",
                        body: "**Findings** lists the problems the model spotted (missing values, suspicious ranges, likely duplicates…). **Diagnostic queries** let you check each one against the data; **Open in Console** runs them, and nothing runs on its own.",
                    },
                ],
            },
        ],
    },
];
