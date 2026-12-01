import type { DocSection } from "../types";

export const TOOLS: DocSection = {
    title: "Tools",
    pages: [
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
                    text: "[Server Monitor](/quickdb/tools/indexes) shows the server right now; **Monitoring History** keeps a record. Click **📸 Capture now** and pick a connection: QuickDB saves the number of open connections, active queries and the server's uptime. Snapshots are listed with their time, and a bar chart shows connections over time, so capturing at busy and quiet moments shows how load changes.",
                },
                {
                    t: "note",
                    text: "Snapshots need an engine with live server statistics (MySQL, PostgreSQL, SQL Server, MongoDB, Redis…). A file database such as SQLite has no sessions, so its values stay empty. The **Audit Log** tab belongs to the optional team service and is empty in a local install; your own executed statements are in [Query History](/quickdb/query/history).",
                },
            ],
        },
        {
            slug: "tools/ml",
            title: "ML Playground",
            lead: "Train machine-learning models on a table with no Python, compare them, explore them in 3D, and export the winner as SQL.",
            blocks: [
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
