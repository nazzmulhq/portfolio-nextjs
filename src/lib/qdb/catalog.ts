interface PlanCatalogEntry {
    code: string;
    name: string;
    priceCents: number;
    currency: string;
    billingInterval: "month" | "year" | "custom";
    deviceLimit: number;
    description: string;
    sortOrder: number;
    badgeLabel: string | null;
    /** Tool or permission id → included. Every one gets a row so the feature matrix has a cell for it. */
    features: Record<string, boolean>;
}

export type ToolCategory = "Core" | "Productivity" | "Insights" | "AI";

/**
 * The extension tools a plan can include: plan feature keys are these ids, and
 * the signed lease lists the ones a member may open. Mirrors QuickDB's
 * `src/core/licensing/features.ts` (FEATURES): add a tool in both places.
 */
export const EXTENSION_TOOLS: readonly { key: string; name: string; category: ToolCategory; description: string }[] = [
    { key: "connections", name: "Connections & Explorer", category: "Core", description: "Add connections; browse, create and change databases, tables and indexes" },
    { key: "table_viewer", name: "Table Viewer", category: "Core", description: "Spreadsheet view of table rows with editing, filters and charts" },
    { key: "query_console", name: "SQL Console", category: "Core", description: "Write and run SQL with autocomplete and query history" },
    { key: "query_builder", name: "Query Builder", category: "Core", description: "Build queries visually: joins, filters, groups" },
    { key: "saved_queries", name: "Saved Queries", category: "Core", description: "Saved query library and workspaces" },
    { key: "snippets", name: "SQL Snippets", category: "Core", description: "Reusable SQL library, also offered in the console" },
    { key: "import_export", name: "Import, Export, Backup & Transfer", category: "Core", description: "CSV, JSON, SQL and Excel import/export, backups, restores and cross-engine transfer" },
    { key: "erd", name: "ERD Diagram", category: "Core", description: "Entity-relationship diagrams and table design" },
    { key: "mcp", name: "MCP Tools & AI Agents", category: "Core", description: "QuickDB's tools for Copilot, Cursor, Claude and other AI agents" },
    { key: "data_compare", name: "Data Compare", category: "Productivity", description: "Diff two tables row by row" },
    { key: "schema_compare", name: "Schema Compare", category: "Productivity", description: "Diff two schemas and generate the migration DDL" },
    { key: "pivot", name: "Pivot Table", category: "Productivity", description: "Cross-tab a table into a pivot grid" },
    { key: "aggregation_builder", name: "Aggregation Builder", category: "Productivity", description: "Group and aggregate rows without SQL" },
    { key: "code_gen", name: "Code Generator", category: "Productivity", description: "Types, validators, ORM models and schemas from tables" },
    { key: "migration_generator", name: "Migration Generator", category: "Productivity", description: "Up/down migrations for 11 migration tools" },
    { key: "seed_data", name: "Seed Data", category: "Productivity", description: "Generate realistic fake rows" },
    { key: "schema_search", name: "Find in Database", category: "Productivity", description: "Search names and values across a database" },
    { key: "data_profile", name: "Data Profile", category: "Insights", description: "Per-column nulls, distinct values, min and max" },
    { key: "index_analysis", name: "Index Analysis", category: "Insights", description: "Find redundant or missing indexes" },
    { key: "database_health", name: "Database Health", category: "Insights", description: "Table sizes, row counts and totals" },
    { key: "query_profiler", name: "Query Profiler", category: "Insights", description: "EXPLAIN plans with timings" },
    { key: "server_monitor", name: "Server Monitor", category: "Insights", description: "Live server status and sessions" },
    { key: "scheduled_jobs", name: "Scheduled Jobs", category: "Insights", description: "Run SQL on a schedule with retries and run history" },
    { key: "monitoring_history", name: "Monitoring History", category: "Insights", description: "Server metrics sampled over time, with charts and alerts" },
    { key: "dashboards", name: "Dashboards", category: "Insights", description: "Multi-chart dashboards from queries" },
    { key: "schema_docs", name: "Schema Docs", category: "Insights", description: "Data dictionary as Markdown, HTML or JSON" },
    { key: "user_privileges", name: "Users & Privileges", category: "Insights", description: "Database users, roles and grants" },
    { key: "ai_sql", name: "AI SQL Assistant", category: "AI", description: "Write and explain SQL from plain language" },
    { key: "ai_chat", name: "AI Chat", category: "AI", description: "Chat about a database, grounded in its schema" },
    { key: "ai_advisor", name: "AI Advisor", category: "AI", description: "Index and performance advice" },
    { key: "ai_data_quality", name: "AI Data Quality", category: "AI", description: "Find data quality problems" },
    { key: "ai_schema_docs", name: "AI Schema Descriptions", category: "AI", description: "AI-written table and column descriptions in Schema Docs" },
    { key: "ml_playground", name: "ML Playground", category: "AI", description: "In-process AutoML with SQL deployment" },
];

