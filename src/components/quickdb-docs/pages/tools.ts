import type { DocSection } from "../types";

export const TOOLS: DocSection = {
    title: "Tools",
    pages: [
        {
            slug: "tools/health",
            title: "Database health and data profile",
            lead: "See which tables are biggest, and what is inside every column: nulls, distinct values, minimum and maximum.",
            blocks: [
                { t: "h2", text: "Database Health" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open it",
                            body: "Run **QuickDB: Database Health**, or click **Database Health** in the Tools view. Pick the connection.",
                        },
                        {
                            title: "Click Load",
                            body: "You get totals (tables, rows, size) and every table with its row count, size and a bar for its share of the database. Sort by size or filter by name.",
                            shot: "tools-health",
                        },
                    ],
                },
                {
                    t: "p",
                    text: "MySQL, PostgreSQL and SQL Server report sizes, sessions, cache hit rates and table bloat; SQLite, CSV and Excel, MongoDB (collStats), Redis (memory per key), Elasticsearch, Kafka, RabbitMQ and ClickHouse report sizes their own way; any other engine gets row counts.",
                },
                { t: "h2", text: "Data Profile" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open it",
                            body: "Run **QuickDB: Profile Table Data**, or click **Data Profile** in the Tools view.",
                        },
                        {
                            title: "Pick the connection and table, then click Profile",
                            body: "Each column gets its type, **Completeness** (the share of non-NULL values), the NULL count, the number of distinct values, and the minimum and maximum.",
                            shot: "tools-profile",
                        },
                    ],
                },
                {
                    t: "tip",
                    text: "A column with 100% distinct values is a candidate key; a column that is mostly NULL may be unused. For a fuller report with suggested fixes, try [AI Data Quality](/quickdb/docs/ai/assistants).",
                },
                {
                    t: "note",
                    text: "SQL engines profile with one aggregate query. Engines without SQL aggregates (MongoDB, Redis, Kafka, vector stores…) are profiled from up to 20,000 rows, and the result says so.",
                },
            ],
        },
        {
            slug: "tools/performance",
            title: "Indexes, query plans and server monitor",
            lead: "Find missing and duplicate indexes, read a query's execution plan, and watch what the server is doing right now.",
            blocks: [
                { t: "h2", text: "Index Analysis" },
                {
                    t: "p",
                    text: "Run **QuickDB: Index Analysis** (or **Index Analysis** in the Tools view), pick the connection and click **Load**. Every index is listed per table with its kind (unique, primary, ordinary) and columns. QuickDB flags **unused**, **duplicate** and **redundant** indexes, and points out **missing** ones. **Only issues** hides the healthy ones.",
                },
                { t: "shot", id: "tools-index" },
                { t: "h2", text: "Query Profiler" },
                {
                    t: "p",
                    text: "Run **QuickDB: Query Profiler** (or click the profile icon in a [Query Console](/quickdb/docs/query/console)). Paste a SELECT, then:",
                },
                {
                    t: "list",
                    items: [
                        "**Explain** shows the estimated plan as a tree.",
                        "**Explain Analyze** actually runs the query to capture real row counts and timings; it is only allowed for read-only SELECTs.",
                    ],
                },
                {
                    t: "p",
                    text: "Plans are available for PostgreSQL and MySQL, Oracle (`EXPLAIN PLAN`, or actual rows and timings with `ALLSTATS LAST`), SQL Server (estimated or actual XML plans), Snowflake, DuckDB, SQLite, ClickHouse, Trino, Druid, Pinot and Vertica, MongoDB (`explain` with executionStats) and Elasticsearch (the profile API).",
                },
                { t: "h2", text: "Server Monitor" },
                {
                    t: "p",
                    text: "Run **QuickDB: Server Monitor** (or **Server Monitor** in the Tools view). It shows active connections, uptime, active queries and the server version, and lists the running processes. On servers that allow it you can kill a running query from the list. Click **Refresh**, or turn on auto-refresh.",
                },
                {
                    t: "shot",
                    id: "tools-monitor",
                    caption:
                        "On SQLite, Server Monitor shows file statistics (size, pages, page size) instead of sessions.",
                },
                {
                    t: "p",
                    text: "Kill works on MySQL, PostgreSQL and SQL Server sessions, MongoDB operations (killOp), Redis clients (CLIENT KILL), Elasticsearch tasks, RabbitMQ connections and ClickHouse queries (KILL QUERY).",
                },
            ],
        },
        {
            slug: "tools/users",
            title: "Users and privileges",
            lead: "List database users and roles with their grants, and create, drop, grant and revoke, always seeing the SQL first.",
            blocks: [
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open it",
                            body: "Run **QuickDB: Users & Privileges**, or click it in the Tools view's **Security** group. Pick the connection.",
                        },
                        {
                            title: "Browse users and roles",
                            body: "The **Users & Roles** tab lists each user or role with its grants. **Row Security (RLS)** lists row-level security policies where the engine has them (PostgreSQL).",
                        },
                        {
                            title: "Make changes",
                            body: "Create or drop users and grant or revoke privileges. Every change shows the exact SQL and waits for your confirmation.",
                        },
                    ],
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
        {
            slug: "tools/ml",
            title: "ML playground",
            lead: "Train machine-learning models on a table with no Python, compare them, explore them in 3D, and export the winner as SQL.",
            blocks: [
                { t: "shot", id: "ml-playground" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open it and pick the data",
                            body: "Run **QuickDB: ML Playground & Loss Improvement** (or **ML Playground** in the Tools view's AI group). Pick a table and a **target column**. Presets such as **Churn (Binary)**, **Forecast (Regr)**, **Clusters (k=3)** and **Outliers (Detect)** set everything up in one click.",
                        },
                        {
                            title: "Let it choose the task and features",
                            body: "**Auto-Detect** decides between regression and classification from the target. ID columns, constant columns and free text are left out automatically, and the panel says which and why.",
                        },
                        {
                            title: "Choose the models",
                            body: "**Auto** runs a tournament of up to 8 algorithms ranked on one validation metric, or pick a single algorithm. Tune preprocessing (imputation, scaling, one-hot / ordinal / target encoding, outlier clamping) and hyperparameters; set a **Random Seed** for reproducible runs.",
                        },
                        {
                            title: "Train and compare",
                            body: "Click **Start AutoML Training**. Loss curves update live for every model; then compare the leaderboard, metrics, confusion matrix or residuals, and try predictions on an example row.",
                        },
                        {
                            title: "Explore in 3D",
                            body: "**Feature Space** plots rows on PCA components or any features, colored by actual or predicted class, error, confidence or anomaly score. **Prediction Surface** sweeps the model over two features. **Training Curves** shows every candidate's loss. Each view rotates, zooms and saves as PNG.",
                        },
                        {
                            title: "Deploy as SQL",
                            body: "**Export SQL** turns the model, feature encoding included, into one SELECT that scores rows inside PostgreSQL, MySQL / MariaDB, SQLite, SQL Server, Oracle or Snowflake. (KNN and Isolation Forest need their training rows, so they stay in QuickDB.)",
                        },
                    ],
                },
            ],
        },
    ],
};
