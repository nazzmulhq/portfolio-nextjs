/**
 * Content for the public QuickDB documentation page (/quickdb).
 * Plain data so the page stays a static Server Component with no client JS.
 */

export interface DbCategory {
    label: string;
    icon: string;
    items: string[];
}

export interface FeatureWalkthrough {
    title: string;
    icon: string;
    steps: string[];
    note?: string;
}

export const DB_CATEGORIES: DbCategory[] = [
    { label: "MySQL family", icon: "M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 5.625c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125", items: ["MySQL", "MariaDB", "TiDB", "SingleStore", "StarRocks", "Apache Doris"] },
    { label: "PostgreSQL family", icon: "M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 5.625c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125", items: ["PostgreSQL", "CockroachDB", "Timescale", "Amazon Redshift", "Greenplum", "QuestDB", "RisingWave", "YugabyteDB", "KingbaseES", "Netezza", "PGlite"] },
    { label: "SQL Server family", icon: "M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 5.625c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125", items: ["SQL Server", "Azure SQL", "Azure Synapse", "SAP ASE (Sybase)", "Microsoft Fabric"] },
    { label: "SQLite family", icon: "M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 5.625c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125", items: ["SQLite", "libSQL (Turso)", "Cloudflare D1"] },
    { label: "Other relational", icon: "M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 5.625c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125", items: ["Oracle", "IBM DB2", "IBM i", "SAP HANA", "Teradata", "InterSystems IRIS", "Vertica", "Firebird", "Dameng", "Exasol", "H2", "Apache Derby", "Microsoft Access"] },
    { label: "Analytics / Warehouse", icon: "M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z", items: ["ClickHouse", "DuckDB", "MotherDuck", "DuckLake", "Snowflake", "BigQuery", "Databricks", "Trino", "Amazon Athena", "Apache Druid", "Apache Pinot", "Apache Hive", "Apache Impala"] },
    { label: "Document", icon: "M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z", items: ["MongoDB", "CouchDB", "Couchbase", "RavenDB", "Firebase Firestore", "Dataverse"] },
    { label: "Key-value / Cache", icon: "M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z", items: ["Redis", "Memcached", "Aerospike", "Amazon DynamoDB"] },
    { label: "Wide-column", icon: "M3.75 3v18m6-18v18m6-18v18M2.25 3.75h19.5", items: ["Cassandra", "ScyllaDB", "Google Spanner"] },
    { label: "Graph", icon: "M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z", items: ["Neo4j", "Memgraph", "TypeDB"] },
    { label: "Search", icon: "M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z", items: ["Elasticsearch", "OpenSearch"] },
    { label: "Time-series", icon: "M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z", items: ["InfluxDB"] },
    { label: "Multi-model", icon: "M6.429 9.75L2.25 12l4.179 2.25m0-4.5l5.571 3 5.571-3m-11.142 0L2.25 7.5 12 2.25l9.75 5.25-4.179 2.25m0 0L21.75 12l-4.179 2.25m0 0l4.179 2.25L12 21.75 2.25 16.5l4.179-2.25m11.142 0l-5.571 3-5.571-3", items: ["SurrealDB"] },
    { label: "Vector", icon: "M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z", items: ["Qdrant", "Milvus", "Pinecone", "Weaviate", "ChromaDB", "LanceDB"] },
    { label: "Streaming", icon: "M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5", items: ["Apache Kafka", "RabbitMQ"] },
    { label: "Files", icon: "M3.75 9.776c.112-.017.227-.026.344-.026h15.812c.117 0 .232.009.344.026m-16.5 0a2.25 2.25 0 00-1.883 2.542l.857 6a2.25 2.25 0 002.227 1.932H19.05a2.25 2.25 0 002.227-1.932l.857-6a2.25 2.25 0 00-1.883-2.542m-16.5 0V6a2.25 2.25 0 012.25-2.25h3.879a1.5 1.5 0 011.06.44l2.122 2.12a1.5 1.5 0 001.06.44h5.379a2.25 2.25 0 012.25 2.25v.776", items: ["CSV", "Excel", "Parquet", "Avro", "Apache Iceberg"] },
    { label: "SaaS", icon: "M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21", items: ["Salesforce"] },
];

