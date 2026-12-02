import type { DocSection } from "../types";

export const CONNECTIONS: DocSection = {
    title: "Connections",
    pages: [
        {
            slug: "connections/create",
            title: "Create a connection",
            lead: "One form for 85 engines: pick the engine and QuickDB shows exactly the fields that engine needs.",
            blocks: [
                {
                    t: "clip",
                    id: "tour-connect",
                    caption: "Adding a PostgreSQL connection, start to finish.",
                },
                {
                    t: "shot",
                    id: "connect-02-form",
                    caption:
                        "The New Connection panel. The engine grid is on the left; the fields on the right change with the engine.",
                },
                { t: "h2", text: "Open the form" },
                {
                    t: "list",
                    items: [
                        "Click **+** in the Connections title bar, or the **Add Connection** button when the list is empty.",
                        "Run **QuickDB: Add Connection** from the Command Palette.",
                    ],
                },
                { t: "h2", text: "Choose the engine" },
                {
                    t: "p",
                    text: "Search the grid by name or nickname (`cockroach`, `tidb`, `redshift`, `mongo`…). The selected tile is highlighted and the form switches to that engine. The full list is in [Supported databases](/quickdb/reference/databases).",
                },
                { t: "h2", text: "Fill in the fields" },
                {
                    t: "table",
                    head: ["Kind of engine", "What the form asks for"],
                    rows: [
                        [
                            "**File** (SQLite, DuckDB, CSV, Excel, Parquet, Access…)",
                            "**Connection name** and **Database file**: type a path or click **Browse…**. For SQLite, `:memory:` opens a temporary in-memory database.",
                        ],
                        [
                            "**Server** (PostgreSQL, MySQL, SQL Server, Oracle, ClickHouse…)",
                            "**Host**, **Port** (the engine's default is pre-filled), **Username**, **Password**, and an optional **Database**: leave it empty to browse every database on the server.",
                        ],
                        [
                            "**MongoDB**",
                            "A **Connection string** such as `mongodb://user:pass@host:27017/database`, or the host fields.",
                        ],
                        [
                            "**Redis**",
                            "Host, port, an optional **Password** (leave it empty when there is no authentication) and the **Database index** (0–15, 0 by default).",
                        ],
                        [
                            "**Cloud warehouses** (Snowflake, BigQuery, Databricks…)",
                            "The account, project or workspace identifiers that service uses, plus its credentials.",
                        ],
                    ],
                },
                {
                    t: "tip",
                    text: "For server engines, **Quick fill from connection URL** accepts a URL such as `postgresql://user:pass@host:5432/dbname` and fills in every field from it.",
                },
                {
                    t: "p",
                    text: "PostgreSQL and MySQL also have **Connection timeout (seconds)**, 60 by default. Raise it for slow networks or very large databases.",
                },
                { t: "h2", text: "Optional settings" },
                {
                    t: "list",
                    items: [
                        "**Use SSL/TLS connection**: encrypts the connection. See [SSL and SSH tunnels](/quickdb/connections/ssl-ssh).",
                        "**SSH tunnel**: reach a database that is only visible from a bastion host.",
                        "**Color coding**: tints the connection's icon so you can tell environments apart at a glance (for example red for production).",
                        "**Expose to AI clients via MCP**: lets AI tools such as Cursor or Claude Desktop use this connection once you have [set up MCP](/quickdb/mcp/setup). Turn it off for databases AI should never see.",
                    ],
                },
                { t: "h2", text: "Test, then create" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Click Test connection",
                            body: "QuickDB connects with the values currently in the form, saved or not, and shows the result {{3}}. A failure shows the driver's own error message.",
                            shot: "connect-03-test",
                        },
                        {
                            title: "Click Create connection",
                            body: "The connection is saved and appears in the sidebar. Expand it to browse.",
                        },
                    ],
                },
                {
                    t: "note",
                    text: "Passwords and SSH secrets are encrypted (AES-256-GCM) in QuickDB's local database; the key is kept in your operating system's keychain through VS Code's secret storage. When QuickDB writes a connection into an AI client's MCP config, those secrets are encrypted with a key derived from this machine, so a copied config file is useless elsewhere.",
                },
            ],
        },
        {
            slug: "connections/ssl-ssh",
            title: "SSL and SSH tunnels",
            lead: "Encrypt the connection with SSL/TLS, or reach a private database through an SSH bastion host.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-sslssh",
                    caption:
                        "Turning on SSL/TLS and an SSH bastion host for a new connection.",
                },
                { t: "h2", text: "Use SSL/TLS" },
                {
                    t: "p",
                    text: "For server engines, tick **Use SSL/TLS connection** in the Connection details card. Managed databases (RDS, Azure, Supabase, Neon, PlanetScale and the like) usually require it.",
                },
                { t: "h2", text: "Connect through an SSH tunnel" },
                {
                    t: "p",
                    text: "If the database only accepts connections from inside a private network, QuickDB can open an SSH tunnel through a bastion host and connect over it. The **SSH tunnel** card appears for every engine that has a host (not for file databases).",
                },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Tick **Connect through an SSH bastion host**",
                            body: "The tunnel fields appear.",
                        },
                        {
                            title: "Enter the bastion",
                            list: [
                                "**SSH host** and **Port** (22 by default): the machine you can SSH into, e.g. `bastion.example.com`.",
                                "**SSH user**: the account on the bastion, e.g. `ubuntu`.",
                            ],
                        },
                        {
                            title: "Choose how to sign in",
                            list: [
                                "**Private key path**, e.g. `~/.ssh/id_ed25519`, plus a **Key passphrase** only if the key is encrypted, or",
                                "**SSH password** for password authentication.",
                            ],
                        },
                        {
                            title: "Point the database fields at the database as the bastion sees it",
                            body: "**Host** and **Port** are the database's private address from the bastion's point of view (often `localhost` or an internal hostname), not from your laptop.",
                        },
                        {
                            title: "Test connection, then Create connection",
                            body: "QuickDB forwards a local port through the bastion and connects over it.",
                        },
                    ],
                },
                {
                    t: "warn",
                    text: "If the tunnel fails, check that you can `ssh` to the bastion yourself, that the key file is readable, and that the database host and port are the ones the bastion can reach.",
                },
            ],
        },
        {
            slug: "connections/manage",
            title: "Edit, color and remove connections",
            lead: "Change a connection's settings, refresh its schema, or remove it, from the connection's hover actions or its right-click menu.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-manage",
                    caption:
                        "Opening a saved connection's settings from its row in the sidebar.",
                },
                {
                    t: "shot",
                    id: "explorer-03-connection-menu",
                    caption:
                        "Right-click a connection for its full menu. Destructive actions are shown in red and always ask first.",
                },
                { t: "h2", text: "Edit a connection" },
                {
                    t: "p",
                    text: "Hover the connection and click the pencil icon, or right-click and choose **Edit Connection**. The same form opens with the current values. Change anything (including the color or the MCP switch), **Test connection**, then **Save**.",
                },
                { t: "h2", text: "Refresh" },
                {
                    t: "p",
                    text: "QuickDB caches table lists so the tree opens instantly. After changing the schema outside QuickDB, click the refresh icon in the Connections title bar (**QuickDB: Refresh**). Right-click a table and choose **Refresh Columns** to reload just that table.",
                },
                { t: "h2", text: "Remove a connection" },
                {
                    t: "p",
                    text: "Hover and click the trash icon, or right-click and choose **Remove Connection**. This only forgets the saved connection; the database itself is not touched.",
                },
                { t: "h2", text: "Database-level actions" },
                {
                    t: "table",
                    head: ["Action", "What it does"],
                    rows: [
                        [
                            "**New SQL Query**",
                            "Opens a [Query Console](/quickdb/query/console) on the connection.",
                        ],
                        [
                            "**Open Query Builder**",
                            "Opens the [visual Query Builder](/quickdb/query/builder).",
                        ],
                        [
                            "**Open ERD Diagram**",
                            "Draws the [entity-relationship diagram](/quickdb/schema/erd).",
                        ],
                        [
                            "**Create Table** / **Create Database**",
                            "Opens the [table designer](/quickdb/schema/designer), or creates a database on multi-database servers.",
                        ],
                        [
                            "**Export Database** / **Import Database**",
                            "Opens [Import and export](/quickdb/data/import).",
                        ],
                        [
                            "**Empty Database**",
                            "Deletes every row from every table, keeping the tables. Asks for confirmation.",
                        ],
                        [
                            "**Drop All Tables**",
                            "Deletes every table. Asks for confirmation; it cannot be undone.",
                        ],
                    ],
                },
                {
                    t: "p",
                    text: "On servers with several databases (PostgreSQL, MySQL, SQL Server…), each database node has its own menu with **Refresh**, **New Query**, **Query Builder**, **ERD Diagram**, **Export Database**, **Import Database**, **Rename Database**, **Empty Database**, **Drop All Tables** and **Delete Database**. On engines with schemas (PostgreSQL, SQL Server…), each schema node has **New Query**, **Query Builder**, **ERD Diagram** and **Delete Schema**.",
                },
                {
                    t: "p",
                    text: "The same actions are also commands, useful from the Command Palette: **QuickDB: Create Database**, **Rename Database…**, **Drop Database…**, **Drop Schema**, **Drop View**, **Create Index** and **Delete Index**. Started without a selection, they open a [picker](/quickdb/get-started/interface#pickers-when-nothing-is-selected).",
                },
            ],
        },
        {
            slug: "connections/explorer",
            title: "Browse with the schema explorer",
            lead: "Expand a connection to see its databases, tables, views and columns, with row counts and quick actions on every row.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-explorer",
                    caption:
                        "Expanding a connection to its schema, finding a table by name and opening it.",
                },
                { t: "h2", text: "Expand a connection" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Click the connection",
                            body: "It expands {{1}}. Servers with several databases list the databases first; single-database engines such as SQLite list tables directly. Row counts fill in next to each table a moment later {{4}}; views have an eye icon.",
                            shot: "explorer-01-tables",
                        },
                        {
                            title: "Expand a table to see its columns",
                            body: "Click the arrow next to a table {{1}}. Each column shows its name and type {{2}}; keys are marked. Click the table name itself to open it in the [Table Viewer](/quickdb/data/table-viewer).",
                            shot: "explorer-02-columns",
                        },
                    ],
                },
                { t: "h2", text: "Hover actions" },
                {
                    t: "p",
                    text: "Hovering a connection {{2}} shows: **New query**, **Query builder**, **ERD diagram**, **Export**, **Import**, **Create table** (or **Create database**), **Edit connection** and **Remove connection**. Hovering a table shows **View data**, **Export** and **Import**.",
                },
                { t: "h2", text: "Right-click a table" },
                { t: "shot", id: "explorer-04-table-menu" },
                {
                    t: "list",
                    items: [
                        "**View Data**: open the table in the grid.",
                        "**Edit Table**: open the [table designer](/quickdb/schema/designer).",
                        "**Import Data** / **Export Data (CSV/JSON)**: [move data in or out](/quickdb/data/import).",
                        "**Refresh Columns**: reload this table's columns.",
                        "**Empty (Truncate) Table** and **Delete Table**: destructive, so they ask first.",
                        "**Move table to database…** on multi-database servers.",
                    ],
                },
                {
                    t: "p",
                    text: "Views have **View Data**, **Export Data (CSV/JSON)**, **Refresh Columns** and **Delete View**.",
                },
                { t: "h2", text: "Find a table" },
                {
                    t: "p",
                    text: "Type in **Find table in connection** {{1}} to keep only matching tables. On servers, each database has its own **Find table in database** box.",
                },
                { t: "shot", id: "explorer-05-find" },
                {
                    t: "tip",
                    text: "**Speed Search**: with the Connections view focused, press [[Ctrl/Cmd+F]] and type to filter the whole tree across every connection. [[Esc]] clears it.",
                },
            ],
        },
    ],
};