export const TOOL_CATEGORIES: readonly ToolCategory[] = ["Core", "Productivity", "Insights", "AI"];

export type PermissionGroup =
    | "Connections"
    | "Schema"
    | "Users & privileges"
    | "Data"
    | "Queries"
    | "Dashboards"
    | "Charts"
    | "ER diagrams"
    | "Jobs & monitoring"
    | "Server"
    | "AI agents";

/**
 * What a member may do inside the tools: change schema, add, edit or delete
 * rows, import, export, chart, download images, let AI agents write. A plan
 * lists these next to its tools and the lease carries them (`fv` says which:
 * 2 = the first eleven, 3 = with session_kill, 4 = with the grid, script,
 * saved-query and dashboard actions, 5 = all of them).
 * Mirrors PERMISSIONS in QuickDB's `src/core/licensing/features.ts`, which
 * enforces them. `tools` lists the tools each one is checked in, its home
 * tool first: the admin console nests the action under each of them.
 */
export const PLAN_PERMISSIONS: readonly {
    key: string;
    name: string;
    group: PermissionGroup;
    description: string;
    tools: readonly string[];
}[] = [
    { key: "schema_create", name: "Create databases & tables", group: "Schema", description: "Create databases, schemas, tables, views and indexes, from the sidebar, Table Manager, ERD or SQL", tools: ["connections", "erd", "query_console", "schema_compare"] },
    { key: "schema_alter", name: "Change table structure", group: "Schema", description: "Add, change, rename or move columns and tables", tools: ["connections", "schema_compare", "query_console", "table_viewer", "erd"] },
    { key: "schema_drop", name: "Drop & empty", group: "Schema", description: "Drop or empty databases, schemas, tables, views and indexes", tools: ["connections", "query_console", "schema_compare"] },
    { key: "data_insert", name: "Add rows", group: "Data", description: "Insert rows in the table grid, Seed Data, SQL Console and AI agents", tools: ["table_viewer", "seed_data", "query_console"] },
    { key: "data_update", name: "Edit rows", group: "Data", description: "Change cell values in the table grid, and run UPDATE, MERGE or procedures", tools: ["table_viewer", "query_console"] },
    { key: "data_delete", name: "Delete rows", group: "Data", description: "Delete rows in the table grid and run DELETE statements", tools: ["table_viewer", "query_console"] },
    { key: "data_import", name: "Import & restore", group: "Data", description: "Import files, restore backups and transfer data into a database", tools: ["import_export"] },
    { key: "data_export", name: "Export & backup", group: "Data", description: "Export tables and query results, and take backups", tools: ["import_export", "table_viewer", "query_console", "monitoring_history", "ai_chat"] },
    { key: "visualization", name: "Visualization", group: "Charts", description: "Turn table rows and query results into charts", tools: ["table_viewer", "query_console", "query_builder", "ai_chat"] },
    { key: "export_image", name: "Image download", group: "Charts", description: "Download charts, dashboards and ER diagrams as PNG or SVG", tools: ["erd", "dashboards", "ml_playground", "table_viewer", "query_console"] },
    { key: "mcp_write", name: "AI agent writes", group: "AI agents", description: "Let AI agents change data or schema through QuickDB's MCP tools (reads need MCP Tools & AI Agents)", tools: ["mcp"] },
    { key: "session_kill", name: "Stop sessions", group: "Server", description: "Stop other sessions and running queries from Server Monitor, SQL (KILL, pg_terminate_backend) or AI agents", tools: ["server_monitor", "query_console", "mcp"] },
    // fv 4: the grid actions, create scripts, saved queries and dashboards.
    { key: "data_clone", name: "Clone & duplicate rows", group: "Data", description: "Duplicate a row or clone the selected rows as new rows in the table grid (saving them also needs Add rows)", tools: ["table_viewer"] },
    { key: "data_paste", name: "Paste rows", group: "Data", description: "Paste rows from the clipboard or the Paste Playground into the table grid (saving them also needs Add rows)", tools: ["table_viewer"] },
    { key: "data_filter", name: "Filter rows", group: "Data", description: "Filter the table grid: filter bar, column filters, WHERE clauses, Filter / Exclude by value and related-row links", tools: ["table_viewer"] },
    { key: "data_copy", name: "Copy data", group: "Data", description: "Copy cells and rows from the table grid and SQL Console results to the clipboard", tools: ["table_viewer", "query_console"] },
    { key: "schema_script", name: "Create scripts", group: "Schema", description: "See and copy CREATE scripts: a table's in Table Manager's SQL preview, object definitions in Database Objects, CREATE statements in Schema Docs, Code Generator's SQL DDL and AI agents", tools: ["connections", "schema_docs", "code_gen", "mcp"] },
    { key: "query_save", name: "Save queries", group: "Queries", description: "Save new or duplicated queries from SQL Console, Query Builder and Saved Queries, and save snippets", tools: ["query_console", "query_builder", "saved_queries", "snippets"] },
    { key: "query_edit", name: "Edit saved queries", group: "Queries", description: "Rename or change saved queries and snippets", tools: ["query_console", "query_builder", "saved_queries", "snippets"] },
    { key: "query_delete", name: "Delete saved queries", group: "Queries", description: "Delete saved queries and snippets, and clear the saved list and query history", tools: ["query_console", "query_builder", "saved_queries", "snippets"] },
    { key: "dashboard_create", name: "Create dashboards", group: "Dashboards", description: "Create new dashboards", tools: ["dashboards"] },
    { key: "dashboard_edit", name: "Edit dashboards", group: "Dashboards", description: "Add, change, resize, arrange and remove widgets, and rename dashboards", tools: ["dashboards"] },
    { key: "dashboard_delete", name: "Delete dashboards", group: "Dashboards", description: "Delete dashboards", tools: ["dashboards"] },
    // fv 5: connections, users and privileges, jobs and monitoring, saved charts and ER diagrams.
    { key: "connection_create", name: "Add connections", group: "Connections", description: "Add database connections from the sidebar, the connection form or a sample database", tools: ["connections"] },
    { key: "connection_edit", name: "Edit connections", group: "Connections", description: "Change a saved connection's settings", tools: ["connections"] },
    { key: "connection_delete", name: "Remove connections", group: "Connections", description: "Remove saved connections", tools: ["connections"] },
    { key: "user_manage", name: "Manage database users", group: "Users & privileges", description: "Create, change and drop database users, roles and logins in Users & Privileges, SQL or AI agents", tools: ["user_privileges", "query_console", "mcp"] },
    { key: "privilege_manage", name: "Grant & revoke", group: "Users & privileges", description: "Grant and revoke privileges and roles in Users & Privileges, SQL or AI agents", tools: ["user_privileges", "query_console", "mcp"] },
    { key: "job_create", name: "Create jobs", group: "Jobs & monitoring", description: "Create scheduled jobs and import them from a file", tools: ["scheduled_jobs"] },
    { key: "job_edit", name: "Edit jobs", group: "Jobs & monitoring", description: "Change, pause and resume scheduled jobs", tools: ["scheduled_jobs"] },
    { key: "job_delete", name: "Delete jobs", group: "Jobs & monitoring", description: "Delete scheduled jobs and their run history", tools: ["scheduled_jobs"] },
    { key: "job_run", name: "Run jobs now", group: "Jobs & monitoring", description: "Run a scheduled job on demand, or every due job from the command palette (scheduled runs keep their schedule)", tools: ["scheduled_jobs"] },
    { key: "monitor_edit", name: "Manage monitoring", group: "Jobs & monitoring", description: "Choose the connections Monitoring History watches, change their interval and alerts, and capture a snapshot now", tools: ["monitoring_history"] },
    { key: "monitor_delete", name: "Clear monitoring history", group: "Jobs & monitoring", description: "Delete monitoring snapshots", tools: ["monitoring_history"] },
    { key: "chart_save", name: "Save charts", group: "Charts", description: "Save charts in Visualization", tools: ["table_viewer", "query_console"] },
    { key: "chart_delete", name: "Delete saved charts", group: "Charts", description: "Delete saved charts", tools: ["table_viewer", "query_console"] },
    { key: "diagram_save", name: "Save ER diagrams", group: "ER diagrams", description: "Save new or duplicated ER diagrams, in the ERD tool or by AI agents", tools: ["erd", "mcp"] },
    { key: "diagram_edit", name: "Edit saved ER diagrams", group: "ER diagrams", description: "Rename saved ER diagrams and save changes into them", tools: ["erd", "mcp"] },
    { key: "diagram_delete", name: "Delete saved ER diagrams", group: "ER diagrams", description: "Delete saved ER diagrams", tools: ["erd", "mcp"] },
];