export const FEATURES: FeatureWalkthrough[] = [
    {
        title: "Connections",
        icon: "M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244",
        steps: [
            "Click + in the sidebar or run QuickDB: Add Connection.",
            "Pick an engine (search the grid). The form adapts — file path for SQLite/DuckDB, host/port for servers, account id for Snowflake, etc.",
            "Optional: paste a mysql://, postgres://, mongodb:// or redis:// URL and the fields auto-fill.",
            "Optional: enable SSL/TLS, or an SSH tunnel — enter the bastion host/port/user plus a password or private-key path, and QuickDB forwards a local port through it.",
            "Optional: set a color (e.g. red for production) and choose whether the connection is exposed to AI clients via MCP.",
            "Click Test connection → Create.",
        ],
        note: "Edit / remove — hover a connection for inline ✎ / 🗑, or right-click for the full menu.",
    },
    {
        title: "Schema Explorer",
        icon: "M9 3.75H6.912a2.25 2.25 0 00-2.15 1.586l-1.32 4.66a2.25 2.25 0 00-.083.62v6.134c0 1.243 1.007 2.25 2.25 2.25h13.5c1.243 0 2.25-1.007 2.25-2.25v-6.134a2.25 2.25 0 00-.083-.62l-1.32-4.66a2.25 2.25 0 00-2.15-1.586H15",
        steps: [
            "Expand a connection to see databases (multi-db engines) or tables directly.",
            "Expand a table to see its columns with type icons.",
            "Hover actions per connection: New Query · Query Builder · ERD · Create Table/Database · Export · Import · Edit · Remove.",
            "Use Find table, or Speed Search (Ctrl/Cmd+F) to filter the whole tree — Esc clears it.",
            "Click any table to open the Table Viewer.",
        ],
    },
    {
        title: "Query Console",
        icon: "M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5",
        steps: [
            "Open via New Query on a connection, right-click → New SQL Query, or QuickDB: New SQL Query.",
            "Write with autocomplete (tables after FROM, columns after WHERE, dialect-aware keywords, auto-aliasing, smart JOIN with ready-made ON conditions), live linting with one-click fixes, Ctrl/Cmd+Click to go to a definition, F2 to rename an alias, and Format to reflow SQL.",
            "Run with Ctrl/Cmd+Enter (statement under caret), Run all, or Stop to cancel server-side.",
            "Explain shows the query plan; Profile opens the visual plan tree. Read-only blocks non-SELECT statements; auto-commit off enables manual Commit/Rollback.",
            "Results stream into a virtualized grid (smooth at 100k+ rows) — filter, sort, expand cells, Export to CSV/JSON, or send to Visualize.",
            "Multi-tab console, History (Ctrl/Cmd+Alt+E), Saved queries, templates, and AI actions (Ask AI / Explain / Optimize / Fix).",
        ],
    },
    {
        title: "Query Builder",
        icon: "M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.297 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.43.992a7.723 7.723 0 010 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.02-.397-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.991a7.48 7.48 0 010-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.28z",
        steps: [
            "Hover a connection → Query Builder (or QuickDB: Open Query Builder).",
            "Add tables to the canvas; pick columns, filters, joins, grouping, and ordering.",
            "Watch the live SQL preview — validated against the real schema as you build.",
            "Run in place, or Open in Console to keep iterating in a query tab.",
        ],
    },
    {
        title: "Table Viewer & Editing",
        icon: "M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5",
        steps: [
            "Click a table in the sidebar — the panel opens instantly with a progress indicator, then streams data (a 30s cache makes reopening instant).",
            "Edit inline: change cells, add rows, delete rows.",
            "Preview DML shows the exact SQL before you Save.",
            "Undo/redo, bulk fill, and paste from a spreadsheet.",
            "Navigate foreign keys — jump to referenced rows, or list every row that references one.",
            "Switch views: table grid · single record · transpose · tree · text.",
            "Cell helpers: Ctrl/Cmd+Alt+N → NULL, Ctrl/Cmd+Alt+D → DEFAULT, Ctrl/Cmd+Alt+Z → revert, Ctrl/Cmd+G → go to row.",
        ],
    },
    {
        title: "Data Visualization",
        icon: "M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z",
        steps: [
            "Run a query, then click Visualize (or QuickDB: Open Visualization).",
            "Pick a chart style from the searchable dropdown — 255 styles with image thumbnails (column, line, pie, heatmap, sankey, word cloud, graphs, and more).",
            "Map fields (X / Y / color / series / size) and choose an aggregation — sum, count, avg, min, max.",
            "Style & Options adds ~29 guided controls (legend, labels, colors, gridlines, radius…) with a live-updating preview.",
            "Export to PNG / SVG, or save the chart to your library.",
        ],
    },
    {
        title: "Dashboards",
        icon: "M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5",
        steps: [
            "Run QuickDB: Dashboards → New dashboard.",
            "Add widgets: + Chart, + Table, or + Card (KPI) — each with its own SQL query and connection.",
            "Arrange each widget's width (¼ … full) and height, and drag by the handle to reorder on the 12-column grid.",
            "Make it live — set a per-widget or whole-board auto-refresh interval.",
            "Save. Reopening a dashboard re-runs every widget against the live database.",
            "Toggle Report view for a clean display, or Edit to change it — dashboards list with widget counts and reopen to the exact saved layout.",
        ],
    },
    {
        title: "ERD",
        icon: "M13.5 16.875h3.375m0 0h3.375m-3.375 0V13.5m0 3.375v3.375M6 10.5h2.25a2.25 2.25 0 002.25-2.25V6a2.25 2.25 0 00-2.25-2.25H6A2.25 2.25 0 003.75 6v2.25A2.25 2.25 0 006 10.5zm0 9.75h2.25A2.25 2.25 0 0010.5 18v-2.25a2.25 2.25 0 00-2.25-2.25H6a2.25 2.25 0 00-2.25 2.25V18A2.25 2.25 0 006 20.25z",
        steps: [
            "Run QuickDB: Open ERD Diagram (or use the ERD hover action on a connection).",
            "QuickDB lays out your tables with columns — PK/FK badges — and foreign-key edges automatically, no manual arranging.",
        ],
    },
    {
        title: "Compare & Move Data",
        icon: "M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5",
        steps: [
            "Data Compare (QuickDB: Compare Data) — pick two tables + key columns to see added / removed / changed rows.",
            "Schema Compare (QuickDB: Compare Schema) — diff two schemas, generate migration DDL, then Apply Migration to run it after confirmation.",
            "Seed Data (QuickDB: Generate Seed Data) — realistic sample rows for a table.",
            "Import / Export — database and table level, with SQL-dump import progress.",
        ],
    },
    {
        title: "Performance & Health",
        icon: "M3 13.5l5.599-5.599c.376-.376.985-.376 1.36 0l3.084 3.084c.376.376.985.376 1.36 0L21 3.75M3 13.5v6.75h6.75M3 13.5L9.75 6.75",
        steps: [
            "Query Profiler — EXPLAIN / ANALYZE with a visual plan tree (PostgreSQL).",
            "Database Health — size, sessions, cache hit rates, table bloat.",
            "Data Profile — per-column null %, distinct counts, min/max.",
            "Index Analysis — unused, duplicate, and missing indexes.",
            "Server Monitor — live sessions, with the ability to kill a running query.",
        ],
    },
    {
        title: "Design & Generate",
        icon: "M9.53 16.122a3 3 0 00-5.78 1.128 2.25 2.25 0 01-2.4 2.245 4.5 4.5 0 008.4-2.245c0-.399-.078-.78-.22-1.128zm0 0a15.998 15.998 0 003.388-1.62m-5.043-.025a15.994 15.994 0 011.622-3.395m3.42 3.42a15.995 15.995 0 004.764-4.648l3.876-5.814a1.151 1.151 0 00-1.597-1.597L14.146 6.32a15.996 15.996 0 00-4.649 4.763m3.42 3.42a6.776 6.776 0 00-3.42-3.42",
        steps: [
            "Code Generator — model / DAO / ORM code straight from a table.",
            "Schema Docs — full Markdown documentation of a database, with optional row counts.",
            "Migration Generator — a migration script derived from the live schema.",
        ],
    },
    {
        title: "Security & Admin",
        icon: "M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z",
        steps: [
            "Users & Privileges lists users/roles and their grants.",
            "Create/drop users, and grant/revoke privileges — every write shows the exact SQL before you confirm it.",
            "RLS policies are surfaced where the engine supports them.",
        ],
    },
    {
        title: "AI Features",
        icon: "M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z",
        steps: [
            "Open AI Settings (QuickDB: AI Settings) — choose a provider: the editor's built-in model (no key), Ollama (local/private — default on desktop), or a cloud provider. Pick a model (live list from Ollama) and test reachability.",
            "AI SQL Assistant — natural language → SQL with schema context, plus Explain / Optimize / Fix / Document. \"Open in Console\" runs the result.",
            "AI Chat — schema-aware chat that can run suggested SQL (writes confirm first).",
            "AI Advisor — index & performance advice for a table.",
            "AI Data Quality — a quality report plus fix statements for a table.",
        ],
        note: "Not configured yet? Every AI panel shows a hint with an Open AI Settings button instead of failing.",
    },
    {
        title: "MCP — Connect AI Agents",
        icon: "M13 10V3L4 14h7v7l9-11h-7z",
        steps: [
            "Run QuickDB: Auto-Configure MCP for Detected Clients (or open the MCP Setup tab).",
            "Pick which of the 10 clients to configure: Cursor, Claude Desktop, Claude Code, Antigravity, VS Code, Windsurf, Continue, Cline, Roo Code, Kiro.",
            "Use the per-client checkboxes to choose exactly which connections each client can see.",
            "Click Setup — QuickDB writes the correct config for that client's JSON shape, backs up the previous file, and encrypts embedded credentials.",
        ],
        note: "Browse every tool in the MCP Tools panel. Mutating tools are gated behind an approval confirmer (default-deny in stdio).",
    },
];

