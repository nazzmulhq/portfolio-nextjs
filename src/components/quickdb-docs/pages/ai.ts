import type { DocSection } from "../types";

export const AI_MCP: DocSection = {
    title: "AI & MCP",
    pages: [
        {
            slug: "ai/settings",
            title: "AI Settings (Provider / Key)",
            lead: "Choose which model powers QuickDB's AI features: your editor's own model, a cloud provider with your API key, or a model server on your computer. Then test it and tune how it answers.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-aisettings",
                    caption:
                        "The Cloud (API key) and Local tabs, with LM Studio chosen.",
                },
                {
                    t: "p",
                    text: "Open it from the **Tools** view (**AI → AI Settings (Provider / Key)**) or run **QuickDB: AI Settings (Provider / Key)**. Every AI tool uses what you choose here: [AI SQL Assistant](/quickdb/ai/sql), [AI Chat](/quickdb/ai/chat), [AI Advisor](/quickdb/ai/advisor), [AI Data Quality](/quickdb/ai/quality) and the AI table descriptions in [Schema Docs](/quickdb/schema/docs).",
                },
                { t: "h2", text: "Which tab should I use?" },
                {
                    t: "table",
                    head: ["You have", "Use", "Cost and privacy"],
                    rows: [
                        [
                            "GitHub Copilot in VS Code",
                            "[Editor model](#editor-model)",
                            "No key; uses your Copilot plan",
                        ],
                        [
                            "A cloud API key",
                            "[Cloud (API key)](#cloud)",
                            "Billed by the provider; prompts go to it",
                        ],
                        [
                            "Ollama, LM Studio or another local server",
                            "[Local](#local)",
                            "Free; nothing leaves your machine",
                        ],
                        [
                            "Cursor, Windsurf or VSCodium",
                            "Local, Cloud, or Editor model with a [fallback](#fallback)",
                            "As for the tab you pick",
                        ],
                    ],
                },
                {
                    t: "p",
                    text: "Cursor, Windsurf and VSCodium don't lend their built-in AI to extensions, so there QuickDB needs a local server or a cloud key. The **Provider** switch at the top {{1}} picks the tab; only the chosen one is used. Edits take effect when you click **Save** {{6}} at the top right. API keys are the exception: they are stored as soon as you click **Save key**.",
                },
                { t: "h2", text: "Editor model", id: "editor-model" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "See what your editor offers",
                            body: "The first line {{2}} names the editor QuickDB runs in and whether it has VS Code's Language Model API. With GitHub Copilot installed and signed in, **Model** lists every chat model it lends, with its vendor and context size: pick one, or leave it blank for the editor's default. Without one, a yellow note {{3}} says what to install. The tag in the corner counts the models found.",
                            shot: "ai-01-editor",
                        },
                        {
                            title: "Choose a fallback",
                            body: "**When the editor has no model** {{4}} decides what **Editor model** uses in an editor that lends none, or before Copilot is set up. The choices are in the table below.",
                            shot: "ai-02-fallback",
                        },
                        {
                            title: "Refresh, then allow QuickDB",
                            body: "After installing or signing in to Copilot, click **Refresh models** {{5}}. The first AI request makes VS Code ask whether QuickDB may use the model: choose **Allow**.",
                        },
                    ],
                },
                { t: "h3", text: "Fallback choices", id: "fallback" },
                {
                    t: "table",
                    head: ["When the editor has no model", "What QuickDB uses"],
                    rows: [
                        [
                            "**A local server when one is running** (default)",
                            "Ollama if it is running, otherwise the server chosen on the [Local](#local) tab. It never falls back to a paid API",
                        ],
                        ["**Local — Ollama**", "Always Ollama"],
                        [
                            "**Local — LM Studio** (or the server chosen on Local)",
                            "Always that server",
                        ],
                        [
                            "**Cloud — Anthropic (Claude)** (or the provider chosen on Cloud)",
                            "That cloud provider with its saved key; requests are billed by it. The option says “add its key under Cloud” until a key is saved",
                        ],
                        [
                            "**Nothing — show how to get an editor model**",
                            "No fallback: AI tools explain how to get an editor model",
                        ],
                    ],
                },
                {
                    t: "tip",
                    text: "In the Model list, Copilot's **Auto** entry picks a model per request and may answer an extension with nothing. Pick a named model if replies come back empty.",
                },
                { t: "h2", text: "Cloud (API key)", id: "cloud" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Pick the provider",
                            body: "Open **Provider** and choose who to call. Providers you already saved a key for are marked **key saved**.",
                            shot: "ai-04-vendors",
                        },
                        {
                            title: "Paste the API key and click Save key",
                            body: "Get a key from the link under the field {{3}}, paste it {{2}} and click **Save key** (or press [[Enter]]). The tag in the corner turns to **key saved**. The field then reads “saved — paste a new key to replace it”: paste another key and click **Replace**, or click the bin to remove it. **Keys saved for** {{4}} lists every provider with a key; click one to switch to it. Each provider {{1}} keeps its own key.",
                            shot: "ai-05-cloud",
                        },
                        {
                            title: "Choose the model",
                            body: "Type in **Model** {{5}} or pick a suggestion {{6}}; each comes with a note such as “faster, lower cost”. Leave it blank to use the default named in the label. It is free text, so a model released after this version of QuickDB can be typed in.",
                        },
                        {
                            title: "Optional: list models, or use another endpoint",
                            body: "For OpenAI and the providers that speak its API, **Load models** {{1}} lists every model your key can use (it needs the key). **Custom API base URL** {{2}} sends requests somewhere else: for OpenAI, any OpenAI-compatible endpoint such as Azure OpenAI, Together or a company gateway; for Anthropic and Google, a proxy in front of the official API. Leave it blank to call the provider directly.",
                            shot: "ai-06-cloud-openai",
                        },
                    ],
                },
                {
                    t: "table",
                    head: [
                        "Provider",
                        "Default model",
                        "Get a key",
                        "Load models",
                    ],
                    rows: [
                        [
                            "Anthropic (Claude)",
                            "`claude-opus-5-5` (also `claude-sonnet-5-5`, `claude-haiku-5-5`)",
                            "[console.anthropic.com](https://console.anthropic.com/settings/keys)",
                            "—",
                        ],
                        [
                            "OpenAI",
                            "`gpt-4o-mini` (also `gpt-4o`, `o4-mini`)",
                            "[platform.openai.com](https://platform.openai.com/api-keys)",
                            "Yes",
                        ],
                        [
                            "Google (Gemini)",
                            "`gemini-2.0-flash` (also `gemini-1.5-pro`)",
                            "[aistudio.google.com](https://aistudio.google.com/apikey)",
                            "—",
                        ],
                        [
                            "Hugging Face",
                            "`meta-llama/Llama-3.3-70B-Instruct`",
                            "[huggingface.co](https://huggingface.co/settings/tokens)",
                            "Yes",
                        ],
                        [
                            "OpenRouter",
                            "`openai/gpt-4o-mini`",
                            "[openrouter.ai](https://openrouter.ai/keys)",
                            "Yes",
                        ],
                        [
                            "Groq",
                            "`llama-3.3-70b-versatile`",
                            "[console.groq.com](https://console.groq.com/keys)",
                            "Yes",
                        ],
                        [
                            "Mistral",
                            "`mistral-large-latest` (also `codestral-latest`)",
                            "[console.mistral.ai](https://console.mistral.ai/api-keys)",
                            "Yes",
                        ],
                        [
                            "DeepSeek",
                            "`deepseek-chat` (also `deepseek-reasoner`)",
                            "[platform.deepseek.com](https://platform.deepseek.com/api_keys)",
                            "Yes",
                        ],
                        [
                            "xAI (Grok)",
                            "`grok-3-mini`",
                            "[console.x.ai](https://console.x.ai)",
                            "Yes",
                        ],
                    ],
                },
                {
                    t: "note",
                    text: "Keys are kept in VS Code's secret storage (backed by your system's keychain), one per provider, never in `settings.json` or in your workspace. **QuickDB: Set AI API Key** in the Command Palette saves one too.",
                },
                { t: "h2", text: "Local", id: "local" },
                {
                    t: "p",
                    text: "A model server on your computer, or on another machine you can reach, keeps everything private and needs no key. Pick the server from the cards {{1}}; each shows the port it usually listens on. **Ollama** has its own API and can download models from the panel. The others speak the OpenAI API: LM Studio, llama.cpp, Hugging Face TGI, vLLM, LocalAI, Jan, GPT4All, or **Other** for any server with `/v1/chat/completions` and `/v1/models`.",
                },
                { t: "h3", text: "Ollama" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Start Ollama and check the URL",
                            body: "Run `ollama serve` (the Ollama desktop app starts it for you). **Server URL** {{2}} is `http://localhost:11434` unless you changed it; click **Check**. The tag {{3}} says **reachable** with the number of installed models, or **unreachable** with a red note on what to do. When the URL is not the default, an arrow next to **Check** puts it back.",
                            shot: "ai-07-ollama",
                        },
                        {
                            title: "Pick a model",
                            body: "**Model** {{4}} lists the installed models. Leave it blank to use the first one.",
                        },
                        {
                            title: "Or pull a new one",
                            body: "Under **Pull a model** {{5}}, type a name or click a suggestion, then click **Pull**. A progress bar shows the download, and the model appears in the list when it is done. **Browse the Ollama model library** opens [ollama.com/library](https://ollama.com/library).",
                        },
                    ],
                },
                {
                    t: "table",
                    head: ["Suggested model", "Good for", "Download"],
                    rows: [
                        ["`qwen2.5-coder:7b`", "Code and SQL", "~4.7 GB"],
                        ["`sqlcoder:7b`", "SQL only", "~4.1 GB"],
                        ["`llama3.1:8b`", "General", "~4.7 GB"],
                        ["`llama3.2:3b`", "Fast, small", "~2 GB"],
                        ["`deepseek-coder-v2:16b`", "Code", "~8.9 GB"],
                        ["`mistral:7b`", "General", "~4.1 GB"],
                        ["`gemma2:9b`", "General", "~5.4 GB"],
                        ["`phi3:mini`", "Tiny and fast", "~2.2 GB"],
                    ],
                },
                {
                    t: "h3",
                    text: "LM Studio and other OpenAI-compatible servers",
                },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Pick the server",
                            body: "Click its card {{1}}. The URL field {{2}} shows the server's usual address, with a line under it on how to start the server. Type another URL if yours differs, including `/v1`, then click **Check**.",
                            shot: "ai-09-lmstudio",
                        },
                        {
                            title: "Pick a model",
                            body: "**Model** {{3}} suggests what the server lists at `/v1/models`. Leave it blank for the first one. If the server lists none, load a model in it first.",
                        },
                        {
                            title: "Add a key only if the server asks",
                            body: "Most local servers need no key. If yours does (vLLM started with `--api-key`, for example), paste it in **API key** {{4}} and click **Save key**; it is stored like a cloud key.",
                        },
                    ],
                },
                {
                    t: "table",
                    head: ["Server", "Default URL", "How to start it"],
                    rows: [
                        [
                            "LM Studio",
                            "`http://localhost:1234/v1`",
                            "Load a model, then start the server on the **Developer** tab",
                        ],
                        [
                            "llama.cpp",
                            "`http://localhost:8080/v1`",
                            "`llama-server -m model.gguf --port 8080`",
                        ],
                        [
                            "Hugging Face TGI",
                            "`http://localhost:8080/v1`",
                            "Text Generation Inference 1.4 or later, e.g. in Docker with `--model-id <model>`",
                        ],
                        [
                            "vLLM",
                            "`http://localhost:8000/v1`",
                            "`vllm serve <model>`",
                        ],
                        [
                            "LocalAI",
                            "`http://localhost:8080/v1`",
                            "`docker run -p 8080:8080 localai/localai`",
                        ],
                        [
                            "Jan",
                            "`http://localhost:1337/v1`",
                            "Turn on the **Local API Server** in Jan's settings",
                        ],
                        [
                            "GPT4All",
                            "`http://localhost:4891/v1`",
                            "Enable the **Local API Server** in GPT4All's settings",
                        ],
                        [
                            "Other (OpenAI-compatible)",
                            "`http://localhost:8080/v1`",
                            "Any server with `/v1/chat/completions` and `/v1/models`",
                        ],
                    ],
                },
                {
                    t: "tip",
                    text: "A server on another computer works too: use its address, such as `http://192.168.1.20:11434` for Ollama. Prompts then go to that machine, so keep it on a network you trust.",
                },
                { t: "h2", text: "Test your settings", id: "test" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Click Send test message",
                            body: "**Send test message** {{1}} asks the model to reply with the word OK, using the settings in the form, even before you save them. A green line names the model that answered, the provider and the time it took. A red one {{2}} says what is wrong; the common messages are in the table below.",
                            shot: "ai-08-test",
                        },
                        {
                            title: "Check every provider",
                            body: "**Check all providers** {{6}} lists the providers with a green or red dot, using the **saved** settings: the editor model, the chosen cloud provider (does it have a key?), Ollama and the chosen local server (do they answer?). It doesn't send a request to the cloud provider; use **Send test message** for that.",
                        },
                    ],
                },
                {
                    t: "table",
                    head: ["The test says", "What to do"],
                    rows: [
                        [
                            "“… has no language model QuickDB can use”",
                            "Install GitHub Copilot (or another model extension), sign in, then click **Refresh models**. Or choose a [fallback](#fallback), or use the Local or Cloud tab",
                        ],
                        [
                            "“No API key for …”",
                            "Paste the key on the Cloud tab and click **Save key**",
                        ],
                        [
                            "“… error 401” or “403”",
                            "The key is wrong, revoked or lacks access to the model: paste a new one and click **Replace**",
                        ],
                        [
                            "“Can't reach … at …”",
                            "Start the server, or correct its URL on the Local tab, then click **Check**",
                        ],
                        [
                            "“… has no model loaded”",
                            "Load a model in the server, or pull one in Ollama",
                        ],
                        [
                            "No answer before the timeout",
                            "Raise **Request timeout** below, or pick a smaller or faster model",
                        ],
                    ],
                },
                { t: "h2", text: "Generation", id: "generation" },
                {
                    t: "table",
                    head: ["Setting", "Range", "Default", "What it does"],
                    rows: [
                        [
                            "**Temperature** {{3}}",
                            "0 (exact) to 1 (creative)",
                            "0.20",
                            "How much the answer may vary. Keep 0 to 0.3 for SQL, so the same question gives the same query",
                        ],
                        [
                            "**Max tokens** {{4}}",
                            "64 to 32,000",
                            "1,024",
                            "The longest reply allowed. Raise it if answers about big schemas stop halfway",
                        ],
                        [
                            "**Request timeout** {{5}}",
                            "5 to 600 seconds",
                            "60",
                            "Gives up instead of waiting forever when a model stalls. Local models on a slow machine may need more",
                        ],
                    ],
                },
                {
                    t: "p",
                    text: "Once you change any of them, **Reset to defaults** appears in the card's corner.",
                },
                { t: "h2", text: "Save, discard or reset", id: "save" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Save or discard your edits",
                            body: "As soon as the form differs from what is saved, **Unsaved changes** {{1}} appears. **Save** stores the settings; **Discard** {{2}} puts the form back to the saved ones.",
                            shot: "ai-10-reset",
                        },
                        {
                            title: "Start over with Reset…",
                            body: "**Reset…** returns the provider, models, server URLs and generation settings to their defaults. Tick **Also remove saved API keys** {{3}} to delete every saved key as well, then click **Reset**.",
                        },
                    ],
                },
                {
                    t: "p",
                    text: "The settings are ordinary VS Code settings (`quickdb.ai.provider`, `quickdb.ai.model`, `quickdb.ai.ollamaUrl` and so on), listed under [Settings](/quickdb/reference/settings). Keys are never among them.",
                },
                { t: "h2", text: "What is sent to the model", id: "privacy" },
                {
                    t: "list",
                    items: [
                        "Your question, plus a compact outline of the schema it needs: table and column names, types and primary keys. Table rows are not sent, unless you paste some into AI Chat yourself (a query result or an error, for example).",
                        "[AI Data Quality](/quickdb/ai/quality) sends the table's profile: row and null counts, distinct counts, and each column's smallest and largest value.",
                        "SQL a model writes is shown to you first. It runs only when you click **Run**.",
                        "With **Local**, all of it stays on your machine. With **Editor model**, it goes to the provider behind your editor's model, such as GitHub Copilot.",
                    ],
                },
                {
                    t: "tip",
                    text: "Not set up yet? Every AI panel shows a hint with an **Open AI Settings** button instead of failing.",
                },
            ],
        },
        {
            slug: "mcp/setup",
            title: "Setup MCP for AI Clients",
            lead: "Let Cursor, Claude, Windsurf and seven more AI clients query your databases through QuickDB's MCP server, with writes held for your approval.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-mcpsetup",
                    caption:
                        "Read access and per-database access for a detected client.",
                },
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
            title: "MCP Tools",
            lead: "Browse the 67 tools QuickDB gives AI agents, and run the MCP server from a terminal without an editor.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-mcptools",
                    caption:
                        "Browsing the MCP tools by group, then searching them.",
                },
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
