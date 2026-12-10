import type { DocSection } from "../types";

export const REFERENCE: DocSection = {
    title: "Reference",
    pages: [
        {
            slug: "reference/databases",
            title: "Supported databases",
            lead: "85 engines across 59 driver families. Every one supports Test connection, browsing, querying and the table viewer.",
            blocks: [
                { t: "databases" },
                { t: "h2", text: "Non-SQL engines and files" },
                {
                    t: "p",
                    text: "The table viewer, create / rename / empty / drop, imports and the MCP row tools work on non-SQL engines through each engine's own operations:",
                },
                {
                    t: "table",
                    head: ["Engine", "A “table” is", "A row is"],
                    rows: [
                        [
                            "Redis",
                            "a key",
                            "depends on the key's type: string, hash field, list item, set member, sorted-set member, stream entry",
                        ],
                        [
                            "MongoDB, CouchDB, Firestore",
                            "a collection / database",
                            "a document",
                        ],
                        [
                            "Elasticsearch / OpenSearch",
                            "an index",
                            "a document keyed by `_id`",
                        ],
                        ["Kafka", "a topic", "a message (partition + offset)"],
                        [
                            "RabbitMQ",
                            "a queue",
                            "a message (peeked, never silently consumed)",
                        ],
                        [
                            "Cassandra / ScyllaDB",
                            "a table",
                            "a row keyed by the full primary key",
                        ],
                        ["Neo4j / Memgraph", "a label", "a node"],
                        ["DynamoDB", "a table", "an item"],
                        [
                            "Vector stores",
                            "a collection / class / index",
                            "a point, object or record keyed by `id`",
                        ],
                        [
                            "CSV / Excel",
                            "the file / each sheet",
                            "a row; changes are saved back to the file (Excel gets a one-time backup copy first)",
                        ],
                    ],
                },
                {
                    t: "p",
                    text: "Where an engine cannot do something safely (editing a Kafka record on a delete-policy topic, editing a message in a RabbitMQ queue), QuickDB refuses with the reason and what to do instead.",
                },
            ],
        },
        {
            slug: "reference/commands",
            title: "Commands",
            lead: "Every QuickDB action is a command. Press Ctrl/Cmd+Shift+P and type QuickDB to find them.",
            blocks: [
                { t: "h2", text: "Connections and schema" },
                {
                    t: "list",
                    items: [
                        "**QuickDB: Add Connection** · **Edit Connection** · **Remove Connection** · **Refresh**",
                        "**QuickDB: Create Database** · **Rename Database…** · **Drop Database…** · **Empty Database (Truncate All Tables)** · **Drop All Tables**",
                        "**QuickDB: Create Table** · **Edit Table** · **Drop Table** · **Drop View** · **Drop Schema** · **Empty Table (Truncate)** · **Move Table to Database…**",
                        "**QuickDB: Create Index** · **Delete Index**",
                        "**QuickDB: Create Sample Database**",
                        "**QuickDB: Speed Search (Filter Tree)** · **Clear Speed Search Filter**",
                    ],
                },
                { t: "h2", text: "Query and data" },
                {
                    t: "list",
                    items: [
                        "**QuickDB: New SQL Query** · **Open Query Builder** · **View Table Data**",
                        "**QuickDB: Browse Query History** · **Open Saved Query** · **SQL Snippets** · **Workspaces (Shared Queries)**",
                        "**QuickDB: Go To Row** · **Set Cell to NULL** · **Set Cell to DEFAULT** · **Revert Cell**",
                    ],
                },
                { t: "h2", text: "Visualize" },
                {
                    t: "list",
                    items: [
                        "**QuickDB: Open Visualization** · **Dashboards** · **Pivot Table** · **Aggregation Builder**",
                        "**QuickDB: Open ERD Diagram** · **ERD Diagram (Make Mode)**",
                    ],
                },
                { t: "h2", text: "Move and compare" },
                {
                    t: "list",
                    items: [
                        "**QuickDB: Import Database** · **Export Database** · **Import to Table** · **Export Table**",
                        "**QuickDB: Backup Database** · **Restore Database from Backup** · **Transfer Data to Another Database**",
                        "**QuickDB: Compare Data** · **Compare Schema** · **Generate Seed Data**",
                    ],
                },
                { t: "h2", text: "Insights and generators" },
                {
                    t: "list",
                    items: [
                        "**QuickDB: Database Health** · **Profile Table Data** · **Index Analysis** · **Query Profiler** · **Server Monitor** · **Monitoring History** · **Scheduled Jobs**",
                        "**QuickDB: Generate Code from Schema…** · **Generate Schema Docs…** · **Generate Migration…**",
                        "**QuickDB: Users & Privileges**",
                        "**QuickDB: Run Due Scheduled Jobs Now** · **Team Ops (Scheduled Jobs & Monitoring)** (the same panel, under its old name)",
                    ],
                },
                { t: "h2", text: "AI and MCP" },
                {
                    t: "list",
                    items: [
                        "**QuickDB: AI Settings (Provider / Key)** · **Set AI API Key**",
                        "**QuickDB: AI SQL Assistant** · **AI Chat** · **AI Advisor (Index & Performance)** · **AI Data Quality** · **ML Playground & Loss Improvement**",
                        "**QuickDB: MCP Tools** · **Auto-Configure MCP for Detected Clients** · **Start MCP Server** · **Stop MCP Server** · **Generate Cursor Rules**",
                    ],
                },
            ],
        },
        {
            slug: "reference/shortcuts",
            title: "Keyboard shortcuts",
            lead: "The shortcuts QuickDB adds, and where they work. On macOS use Cmd where it says Ctrl/Cmd.",
            blocks: [
                { t: "h2", text: "Sidebar" },
                {
                    t: "table",
                    head: ["Shortcut", "Action"],
                    rows: [
                        [
                            "[[Ctrl/Cmd+F]]",
                            "Speed Search: filter the Connections tree",
                        ],
                        ["[[Esc]]", "Clear the tree filter"],
                    ],
                },
                { t: "h2", text: "Query console" },
                {
                    t: "table",
                    head: ["Shortcut", "Action"],
                    rows: [
                        [
                            "[[Ctrl/Cmd+Enter]]",
                            "Run the statement under the cursor, or the selection",
                        ],
                        ["[[Ctrl/Cmd+Alt+E]]", "Open query history"],
                        [
                            "[[Ctrl/Cmd+Z]] / [[Ctrl/Cmd+Shift+Z]]",
                            "Undo / redo",
                        ],
                        ["[[F2]]", "Rename an alias or identifier"],
                        [
                            "[[Ctrl/Cmd]]+click",
                            "Go to where a table or alias is defined",
                        ],
                        [
                            "[[Enter]] / [[Tab]]",
                            "Accept an autocomplete suggestion",
                        ],
                    ],
                },
                { t: "h2", text: "Table viewer" },
                {
                    t: "table",
                    head: ["Shortcut", "Action"],
                    rows: [
                        ["[[Ctrl/Cmd+G]]", "Go to row"],
                        ["[[Ctrl/Cmd+N]]", "Add a row"],
                        ["[[Ctrl/Cmd+S]]", "Save pending changes"],
                        [
                            "[[Del]]",
                            "Delete the selected rows (applied on Save)",
                        ],
                        ["[[Ctrl/Cmd+Alt+N]]", "Set the cell to NULL"],
                        ["[[Ctrl/Cmd+Alt+D]]", "Set the cell to DEFAULT"],
                        ["[[Ctrl/Cmd+Alt+Z]]", "Revert the cell"],
                        ["[[Shift+Enter]]", "Open the value editor"],
                        [
                            "[[Ctrl/Cmd+Shift+Enter]]",
                            "View the row as a single record",
                        ],
                        [
                            "[[Ctrl/Cmd+C]]",
                            "Copy the selected cells as tab-separated text",
                        ],
                        ["[[F5]]", "Reload from the database"],
                        ["[[Ctrl+Space]]", "Suggestions in the WHERE filter"],
                    ],
                },
                { t: "h2", text: "Everywhere else" },
                {
                    t: "table",
                    head: ["Shortcut", "Action"],
                    rows: [
                        [
                            "[[Ctrl/Cmd+Shift+P]]",
                            "Command Palette (type “QuickDB”)",
                        ],
                        [
                            "[[Ctrl/Cmd+S]]",
                            "Apply changes in the table designer",
                        ],
                        [
                            "[[Ctrl/Cmd+Z]] / [[Ctrl+Y]]",
                            "Undo / redo in the ERD and table viewer",
                        ],
                    ],
                },
            ],
        },
        {
            slug: "reference/settings",
            title: "Settings",
            lead: "QuickDB's settings live under “QuickDB” in VS Code's Settings (Ctrl/Cmd+,). Most AI settings are easier to change in the AI Settings panel.",
            blocks: [
                { t: "h2", text: "General" },
                {
                    t: "table",
                    head: ["Setting", "Default", "What it controls"],
                    rows: [
                        [
                            "`quickdb.maxRowsPerPage`",
                            "`100`",
                            "Rows per page in the table viewer",
                        ],
                        [
                            "`quickdb.autoConnect`",
                            "`false`",
                            "Connect saved connections when VS Code starts",
                        ],
                        [
                            "`quickdb.saveHistory`",
                            "`true`",
                            "Keep executed queries in Query History",
                        ],
                        [
                            "`quickdb.backupDir`",
                            "empty",
                            "Folder for backups; empty means a “QuickDB Backups” folder in your home directory",
                        ],
                        [
                            "`quickdb.scheduledJobs.enabled`",
                            "`true`",
                            "Run [scheduled jobs](/quickdb/tools/jobs) automatically when they are due; when off, jobs only run with **Run now**",
                        ],
                        [
                            "`quickdb.monitoring.enabled`",
                            "`true`",
                            "Sample the connections watched in [Monitoring History](/quickdb/tools/monitoring) at their interval; when off, snapshots are only taken with **Capture now**",
                        ],
                    ],
                },
                { t: "h2", text: "AI" },
                {
                    t: "table",
                    head: ["Setting", "Default", "What it controls"],
                    rows: [
                        [
                            "`quickdb.ai.provider`",
                            "`editor`",
                            "Which provider powers the AI features: editor model, cloud, Ollama or a local OpenAI-compatible server",
                        ],
                        [
                            "`quickdb.ai.editorModel`",
                            "empty",
                            "The editor model to use, as `vendor/id`; empty uses the first one the editor offers",
                        ],
                        [
                            "`quickdb.ai.editorFallback`",
                            "`auto`",
                            "What to use when the editor lends no model: `auto` (a running local server), `none`, `ollama`, `local` or `cloud`",
                        ],
                        [
                            "`quickdb.ai.cloudProvider`",
                            "`anthropic`",
                            "The cloud API when the provider is cloud",
                        ],
                        [
                            "`quickdb.ai.model`",
                            "empty",
                            "Cloud model id; empty uses the vendor's default",
                        ],
                        [
                            "`quickdb.ai.baseUrl`",
                            "empty",
                            "Override the provider's API base URL (any OpenAI-compatible endpoint)",
                        ],
                        [
                            "`quickdb.ai.ollamaUrl`",
                            "`http://localhost:11434`",
                            "The Ollama server",
                        ],
                        [
                            "`quickdb.ai.ollamaModel`",
                            "empty",
                            "Ollama model; empty uses the first installed",
                        ],
                        [
                            "`quickdb.ai.localServer`",
                            "`lmstudio`",
                            "Kind of local server (sets its default URL)",
                        ],
                        [
                            "`quickdb.ai.localUrl` · `quickdb.ai.localModel`",
                            "empty",
                            "Local server URL (including `/v1`) and model",
                        ],
                        [
                            "`quickdb.ai.temperature`",
                            "`0.2`",
                            "Sampling temperature; 0–0.3 suits SQL",
                        ],
                        [
                            "`quickdb.ai.maxTokens`",
                            "`1024`",
                            "Maximum tokens per reply",
                        ],
                        [
                            "`quickdb.ai.timeoutMs`",
                            "`60000`",
                            "How long to wait for a reply, in milliseconds",
                        ],
                    ],
                },
                {
                    t: "note",
                    text: "API keys are not settings: they are stored in VS Code's secret storage from AI Settings or **QuickDB: Set AI API Key**.",
                },
            ],
        },
        {
            slug: "reference/troubleshooting",
            title: "Troubleshooting and FAQ",
            lead: "Fixes for the problems people hit most often, and answers to common questions.",
            blocks: [
                { t: "h2", text: "Troubleshooting" },
                { t: "h3", text: "Test connection fails" },
                {
                    t: "p",
                    text: "The message is the database driver's own error, so read it first: wrong host or port, bad credentials, a database that doesn't exist, or SSL required. Check SSL and the SSH tunnel settings, and make sure the database accepts connections from your network. Update QuickDB if the error says the engine is unsupported.",
                },
                { t: "h3", text: "The SSH tunnel fails" },
                {
                    t: "p",
                    text: "Make sure you can `ssh` to the bastion yourself, the private key file is readable, the passphrase is right, and the database host and port are the ones the bastion can reach (often `localhost`).",
                },
                { t: "h3", text: "A panel looks out of date after an update" },
                {
                    t: "p",
                    text: "Run **Developer: Reload Window** so the newest panel code loads.",
                },
                { t: "h3", text: "Chart text or axes are missing" },
                {
                    t: "p",
                    text: "Charts follow the editor theme. Close and reopen the panel if it was open before a theme change, or switch the chart background with the sun / moon buttons.",
                },
                { t: "h3", text: "An AI panel only shows a hint" },
                {
                    t: "p",
                    text: "AI isn't configured yet. Click **Open AI Settings**, pick a provider and click **Send test message**; it tells you what is missing (no key, server not running, no model loaded…). For Ollama, start it with `ollama serve` and pull a model.",
                },
                { t: "h3", text: "MCP tools don't appear in my AI client" },
                {
                    t: "p",
                    text: "Restart the client after setup, check the connection was ticked for that client in the setup panel, and make sure Node.js 18 or newer is installed.",
                },
                { t: "h3", text: "A new table doesn't show in the sidebar" },
                {
                    t: "p",
                    text: "Table lists are cached. Click the refresh icon in the Connections title bar.",
                },
                { t: "h2", text: "FAQ" },
                { t: "h3", text: "Is QuickDB free?" },
                {
                    t: "p",
                    text: "Install it free from the VS Code Marketplace or Open VSX, then sign in with a QuickDB account. Your plan decides which tools open and which actions work inside them: creating, changing or dropping tables; adding, editing or deleting rows; cloning, pasting, filtering and copying rows; import and export; charts and image downloads; table create scripts; saving, editing and deleting saved queries and snippets; creating, editing and deleting dashboards; adding, editing and removing connections; managing database users and granting or revoking privileges; creating, editing, deleting and running scheduled jobs; managing and clearing Monitoring History; saving and deleting charts; saving, editing and deleting ER diagrams; stopping other sessions; and changes made by AI agents. AI agents can only use the tools your plan includes. Anything your plan leaves out shows a 🔒 and tells you so when you try it, unless your admin chose to hide it. **Plans** in the QuickDB sidebar lists what each plan includes.",
                },
                {
                    t: "h3",
                    text: "What are the Plans, Account and Sign in commands?",
                },
                {
                    t: "p",
                    text: "**Sign in to Backend**, **Sign in with GitHub** and **Sign in with Google** sign you in to your QuickDB account in the browser. **Account / Backend** shows who is signed in and your plan, **Backend Status** checks the account server, and **Plans** shows each plan's tools and actions. When your plan changes, open tools update their locks without a restart.",
                },
                { t: "h3", text: "Does my data leave my machine?" },
                {
                    t: "p",
                    text: "No. Connections, passwords, history, saved queries, charts and dashboards are stored locally; nothing is synced. The QuickDB account server only sees your sign-in, your devices and your plan. Data only goes where you send it: to your databases, and, if you choose a cloud AI provider, to that provider (schema context by default; rows only when you ask about a result).",
                },
                { t: "h3", text: "Can AI tools change my data?" },
                {
                    t: "p",
                    text: "Only with your approval. Every write an AI client or the AI Chat wants to run asks you first, and you can give a client read-only access in [MCP setup](/quickdb/mcp/setup) or turn MCP off per connection.",
                },
                { t: "h3", text: "How do I protect a production database?" },
                {
                    t: "list",
                    items: [
                        "Give the connection a red color so it stands out.",
                        "Use **read-only** mode in the Query Console.",
                        "Turn off **Expose to AI clients via MCP**, or give clients **Read** access only.",
                        "Use a database user with only the privileges you need.",
                    ],
                },
                {
                    t: "h3",
                    text: "Where are my connections and queries stored?",
                },
                {
                    t: "p",
                    text: "In a local database in VS Code's extension storage for QuickDB, with passwords encrypted. Nothing is synced to a cloud service.",
                },
            ],
        },
    ],
};