export const DB_COUNT = DB_CATEGORIES.reduce((n, c) => n + c.items.length, 0);

export const PRODUCT_FACTS: { key: string; value: string; note: string }[] = [
    { key: "engines", value: String(DB_COUNT), note: "databases, warehouses, caches and files" },
    { key: "mcp_tools", value: "32", note: "exposed to AI agents over MCP" },
    { key: "ai_clients", value: "10", note: "configured in one click" },
    { key: "chart_styles", value: "255", note: "from any query result" },
];

export const HIGHLIGHTS: { title: string; body: string }[] = [
    {
        title: "One client for every database",
        body: `${DB_COUNT} engines across 59 driver families share one interface: PostgreSQL, MySQL, SQLite, MongoDB, Redis, ClickHouse, Snowflake and the rest.`,
    },
    {
        title: "A query console that behaves like an IDE",
        body: "Autocomplete, live linting, go-to-definition, cancel, transactions, multiple tabs, history and saved queries.",
    },
    {
        title: "Build queries without writing SQL",
        body: "The visual query builder handles joins and aggregations and validates every name against the live schema.",
    },
    {
        title: "Charts and live dashboards",
        body: "Turn any result into one of 255 chart styles, then pin charts, tables and KPI cards to dashboards that refresh themselves.",
    },
    {
        title: "AI that knows your schema",
        body: "Natural language to SQL, explain, optimize, fix, index advice and data-quality reports, on your editor's model, Ollama or a cloud provider.",
    },
    {
        title: "Your data, available to AI agents",
        body: "The built-in MCP server gives Cursor, Claude, Windsurf and seven more clients 32 tools, with write actions held for your approval.",
    },
];