export const PERMISSION_GROUPS: readonly PermissionGroup[] = [
    "Connections",
    "Schema",
    "Users & privileges",
    "Data",
    "Queries",
    "Dashboards",
    "Charts",
    "ER diagrams",
    "Jobs & monitoring",
    "Server",
    "AI agents",
];

/** Admin-created features are stored with this prefix so they can never take a tool's or permission's id. */
export const CUSTOM_FEATURE_PREFIX = "custom_";

/** Tool and permission keys: the built-in plan features (custom ones live in the database). */
export const BUILTIN_FEATURE_KEYS: readonly string[] = [
    ...EXTENSION_TOOLS.map(t => t.key),
    ...PLAN_PERMISSIONS.map(p => p.key),
];

const CORE_TOOLS = EXTENSION_TOOLS.filter(t => t.category === "Core").map(t => t.key);

/** Seed features: `included` tools on, every other tool present but off, every permission on. */
function toolFeatures(included: readonly string[] | "all"): PlanCatalogEntry["features"] {
    return Object.fromEntries([
        ...EXTENSION_TOOLS.map(t => [t.key, included === "all" || included.includes(t.key)]),
        ...PLAN_PERMISSIONS.map(p => [p.key, true]),
    ]);
}

export const PLAN_CATALOG: PlanCatalogEntry[] = [
    {
        code: "free",
        name: "Free",
        priceCents: 0,
        currency: "usd",
        billingInterval: "month",
        deviceLimit: 1,
        description: "The core tools for individual developers exploring QuickDB.",
        sortOrder: 10,
        badgeLabel: null,
        features: toolFeatures([...CORE_TOOLS, "ml_playground"]),
    },
    {
        code: "pro",
        name: "Pro",
        priceCents: 1900,
        currency: "usd",
        billingInterval: "month",
        deviceLimit: 3,
        description: "Every QuickDB tool, including productivity, insights and AI, on 3 devices.",
        sortOrder: 20,
        badgeLabel: "Popular",
        features: toolFeatures("all"),
    },
    {
        code: "enterprise",
        name: "Enterprise",
        priceCents: 7900,
        currency: "usd",
        billingInterval: "month",
        deviceLimit: 15,
        description: "Every QuickDB tool on 15 devices.",
        sortOrder: 30,
        badgeLabel: null,
        features: toolFeatures("all"),
    },
];

