import type { DocSection } from "../types";

export const TOOLS: DocSection = {
    title: "Tools",
    pages: [
        {
            slug: "tools/jobs",
            title: "Scheduled Jobs",
            lead: "Run SQL on a schedule (a nightly summary, a cleanup, a health check) and keep a history of every run with the rows it returned. Everything runs and is stored on your computer, while VS Code is open.",
            blocks: [
                {
                    t: "clip",
                    id: "tour-jobs",
                    caption:
                        "Running a job, its history and kept rows, then Monitoring History.",
                },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open Scheduled Jobs",
                            body: "In the QuickDB **Tools** view, open **Insights & Health** and click **Scheduled Jobs** {{2}}, or run **QuickDB: Scheduled Jobs** from the Command Palette. The panel has three tabs: **Scheduled Jobs**, [Monitoring History](/quickdb/tools/monitoring) {{1}} and **Run Log**.",
                            shot: "jobs-00-tools",
                        },
                    ],
                },
                { t: "h2", text: "Create a job" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Click + New job and name it",
                            body: "Give the job a **Name** and, if you like, a **Description** {{1}} saying what it does and why. The description is shown on the job's card.",
                            shot: "jobs-02-editor",
                        },
                        {
                            title: "Choose where it runs",
                            body: "Under **Run on** pick the **Connection**, then the **Database** and **Schema** {{2}}. Database and Schema are optional: leave them on *(default)* to use the connection's own. A job can target any database on a server, not only the one the connection opens.",
                        },
                        {
                            title: "Write the SQL",
                            body: "Type the statement to run {{3}}. Several statements separated by `;` run in order. A job is **read-only** unless you tick **Allow writes** (see [below](#read-only)).",
                        },
                        {
                            title: "Pick a schedule",
                            body: "Choose a preset {{4}}: **Every N minutes**, **Hourly** (at a minute), **Daily** (at a time), **Weekly** (days of the week and a time), **Monthly** (a day and a time), or **Cron** to type any expression. The box below {{5}} says in words when the job runs and lists its next five runs; a mistake in a cron expression is explained there instead. Times are local.",
                        },
                        {
                            title: "Set the options and save",
                            body: "Adjust the options {{6}} (all described in the table below) and click **Create job**. The job appears as a card on the **Scheduled Jobs** tab.",
                        },
                    ],
                },
                {
                    t: "table",
                    head: ["Option", "What it does", "Default"],
                    rows: [
                        [
                            "**Timeout (s)**",
                            "Stops waiting for a run after this many seconds (5 s to 24 h) and records it as **timeout**",
                            "300",
                        ],
                        [
                            "**Retries**",
                            "Runs a failed job again, up to 5 times. A run that timed out is not retried",
                            "0",
                        ],
                        [
                            "**Retry delay (s)**",
                            "Wait between retries (1 s to 1 h)",
                            "30",
                        ],
                        [
                            "**Keep result rows**",
                            "How many rows of each run's result to keep for **Rows** (0 to 200; 0 keeps none)",
                            "20",
                        ],
                        [
                            "**Notify me**",
                            "A VS Code notification **On failure**, **After every run** or **Never** (runs you start with **Run now** never notify; the panel shows the result)",
                            "On failure",
                        ],
                        [
                            "**Run a missed run at startup**",
                            "If VS Code was closed when the job was due (in the last 24 hours), run it once when VS Code starts",
                            "Off",
                        ],
                        [
                            "**Enabled**",
                            "Whether the schedule is active. A paused job still runs with **Run now**",
                            "On",
                        ],
                        [
                            "**Allow writes**",
                            "Lets the job run statements that change data or schema",
                            "Off",
                        ],
                    ],
                },
                { t: "h2", text: "Run a job and read its history" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Read the card",
                            body: "Each card shows the job's name, its schedule in words with the next run, the cron expression {{2}}, where it runs and the result of its last run. The switch {{1}} pauses or resumes the schedule. **Edit** changes the job, **Duplicate** opens a copy in the editor, and **Delete** removes the job and its history after asking.",
                            shot: "jobs-03-list",
                        },
                        {
                            title: "Click Run now",
                            body: "**Run now** {{3}} runs the job straight away, whatever its schedule. While it runs the button shows a spinner.",
                        },
                        {
                            title: "Open its history",
                            body: "**History** lists the job's runs, newest first {{4}}: when it ran, its status, what started it (**schedule**, **manual** or **catch-up**), how long it took, and the number of rows or the error. Click **Rows** {{5}} to see the rows kept with that run.",
                        },
                    ],
                },
                { t: "shot", id: "jobs-04-rows" },
                {
                    t: "table",
                    head: ["Status", "Means"],
                    rows: [
                        [
                            "**success**",
                            "The SQL ran; the detail shows how many rows it returned",
                        ],
                        [
                            "**error**",
                            "The database returned an error, shown in the detail (after any retries)",
                        ],
                        [
                            "**timeout**",
                            "The run took longer than the job's timeout",
                        ],
                        [
                            "**refused**",
                            "The job is read-only but its SQL changes data, or it has no SQL; nothing was sent to the database",
                        ],
                        [
                            "**skipped**",
                            "The job's previous run was still going, so this one did not start",
                        ],
                    ],
                },
                {
                    t: "h2",
                    text: "Read-only unless you allow writes",
                    id: "read-only",
                },
                {
                    t: "p",
                    text: "Jobs run with nobody watching, so a new job may only read. QuickDB checks every statement before it saves or runs a job (comments and quoted text are ignored, so a `DELETE` inside a string does not count). If one would change data or schema, such as `INSERT`, `UPDATE`, `DELETE`, `MERGE`, `CREATE`, `ALTER`, `DROP`, `TRUNCATE` or `GRANT`, the job is refused {{1}}. Tick **Allow writes** {{2}} to save it as a write job; its card then shows an orange **writes** tag.",
                },
                { t: "shot", id: "jobs-05-refused" },
                {
                    t: "warn",
                    text: "A write job runs its SQL exactly as written, on its schedule, without asking. Try it with **Run now** on a test database first, and keep a [backup](/quickdb/data/backup) of anything it changes.",
                },
                { t: "h2", text: "Schedules and cron" },
                {
                    t: "p",
                    text: "The presets write a cron expression for you, and **Cron** lets you type one. A cron expression has five fields: minute, hour, day of the month, month and day of the week. Each field takes `*`, a number, a range (`1-5`), a list (`1,15`) or a step (`*/15`, `5/20`); months and days also take names (`JAN`, `MON-FRI`), and `7` is Sunday too. The shortcuts `@hourly`, `@daily`, `@weekly`, `@monthly` and `@yearly` work as well.",
                },
                {
                    t: "table",
                    head: ["Cron", "Runs"],
                    rows: [
                        ["`0 2 * * *`", "Every day at 02:00"],
                        ["`*/15 * * * *`", "Every 15 minutes"],
                        ["`0 9 * * MON-FRI`", "09:00, Monday to Friday"],
                        [
                            "`30 6 1 * *`",
                            "06:30 on the first day of each month",
                        ],
                        ["`0 */4 * * *`", "Every 4 hours, on the hour"],
                    ],
                },
                {
                    t: "note",
                    text: "As in classic cron, when both the day of the month and the day of the week are set, the job runs on either: `0 0 1 * MON` runs on the 1st **and** on every Monday.",
                },
                { t: "h2", text: "How jobs run" },
                {
                    t: "list",
                    items: [
                        "While VS Code is open, QuickDB checks the schedules every 15 seconds and starts each enabled job once in the minute it is due. Nothing runs while VS Code is closed; **Run a missed run at startup** catches up the latest missed run.",
                        "A job never runs twice at once: if its previous run is still going, the new one is recorded as **skipped**.",
                        "Each job keeps its last 200 runs. The rows kept with a run are stored as small files in VS Code's storage for QuickDB, never in a database, and are deleted with their run.",
                        "Every run is also written to the **QuickDB Jobs** output channel (**View → Output**). **QuickDB: Run Due Scheduled Jobs Now** starts every job that is due right away.",
                        "To stop all automatic runs, turn off the `quickdb.scheduledJobs.enabled` setting (the **Scheduler on** tag in the panel opens it). **Run now** still works.",
                    ],
                },
                { t: "h2", text: "The Run Log" },
                {
                    t: "p",
                    text: "The **Run Log** tab lists every run of every job, newest first, with the same columns as a job's history plus the job's name. Filter it by status to find failures quickly.",
                },
                { t: "shot", id: "jobs-06-log" },
                { t: "h2", text: "Share jobs with your team" },
                {
                    t: "p",
                    text: "**Export…** saves every job (name, SQL, schedule, target and options, without its history) to a JSON file. **Import…** reads one back: each job is matched to the connection with the same name and arrives **paused**, so a schedule from someone else's machine never runs before you have looked at it. Jobs whose connection is missing are listed and skipped.",
                },
            ],
        },
        {
            slug: "tools/monitoring",
            title: "Monitoring History",
            lead: "Keep a record of a server's load over time. QuickDB samples the connections you watch, charts the history, and warns you when a threshold is crossed.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-monitoring",
                    caption:
                        "Capturing samples, then the last hour and the last 7 days.",
                },
                {
                    t: "p",
                    text: "[Server Monitor](/quickdb/tools/monitor) shows a server right now; **Monitoring History** keeps a record. Open it from **Insights & Health → Monitoring History** in the Tools view, or run **QuickDB: Monitoring History**. It is the second tab of the [Scheduled Jobs](/quickdb/tools/jobs) panel.",
                },
                { t: "h2", text: "Watch a connection" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Add a watch",
                            body: "Under **Watched connections** {{1}} pick a **Connection to watch**, choose how often to sample it (every 1, 5, 15, 30 or 60 minutes) and click **+ Watch**. The first sample is taken within a few seconds, then one at each interval while VS Code is open.",
                            shot: "monitor-history",
                        },
                        {
                            title: "Set alerts",
                            body: "In the watch's row {{2}}, set **Alert: active ≥** (a number of active queries) and **Alert: connections ≥ %** (the share of the server's connection limit in use); leave either empty to turn it off. **On error** warns you when the server cannot be reached. Alerts appear as VS Code notifications.",
                        },
                        {
                            title: "Sample on demand",
                            body: "**Capture now** {{3}} takes a sample immediately. The row's switch pauses sampling and **Stop** removes the watch; snapshots already taken stay.",
                        },
                    ],
                },
                { t: "h2", text: "Read the history" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Pick a connection and a time range",
                            body: "Choose the connection above the charts and a range {{4}}: **1h**, **24h**, **7d**, **30d** or **All**.",
                        },
                        {
                            title: "Read the charts",
                            body: "**Open connections** and **Active queries** {{5}} are drawn over the range, with the latest value and the peak in the corner. On the connections chart a dashed line marks the server's connection limit.",
                        },
                        {
                            title: "Check every snapshot",
                            body: "The table under the charts lists every snapshot: time, connection, open connections against the limit, active queries, uptime and the engine's own figures in **Notes** (for PostgreSQL: commits, rollbacks and cache hit ratio). A failed sample shows its error.",
                        },
                    ],
                },
                {
                    t: "list",
                    items: [
                        "**Export CSV** saves the snapshots in view as a spreadsheet-safe CSV file.",
                        "**Clear…** deletes the snapshots of the selected connection (or of all connections), after asking.",
                        "Each connection keeps its newest 5,000 snapshots: about 3½ days at one a minute, or 17 days at one every 5 minutes.",
                    ],
                },
                { t: "h2", text: "How alerts work" },
                {
                    t: "p",
                    text: "An alert fires when a threshold is first crossed, and again only once the situation changes, not at every sample: a server that stays busy for an hour gives one warning, not sixty. Alerts are also written to the **QuickDB Jobs** output channel. Clicking **Open Monitoring History** on the notification opens that connection's charts.",
                },
                {
                    t: "note",
                    text: "Samples need an engine with live server statistics, such as PostgreSQL, MySQL / MariaDB, SQL Server, MongoDB or Redis. A file database such as SQLite has no sessions, so its snapshots stay empty. To stop all automatic sampling, turn off the `quickdb.monitoring.enabled` setting; **Capture now** still works.",
                },
            ],
        },
        {
            slug: "tools/ml",
            title: "ML Playground",
            lead: "Train machine-learning models on a table with no Python, compare them, explore them in 3D, and export the winner as SQL.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-ml",
                    caption:
                        "AutoML training on a table, then the leaderboard of models.",
                },
                { t: "shot", id: "ml-playground" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open it and pick the data",
                            body: "Click **AI → ML Playground** in the Tools view, or run **QuickDB: ML Playground & Loss Improvement**. At the top right choose the **Connection** {{1}}, **Database** {{2}}, **Schema** {{3}} and **Table** {{4}}, then the **Target column** {{6}} to predict. Presets {{5}} such as **Churn (Binary)**, **Forecast (Regr)**, **Clusters (k=3)** and **Outliers (Detect)** set everything up in one click.",
                            shot: "t-ml",
                        },
                        {
                            title: "Let it choose the task and features",
                            body: "**Auto-Detect** decides between regression and classification (binary or multiclass) from the target; clustering (K-Means, K-Medoids, Gaussian Mixture, agglomerative) and anomaly detection (Isolation Forest, robust z-score, Mahalanobis, KNN distance) need no target. ID columns, constant columns and free text are left out automatically, and the panel says which and why. The **Master Catalog** lists every model and algorithm the playground knows, with what each is best for.",
                        },
                        {
                            title: "Choose the models",
                            body: "**Auto** runs a tournament of up to 8 algorithms ranked on one validation metric, or pick a single algorithm. Tune preprocessing (imputation, scaling, one-hot / ordinal / target encoding, outlier clamping) and hyperparameters; set a **Random Seed** for reproducible runs.",
                        },
                        {
                            title: "Know the algorithms",
                            body: "Regression: linear and **polynomial** regression, Ridge / Lasso / Elastic Net, Huber, **quantile regression** (choose the quantile τ, e.g. 0.9 for a high estimate) and **linear SVR** (errors smaller than ε are free). Classification: logistic and **Ridge classifiers**, **LDA** and **QDA** (their shrinkage is chosen on validation data), **Nearest Centroid**, Naive Bayes, trees, forests, boosting, KNN and neural networks. Clustering: K-Means, **K-Medoids**, **Gaussian Mixture** and **agglomerative (Ward)**. Anomalies: Isolation Forest, **robust z-score** (median / MAD), **Mahalanobis** distance and **KNN distance**, each with a contamination setting.",
                        },
                        {
                            title: "Train and compare",
                            body: "Click **Start AutoML Training**. Loss curves update live for every model; then compare the leaderboard, metrics, confusion matrix or residuals, and try predictions on an example row.",
                        },
                        {
                            title: "Explore in 3D",
                            body: "**Feature Space** plots rows on PCA components or any features, colored by actual or predicted class, error, confidence or anomaly score. **Prediction Surface** sweeps the model over two features. **Model Structure** shows what the model is made of: a network's layers and strongest weights, a forest of trees (or one tree, flat or as a cone) with each rule in real units, a linear model's weights as 3D bars, the centroids, Gaussians, class prototypes or normal-region boundary among the training rows, or the rows a neighbour model consulted. **Training Curves** shows every candidate's loss. Each view rotates, zooms and saves as PNG.",
                        },
                        {
                            title: "Deploy as SQL",
                            body: "**Export SQL** turns the model, feature encoding included, into one SELECT that scores rows inside PostgreSQL, MySQL / MariaDB, SQLite, SQL Server, Oracle or Snowflake. (KNN, KNN-distance anomalies and Isolation Forest need their training rows, so they stay in QuickDB.)",
                        },
                    ],
                },
            ],
        },
    ],
};