export const QUICK_START: { title: string; body: string }[] = [
    {
        title: "Open QuickDB",
        body: "Click the QuickDB icon in the VS Code Activity Bar, or launch the desktop app.",
    },
    {
        title: "Add a connection",
        body: "Click + (or run “QuickDB: Add Connection”), pick your engine, fill in the fields it asks for or paste a postgres:// or mysql:// URL, then Test connection and Create.",
    },
    {
        title: "Browse",
        body: "Expand the connection to see databases and tables. Click a table to open it in the data grid.",
    },
    {
        title: "Query",
        body: "Hover the connection and choose New Query. Write SQL with autocomplete and press Ctrl/Cmd+Enter to run the statement under the cursor.",
    },
    {
        title: "Go further",
        body: "Visualize a result, build a dashboard, or connect an AI agent with “Setup MCP for AI Clients”.",
    },
];

export const MCP_CLIENTS = [
    "Cursor",
    "Claude Desktop",
    "Claude Code",
    "Antigravity",
    "VS Code",
    "Windsurf",
    "Continue",
    "Cline",
    "Roo Code",
    "Kiro",
];

export const SHOWCASE: { title: string; body: string; gif: string; width: number; height: number }[] = [
    {
        title: "Connect and import",
        body: "Add a server and import a database dump with progress.",
        gif: "/gifs/quickdb/connect-server-import-database.gif",
        width: 1280,
        height: 836,
    },
    {
        title: "Visual query builder",
        body: "Joins, filters and grouping without writing SQL.",
        gif: "/gifs/quickdb/query-builder.gif",
        width: 1280,
        height: 831,
    },
    {
        title: "Query console",
        body: "Autocomplete, linting and results that stay smooth at 100k rows.",
        gif: "/gifs/quickdb/queryconsole.gif",
        width: 1108,
        height: 720,
    },
    {
        title: "Charts from an AI prompt",
        body: "Ask an assistant for a chart; QuickDB's MCP server runs the query and draws it.",
        gif: "/gifs/quickdb/use-mcp-to-make-chart.gif",
        width: 1280,
        height: 720,
    },
    {
        title: "MCP setup panel",
        body: "Choose clients and connections, and QuickDB writes each client's config.",
        gif: "/gifs/quickdb/mcp-quickdb.gif",
        width: 1280,
        height: 731,
    },
    {
        title: "External AI clients",
        body: "Restart the client after setup and the QuickDB tools are there.",
        gif: "/gifs/quickdb/external-client-setup.gif",
        width: 1280,
        height: 831,
    },
];

