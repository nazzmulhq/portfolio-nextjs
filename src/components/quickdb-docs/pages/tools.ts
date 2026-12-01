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
                            body: "You get totals (tables, rows, size) and every table with its row count, size and a bar for its share of the database. Sort by size, rows or name, or filter by name.",
                            shot: "tools-health",
                        },
                    ],
                },
                {
                    t: "p",
                    text: "MySQL, PostgreSQL and SQL Server report rows and on-disk size (data plus indexes) per table; SQLite, CSV and Excel, MongoDB (collStats), Redis (memory per key), Elasticsearch, Kafka, RabbitMQ and ClickHouse report sizes their own way; any other engine gets row counts.",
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
                    text: "The profile marks columns worth a second look: **All values distinct (candidate key)** and **Single value across all rows**. A column that is mostly NULL may be unused. For a fuller report with suggested fixes, try [AI Data Quality](/quickdb/docs/ai/assistants).",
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
            lead: "Find duplicate and redundant indexes, read a query's execution plan, and watch what the server is doing right now.",
            blocks: [
                { t: "h2", text: "Index Analysis" },
                {
                    t: "p",
                    text: "Run **QuickDB: Index Analysis** (or **Index Analysis** in the Tools view), pick the connection and click **Load**. Every index is listed per table with its kind (unique or ordinary) and columns. Two kinds of waste are flagged:",
                },
                {
                    t: "list",
                    items: [
                        "**duplicate**: the same columns as another index on the table.",
                        "**redundant**: its columns are the leading part (a left prefix) of a wider index, which can usually serve the same queries.",
                    ],
                },
                {
                    t: "p",
                    text: "Unique indexes are never flagged, because they enforce a rule as well as speed up lookups. **Only issues** hides the healthy ones; the filter box narrows by table or index name. For index suggestions based on how a table is queried, use the [AI Advisor](/quickdb/docs/ai/assistants).",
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
                        "Under the plan, QuickDB shows the planning time, execution time and the round trip (including the network), where the engine reports them, plus the exact `EXPLAIN` statement it ran.",
                    ],
                },
                {
                    t: "p",
                    text: "Plans are available for PostgreSQL and MySQL, Oracle (`EXPLAIN PLAN`, or actual rows and timings with `ALLSTATS LAST`), SQL Server (estimated or actual XML plans), Snowflake, DuckDB, SQLite, ClickHouse, Trino, Druid, Pinot and Vertica, MongoDB (`explain` with executionStats) and Elasticsearch (the profile API).",
                },
                { t: "h2", text: "Server Monitor" },
                {
                    t: "p",
                    text: "Run **QuickDB: Server Monitor** (or **Server Monitor** in the Tools view). It shows active connections, uptime, active queries and the server version, and lists the running processes with their user, state, duration and query. On servers that allow it, **Kill** stops a running query from the list (after a confirmation). Click **Refresh**, or turn on auto-refresh.",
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
            slug: "tools/jobs",
            title: "Scheduled jobs and monitoring history",
            lead: "Run a SQL statement on a schedule (a nightly summary, a cleanup, a health check), see every run's result, and keep snapshots of a server's load over time. It all runs on your machine.",
            blocks: [
                {
                    t: "p",
                    text: "Run **QuickDB: Team Ops (Jobs / Monitoring / Audit)**. The panel has three tabs: **Scheduled Jobs**, **Monitoring History** and **Audit Log**. The workspace picker in the corner shows **Local**: everything is stored in VS Code on this computer.",
                },
                { t: "h2", text: "Create a scheduled job" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Click + New job",
                            body: "Give the job a name {{1}} and a **cron** schedule {{2}}: five fields for minute, hour, day of the month, month and day of the week, in local time. The default `0 2 * * *` means 02:00 every day.",
                            shot: "teamops-01-new-job",
                        },
                        {
                            title: "Choose the connection and the SQL",
                            body: "Type the connection's name exactly as it appears in the sidebar {{3}} and the SQL to run {{4}}, then click **Create** {{5}}.",
                        },
                        {
                            title: "Try it",
                            body: "Click **Run now** {{4}} to run the job straight away. Each run is recorded with its status (**success** or **error**), the time and the number of rows or the error message; **History** {{5}} shows the last 50 runs. The job's header shows its schedule {{2}}, connection and last status.",
                            shot: "teamops-02-jobs",
                        },
                    ],
                },
                {
                    t: "table",
                    head: ["Cron", "Runs"],
                    rows: [
                        ["`0 2 * * *`", "Every day at 02:00"],
                        ["`*/15 * * * *`", "Every 15 minutes"],
                        ["`0 9 * * 1-5`", "09:00, Monday to Friday"],
                        [
                            "`0 0 1 * *`",
                            "At midnight on the first day of each month",
                        ],
                    ],
                },
                { t: "h2", text: "How jobs run" },
                {
                    t: "list",
                    items: [
                        "While VS Code is open, QuickDB checks the schedules once a minute and runs every enabled job that is due. Nothing runs while VS Code is closed, and missed runs are not caught up.",
                        "The switch on a job {{3}} pauses or resumes its schedule; **Run now** works either way. The ✕ deletes the job and its history.",
                        "Scheduled runs are logged in the **QuickDB Jobs** output channel (**View → Output**). **QuickDB: Run Due Scheduled Jobs Now** checks the schedules immediately.",
                        "To stop all automatic runs, turn off the `quickdb.scheduledJobs.enabled` setting; **Run now** still works.",
                    ],
                },
                {
                    t: "warn",
                    text: "A job runs its SQL exactly as written, with no confirmation, so double-check any `UPDATE` or `DELETE` with **Run now** on a test database first. If you leave the connection name empty, scheduled runs use the first connection in your list.",
                },
                { t: "h2", text: "Monitoring history" },
                {
                    t: "p",
                    text: "[Server Monitor](/quickdb/docs/tools/performance) shows the server right now; **Monitoring History** keeps a record. Click **📸 Capture now** and pick a connection: QuickDB saves the number of open connections, active queries and the server's uptime. Snapshots are listed with their time, and a bar chart shows connections over time, so capturing at busy and quiet moments shows how load changes.",
                },
                {
                    t: "note",
                    text: "Snapshots need an engine with live server statistics (MySQL, PostgreSQL, SQL Server, MongoDB, Redis…). A file database such as SQLite has no sessions, so its values stay empty. The **Audit Log** tab belongs to the optional team service and is empty in a local install; your own executed statements are in [Query History](/quickdb/docs/query/history).",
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
                            body: "The **Users & Roles** tab lists each user or role (filter them by name); select one to see its grants and roles. **Row Security (RLS)** lists row-level security policies where the engine has them (PostgreSQL): table, policy name, command, and the `USING` / `WITH CHECK` expressions.",
                        },
                        {
                            title: "Make changes",
                            list: [
                                "**+ Create user**: a user or role name, a password and, on MySQL, the host (`%` by default).",
                                "**Grant** / **Revoke** a privilege on a table for the selected user.",
                                "**Drop user** removes the selected user.",
                            ],
                            body: "Every change shows the exact SQL and waits for your confirmation before it runs.",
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
                            body: "**Auto-Detect** decides between regression and classification (binary or multiclass) from the target; clustering (K-Means, K-Medoids) and anomaly detection (Isolation Forest, z-score) need no target. ID columns, constant columns and free text are left out automatically, and the panel says which and why. The **Master Catalog** lists every model and algorithm the playground knows, with what each is best for.",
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