export const RBAC_PERMISSIONS: { code: string; description: string }[] = [
    { code: "admin.access", description: "Access the platform admin management portal" },
    { code: "admin.users.read", description: "View user accounts, plans, billing and profile photos" },
    { code: "admin.users.manage", description: "Suspend or activate user accounts and manage roles" },
    { code: "admin.devices.manage", description: "View and revoke extension devices and sessions" },
    { code: "admin.subscriptions.manage", description: "Manage subscriptions, plans, and billing overrides" },
    { code: "admin.features.manage", description: "Toggle feature flags and user entitlements" },
    { code: "admin.settings.manage", description: "Manage system and user portal settings" },
    { code: "admin.security.read", description: "View audit logs, sign-in history and security events" },
];

export const RBAC_ROLES: {
    code: string;
    name: string;
    permissions: string[];
}[] = [
    {
        code: "super_admin",
        name: "Super Administrator",
        permissions: RBAC_PERMISSIONS.map(p => p.code),
    },
    {
        code: "admin",
        name: "Administrator",
        permissions: RBAC_PERMISSIONS.map(p => p.code),
    },
    {
        code: "support",
        name: "Support Specialist",
        permissions: ["admin.access", "admin.users.read", "admin.devices.manage", "admin.security.read"],
    },
    {
        code: "user",
        name: "Member",
        permissions: [],
    },
];