export const DESKTOP_POINTS: string[] = [
    "Runs on Windows (.exe), macOS (.dmg) and Linux (.AppImage, .deb), built on Electron with the same database core and UI as the extension.",
    "One window with tabs and a sidebar that groups connections and tools: visualize, compare and move, performance, generate, admin, AI and MCP.",
    "AI runs locally on Ollama by default. Connections, saved queries, dashboards and charts are stored as JSON in your OS user-data folder.",
];

export const COMMAND_GROUPS: { title: string; commands: string[] }[] = [
    {
        title: "Connections and schema",
        commands: [
            "Add / Edit / Remove Connection",
            "Refresh",
            "Create, Edit, Drop, Empty or Move Table",
            "Create / Delete Index",
            "Empty Database",
            "Drop All Tables",
            "Create Sample Database",
        ],
    },
    {
        title: "Query and data",
        commands: [
            "New SQL Query",
            "Open Query Builder",
            "View Table Data",
            "Browse Query History",
            "Open Visualization",
            "Pivot Table",
            "Aggregation Builder",
            "SQL Snippets",
        ],
    },
    {
        title: "Compare and move",
        commands: [
            "Compare Data",
            "Compare Schema",
            "Generate Seed Data",
            "Import / Export Database",
            "Import / Export Table",
            "Backup / Restore Database",
        ],
    },
    {
        title: "Insights",
        commands: [
            "Database Health",
            "Index Analysis",
            "Profile Table Data",
            "Query Profiler",
            "Server Monitor",
            "Dashboards",
            "Query History Dashboard",
        ],
    },
    {
        title: "Design and generate",
        commands: [
            "Generate Code from Schema",
            "Generate Schema Docs",
            "Generate Migration",
            "Browse Database Objects",
            "Find in Database",
        ],
    },
    {
        title: "AI and MCP",
        commands: [
            "AI SQL Assistant",
            "AI Chat",
            "AI Advisor",
            "AI Data Quality",
            "AI Settings",
            "Set AI API Key",
            "MCP Tools",
            "Auto-Configure MCP for Detected Clients",
            "Start / Stop MCP Server",
            "Generate Cursor Rules",
        ],
    },
    {
        title: "Security and local data",
        commands: [
            "Users & Privileges",
            "Local Data (saved queries, notes, activity)",
            "Show Local Activity Database",
        ],
    },
];

export const SHORTCUTS: { keys: string; action: string; context: string }[] = [
    { keys: "Ctrl/Cmd+Enter", action: "Run the current statement", context: "Query console" },
    { keys: "Ctrl/Cmd+F", action: "Filter the connection tree", context: "Connections" },
    { keys: "Esc", action: "Clear the tree filter", context: "Connections" },
    { keys: "Ctrl/Cmd+Alt+E", action: "Browse history", context: "Active panel" },
    { keys: "Ctrl/Cmd+G", action: "Go to row", context: "Table viewer" },
    { keys: "Ctrl/Cmd+Alt+N", action: "Set cell to NULL", context: "Table viewer" },
    { keys: "Ctrl/Cmd+Alt+D", action: "Set cell to DEFAULT", context: "Table viewer" },
    { keys: "Ctrl/Cmd+Alt+Z", action: "Revert cell", context: "Table viewer" },
    { keys: "F2", action: "Rename alias or identifier", context: "Query console" },
];

