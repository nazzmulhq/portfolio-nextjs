import type { DocSection } from "../types";

export const AI_MCP: DocSection = {
    title: "AI & MCP",
    pages: [
        {
            slug: "ai/settings",
            title: "Set up AI",
            lead: "Choose which model powers QuickDB's AI features: your editor's own model, a cloud API key, or a model running on your machine.",
            blocks: [
                {
                    t: "p",
                    text: "Open **AI Settings** from the Tools view (AI group) or run **QuickDB: AI Settings (Provider / Key)**. Every AI tool (SQL Assistant, Chat, Advisor, Data Quality, Schema Docs descriptions) uses what you pick here.",
                },
                { t: "shot", id: "ai-settings" },
                { t: "h2", text: "Pick a provider" },
                {
                    t: "table",
                    head: ["Provider", "What you need", "Notes"],
                    rows: [
                        [
                            "**Editor model**",
                            "Nothing: no key.",
                            "Uses a model your editor shares through VS Code's Language Model API, such as GitHub Copilot. The first request makes VS Code ask whether QuickDB may use the model: choose **Allow**. Requests count against that provider's plan.",
                        ],
                        [
                            "**Cloud (API key)**",
                            "A key from Anthropic, OpenAI, Google Gemini, Hugging Face, OpenRouter, Groq, Mistral, DeepSeek or xAI.",
                            "Each provider keeps its own key in VS Code's secret storage; save, replace or remove it per provider (or run **QuickDB: Set AI API Key**). Pick the **Cloud model**, or leave it empty for the vendor's default. **Custom API base URL** points the OpenAI option at any compatible endpoint (Azure, Together, a gateway).",
                        ],
                        [
                            "**Local**",
                            "A model server on your machine.",
                            "**Ollama**: set the server URL (default `http://localhost:11434`) and pick an installed model, or type a name such as `qwen2.5-coder:7b` under **Pull a model** to download it from the panel. Or any OpenAI-compatible server: LM Studio, llama.cpp, Hugging Face TGI, vLLM, LocalAI, Jan, GPT4All or your own URL, with an optional key. Nothing leaves your machine.",
                        ],
                    ],
                },
                {
                    t: "note",
                    text: "Editors that do not lend their AI to extensions (Cursor, Windsurf, VSCodium without a model extension) use the **When the editor has no model** fallback: by default a local server when one is running (Ollama, then the one set under Local). It never falls back to a paid API unless you choose Cloud.",
                },
                { t: "h2", text: "Test and save" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Pick a model",
                            body: "Model lists come live from the provider; **Refresh models** reloads them.",
                        },
                        {
                            title: "Click Send test message",
                            body: "It sends “Reply with OK” using the settings in the form, saved or not, and tells you what is missing if it fails (no key, server not running, no model loaded…).",
                        },
                        {
                            title: "Adjust generation if you like",
                            body: "**Temperature** (0–0.3 keeps generated SQL predictable), **Max tokens** (raise it if long schemas get truncated) and **Request timeout**.",
                        },
                        {
                            title: "Click Save",
                            body: "**Check all providers** shows which providers are ready with the saved settings. **Reset…** returns every AI setting to its default, optionally removing saved keys.",
                        },
                    ],
                },
                {
                    t: "tip",
                    text: "Not set up yet? Every AI panel shows a hint with an **Open AI Settings** button instead of failing.",
                },
            ],
        },
        {
            slug: "ai/assistants",
            title: "AI assistants",
            lead: "Write SQL from a sentence, chat about your data, and get index advice and data-quality reports, all with your schema as context.",
            blocks: [
                { t: "h2", text: "AI SQL Assistant" },
                { t: "shot", id: "ai-sql" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open it",
                            body: "Run **QuickDB: AI SQL Assistant**, click **AI SQL Assistant** in the Tools view, or click **AI** in a Query Console (which sends the current query).",
                        },
                        {
                            title: "Pick the connection and the task",
                            body: "**NL → SQL** writes a query from a description; **Explain**, **Optimize**, **Fix** and **Document** work on SQL you paste.",
                        },
                        {
                            title: "Describe what you want and click Generate",
                            body: "For example: *revenue per country last quarter, top 5*. The schema is sent as context so column names are right.",
                        },
                        {
                            title: "Use the result",
                            body: "**Open in Console** puts it in a Query Console to run and edit.",
                        },
                    ],
                },
                { t: "h2", text: "AI Chat" },
                {
                    t: "shot",
                    id: "ai-chat",
                    caption:
                        "A new chat about **Shop (SQLite)**: the header shows what the model sees (9 tables, 9 foreign keys), with starter questions.",
                },
                {
                    t: "list",
                    items: [
                        "Run **QuickDB: AI Chat** and pick a connection (and database or schema). Ask in plain words; answers stream in, and **Stop**, **Regenerate** and editing a question (↑ in an empty box) work as you'd expect.",
                        "SQL in an answer has **Run**, **Open in Console** and **Copy**. Nothing runs until you click Run, and statements that change data ask first.",
                        "Results show inline: sort, filter, click a cell for its full value, or switch to a **Chart**. **Copy** as CSV, TSV, JSON or Markdown, or **Save** every row to a file.",
                        "The header shows the tables in context; **pin** tables to always include them. Row data is never sent unless you click **Ask about this** on a result (at most 30 rows).",
                        "Conversations are saved locally with search, rename, delete and **Export as Markdown**.",
                    ],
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
                        [
                            "`/list-connections`",
                            "List all database connections",
                        ],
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
                        [
                            "`/count-rows`",
                            "Count rows, with an optional filter",
                        ],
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
                { t: "h2", text: "AI Advisor" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open it",
                            body: "Run **QuickDB: AI Advisor (Index & Performance)**, or click **AI Advisor (Index/Perf)** in the Tools view.",
                        },
                        {
                            title: "Pick the connection and table",
                            body: "Optionally paste a **Workload query**, a slow or representative query that uses the table; leave it empty to use your recent history for that table.",
                        },
                        {
                            title: "Click Analyze",
                            body: "You get **Recommendations** in plain words and **Recommended statements** (such as `CREATE INDEX`). **Copy** them, or **Open in Console** to review and run them.",
                        },
                    ],
                },
                { t: "h2", text: "AI Data Quality" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open it",
                            body: "Run **QuickDB: AI Data Quality**, or click it in the Tools view. Pick the connection and table, then **Analyze**.",
                        },
                        {
                            title: "QuickDB profiles the table first",
                            body: "It measures each column (NULLs, distinct values, ranges), the same numbers as [Data Profile](/quickdb/docs/tools/health), and sends that column summary (which includes each column's minimum and maximum) to the model, not the rows themselves.",
                        },
                        {
                            title: "Read the findings",
                            body: "**Findings** lists the problems the model spotted (missing values, suspicious ranges, likely duplicates…). **Diagnostic queries** let you check each one against the data; **Open in Console** runs them, nothing runs on its own.",
                        },
                    ],
                },
            ],
        },
        {
            slug: "mcp/setup",
            title: "Connect AI agents (MCP)",
            lead: "Let Cursor, Claude, Windsurf and seven more AI clients query your databases through QuickDB's MCP server, with writes held for your approval.",
            blocks: [
                {
                    t: "p",
                    text: "QuickDB includes an MCP (Model Context Protocol) server with 67 tools. The setup panel writes the right config into each AI client for you.",
                },
                { t: "shot", id: "mcp-setup" },
                { t: "h2", text: "Set up a client" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open the setup panel",
                            body: "Click **Setup MCP for AI Clients** in the Tools view (MCP group), or run **QuickDB: Auto-Configure MCP for Detected Clients**. It only opens the panel; nothing is written yet.",
                        },
                        {
                            title: "Step 1: choose the connections",
                            body: "Switch on each connection AI clients may use. This is the same as **Expose to AI clients via MCP** in the connection form.",
                        },
                        {
                            title: "Step 2: choose clients and permissions",
                            body: "Each client card shows whether it was **Detected** on this machine and where its config lives. Tick the databases that client may see and set the access level for each:",
                            list: [
                                "**Auto**: read and write tools, with write access decided by the database credentials.",
                                "**Read**: read-only tools only.",
                                "**Write**: read and write tools.",
                            ],
                        },
                        {
                            title: "Click Setup (or Setup All Detected)",
                            body: "QuickDB writes that client's config file, saves a `.quickdb-backup` of the old one first, and encrypts any embedded passwords with a key tied to this machine. The entry uses an absolute path to your Node.js (18 or newer), so it starts even when the client app doesn't inherit your shell's `PATH` (nvm, fnm, volta).",
                        },
                        {
                            title: "Restart the AI client",
                            body: "The QuickDB tools appear after a restart. Ask it something like *list the tables in Shop and chart orders per month*.",
                        },
                    ],
                },
                {
                    t: "warn",
                    text: "Whatever the access level, every write (INSERT, UPDATE, DELETE, DDL) asks for your approval each time before it runs.",
                },
                { t: "h2", text: "Supported clients" },
                {
                    t: "table",
                    head: ["Client", "Config QuickDB writes"],
                    rows: [
                        [
                            "Claude Desktop",
                            "`claude_desktop_config.json` (including Microsoft Store installs on Windows)",
                        ],
                        ["Claude Code", "`~/.claude.json`"],
                        ["Cursor", "`~/.cursor/mcp.json`"],
                        [
                            "Antigravity",
                            "`~/.gemini/antigravity/mcp_config.json`",
                        ],
                        ["Windsurf", "`~/.codeium/windsurf/mcp_config.json`"],
                        [
                            "VS Code",
                            "Built-in MCP provider, or the user `mcp.json`",
                        ],
                        ["Continue", "`~/.continue/mcpServers/quickdb.yaml`"],
                        ["Cline, Roo Code, Kiro", "Their own settings files"],
                    ],
                },
                {
                    t: "p",
                    text: "Afterwards QuickDB keeps the clients you set up in sync when connections change. It never adds itself to a client you didn't choose.",
                },
            ],
        },
        {
            slug: "mcp/tools",
            title: "MCP tools and the CLI server",
            lead: "Browse the 67 tools QuickDB gives AI agents, and run the MCP server from a terminal without an editor.",
            blocks: [
                { t: "h2", text: "The MCP Tools panel" },
                {
                    t: "p",
                    text: "Run **QuickDB: MCP Tools** (or **MCP Tools** in the Tools view) to see every tool with its description, grouped (Connections, Schema, Read, Write, Stats, Visualization, Design, Admin, Reports, AI, Monitor) and searchable, with counts of read and write tools. Write tools are marked, and each tool has a **Copy** button.",
                },
                { t: "shot", id: "mcp-tools" },
                {
                    t: "table",
                    head: ["Group", "Examples"],
                    rows: [
                        [
                            "Introspection & schema",
                            "`quickdb_list_connections`, `quickdb_list_tables`, `quickdb_describe_table`, `quickdb_get_schema`, `quickdb_list_indexes`",
                        ],
                        [
                            "Running queries",
                            "`quickdb_execute_query`, `quickdb_execute_write`, `quickdb_explain_query`, `quickdb_profile_query`",
                        ],
                        [
                            "Rows",
                            "`quickdb_get_rows`, `quickdb_insert_row`, `quickdb_update_rows`, `quickdb_delete_rows`, `quickdb_sample_rows`",
                        ],
                        [
                            "Charts & reports",
                            "`quickdb_visualize_query`, `quickdb_chart_gallery`, `quickdb_generate_dashboard`, `quickdb_generate_report`",
                        ],
                        [
                            "Admin",
                            "`quickdb_list_users`, `quickdb_grant_privilege`, `quickdb_kill_query`, `quickdb_table_maintenance`",
                        ],
                        [
                            "Monitoring",
                            "`quickdb_server_status`, `quickdb_active_sessions`, `quickdb_slow_queries`, `quickdb_lock_monitor`",
                        ],
                        [
                            "AI & ML",
                            "`quickdb_ai_schema_context`, `quickdb_ml_train`, `quickdb_ml_predict`, `quickdb_ml_export_sql`",
                        ],
                    ],
                },
                { t: "h2", text: "Run the server from a terminal" },
                {
                    t: "p",
                    text: "The MCP server is a standalone stdio program, so scripts and other tools can use it without VS Code. It ships inside the extension as `dist/server.js` (in a source checkout, `out/server/index.js`); the configs QuickDB writes show the full path. Pass connections in the `QUICKDB_CONNECTIONS` environment variable:",
                },
                {
                    t: "code",
                    lang: "bash",
                    code: 'export QUICKDB_CONNECTIONS=\'[{"id":"shop","name":"Shop","type":"sqlite","filepath":"/path/to/shop.db"}]\'\nnode /path/to/quickdb-extension/dist/server.js',
                },
                {
                    t: "p",
                    text: "**QuickDB: Start MCP Server** and **QuickDB: Stop MCP Server** control the server inside VS Code; **QuickDB: Generate Cursor Rules** writes a rules file that tells Cursor how to use QuickDB's tools.",
                },
            ],
        },
    ],
};