export const SETTINGS: { key: string; description: string }[] = [
    { key: "quickdb.maxRowsPerPage", description: "Rows fetched per page in the table viewer" },
    { key: "quickdb.autoConnect", description: "Connect saved connections on startup" },
    { key: "quickdb.saveHistory", description: "Keep executed queries in local history" },
    { key: "quickdb.backupDir", description: "Default folder for backups" },
    { key: "quickdb.ai.provider", description: "AI provider: editor model, Ollama or cloud" },
    { key: "quickdb.ai.cloudProvider", description: "Cloud AI vendor when the provider is cloud" },
    { key: "quickdb.ai.model", description: "Model name, for example an Ollama model" },
    { key: "quickdb.ai.ollamaUrl", description: "Ollama server URL (default http://localhost:11434)" },
    { key: "quickdb.apiUrl", description: "Optional backend API URL" },
    { key: "quickdb.scheduledJobs.enabled", description: "Turn scheduled jobs on" },
];

export const SECURITY_POINTS: { title: string; body: string }[] = [
    {
        title: "Encrypted credentials in AI configs",
        body: "Passwords and SSH secrets written into MCP client configs are encrypted with AES-256-GCM using a key derived from the machine, so a copied config is useless elsewhere.",
    },
    {
        title: "Writes ask first",
        body: "Dropping, truncating, granting privileges, running migrations and AI-suggested writes all show the SQL and wait for confirmation.",
    },
    {
        title: "MCP is default-deny",
        body: "Tools that change data need approval before an AI agent can run them.",
    },
    {
        title: "Read-only mode",
        body: "The query console can block every non-SELECT statement at the source.",
    },
    {
        title: "Schema-checked query builder",
        body: "Table and column names are validated against the live schema before any SQL is generated.",
    },
    {
        title: "Passwordless accounts",
        body: "Your QuickDB account signs in with an email link, Google or GitHub; the extension gets short-lived, device-bound tokens you can revoke from the portal.",
    },
];

export const TROUBLESHOOTING: { problem: string; fix: string }[] = [
    {
        problem: "“Test connection” fails",
        fix: "Update QuickDB first. If it still fails, the message is the driver's real error: check host, port and credentials, or the SSL and SSH settings.",
    },
    {
        problem: "A panel looks out of date after an update",
        fix: "Run “Developer: Reload Window” so the newest panel bundle loads.",
    },
    {
        problem: "Chart text or axes are missing",
        fix: "Charts follow the editor theme. Close and reopen the panel if it was cached before a theme change.",
    },
    {
        problem: "The AI panel only shows a hint",
        fix: "AI isn't configured yet. Choose Open AI Settings, start Ollama with `ollama serve`, and pick an installed model.",
    },
    {
        problem: "MCP tools don't appear in my AI client",
        fix: "Restart the client after setup, and make sure the connection was ticked for that client.",
    },
    {
        problem: "The SSH tunnel fails",
        fix: "Check that the SSH host is reachable, the key file is readable, and the database host and port are the ones the bastion sees.",
    },
];

export const CHAPTERS: { id: string; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "install", label: "Install" },
    { id: "quick-start", label: "Quick start" },
    { id: "databases", label: "Databases" },
    { id: "features", label: "Features" },
    { id: "in-action", label: "In action" },
    { id: "ai-mcp", label: "AI & MCP" },
    { id: "account", label: "Your account" },
    { id: "desktop", label: "Desktop app" },
    { id: "reference", label: "Reference" },
    { id: "security", label: "Security" },
    { id: "troubleshooting", label: "Troubleshooting" },
];

export const LINKS = {
    marketplace: "https://marketplace.visualstudio.com/items?itemName=QuickDB.quickdb",
    openVsx: "https://open-vsx.org/extension/quickdb/quickdb",
    vscodeInstall: "vscode:extension/QuickDB.quickdb",
};
