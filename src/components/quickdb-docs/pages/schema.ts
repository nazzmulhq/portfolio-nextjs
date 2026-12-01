import type { DocSection } from "../types";

export const SCHEMA: DocSection = {
    title: "Schema",
    pages: [
        {
            slug: "schema/erd",
            title: "ER diagram",
            lead: "See every table, column, key and relationship of a database as a diagram, laid out for you.",
            blocks: [
                { t: "h2", text: "Open the diagram" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Hover the connection and click ERD diagram",
                            body: "It is the third hover icon {{1}}. You can also right-click the connection and choose **Open ERD Diagram**, or run **QuickDB: Open ERD Diagram**.",
                            shot: "erd-01-open",
                        },
                        {
                            title: "Read the diagram",
                            body: "Each table is a colored card listing its columns and types, with **PK** and **FK** badges. Lines join foreign keys to the keys they reference and are labelled with the cardinality (**N:1**). The toolbar shows how many tables were read and how long it took.",
                            shot: "erd-02-diagram",
                        },
                    ],
                },
                { t: "h2", text: "Move around" },
                {
                    t: "list",
                    items: [
                        "Drag a card by its header to move it; drag its edges to resize it.",
                        "Scroll or use the − / + buttons at the bottom right to zoom; **Fit** {{2}} shows every table.",
                        "**Reset layout** {{1}} re-runs the automatic layout. **Undo** and **Redo** step through your moves.",
                        "**Refresh** reloads the schema after changes; the connection picker at the top left switches database.",
                    ],
                },
                { t: "h2", text: "Export" },
                {
                    t: "p",
                    text: "**SVG** and **PNG** in the toolbar save the diagram as an image for docs, tickets and slides.",
                },
                { t: "h2", text: "Design new tables on the canvas" },
                {
                    t: "p",
                    text: "The ERD is also a designer. Nothing touches the database until you press **Submit** and approve the DDL.",
                },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Switch to Make ER Diagram",
                            body: "Click **✛ Make ER Diagram** in the toolbar (**Current DB ERD** switches back). You can also run **QuickDB: ERD Diagram (Make Mode)** or click **ERD Diagram** in the Tools view, which first asks for the connection and database. The canvas starts empty, with instructions.",
                            shot: "erd-03-make-empty",
                        },
                        {
                            title: "Bring in existing tables, or design new ones",
                            body: "**＋ Add table…** (top left) searches the database and pulls existing tables onto the canvas. **＋ Add table** in the toolbar creates a new **DRAFT** table: name it, add columns with **+ column**, set types and mark the primary key.",
                            shot: "erd-04-make-draft",
                        },
                        {
                            title: "Draw relationships",
                            body: "Pick a cardinality (**one-to-one**, **one-to-many**, **many-to-one** or **many-to-many**), then right-click a column and click a column on another table. The relationship line appears; click it to change or remove it.",
                        },
                        {
                            title: "Submit",
                            body: "**✓ Submit (n)** shows the number of new tables and relationships. Click it to review the generated DDL; after you confirm, QuickDB creates the tables and foreign keys.",
                        },
                    ],
                },
                {
                    t: "tip",
                    text: "AI agents can start a design for you: the `quickdb_design_erd` tool (Copilot and MCP) opens this designer pre-loaded with a proposed schema for you to review and submit.",
                },
            ],
        },
        {
            slug: "schema/designer",
            title: "Create and edit tables",
            lead: "A table designer that knows each database's types and limits, shows exactly what will run, and only changes what you changed.",
            blocks: [
                { t: "h2", text: "Open the designer" },
                {
                    t: "list",
                    items: [
                        "**Edit a table**: right-click it in the sidebar and choose **Edit Table**, or click **Edit Table** in the Table Viewer.",
                        "**Create a table**: hover the connection (or a database) and click **Create table**, or run **QuickDB: Create Table**.",
                    ],
                },
                {
                    t: "shot",
                    id: "design-01-columns",
                    caption:
                        "Editing `products`: every column with its type, **PK**, auto-increment (**AI**), **NOT NULL** (**NN**), **Unique** (**UQ**), default and comment.",
                },
                { t: "h2", text: "Add or change a column" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Click Add (or Ctrl/Cmd+N)",
                            body: "A new row is added and selected. **Duplicate**, the ↑ ↓ arrows and **Delete** work on the selected column.",
                        },
                        {
                            title: "Fill in the column properties",
                            body: "The panel under the grid {{1}} edits everything about the selected column: name, type, length / precision / scale, comment, primary key, NOT NULL, unique, a column CHECK, the default (with presets such as `CURRENT_TIMESTAMP`), and generated (computed) columns. The box on the right explains the chosen type for this database: storage, value range and limits.",
                            shot: "design-02-add-column",
                        },
                        {
                            title: "Fix anything flagged",
                            body: "Problems are listed as you type, for example a column without a name, or `VARCHAR(70000)` on MySQL, or a TINYINT default of 300. **Apply Changes** stays disabled until they are fixed.",
                        },
                        {
                            title: "Review the SQL",
                            body: "Open **SQL Preview** (or click **Review SQL**). It lists the statements in the order they will run; only what you changed is included. Here, one new column becomes a single `ALTER TABLE … ADD COLUMN`.",
                            shot: "design-05-sql",
                        },
                        {
                            title: "Apply",
                            body: "Click **Apply Changes** ([[Ctrl/Cmd+S]]). **Discard** undoes every change since the designer opened.",
                        },
                    ],
                },
                { t: "h2", text: "The other tabs" },
                { t: "h3", text: "Indexes" },
                {
                    t: "p",
                    text: "Add indexes with the method the database supports (btree, hash, gin, gist, brin, FULLTEXT, SPATIAL, clustered), the column order, ASC / DESC per column, and a partial `WHERE`.",
                },
                { t: "shot", id: "design-03-indexes" },
                { t: "h3", text: "Foreign Keys" },
                {
                    t: "p",
                    text: "Pick the referenced table and columns (composite keys included) and the ON DELETE / ON UPDATE actions this database allows.",
                },
                { t: "shot", id: "design-04-fks" },
                { t: "h3", text: "Checks and Options" },
                {
                    t: "p",
                    text: "**Checks** holds named CHECK constraints. **Options** holds table-level settings: MySQL engine, charset, row format and AUTO_INCREMENT; PostgreSQL UNLOGGED; SQLite STRICT and WITHOUT ROWID; ClickHouse engine, ORDER BY, PARTITION BY and TTL; and the table comment.",
                },
                { t: "h2", text: "Safe changes" },
                {
                    t: "list",
                    items: [
                        "Renaming a column follows into its indexes, keys, checks and partial-index conditions.",
                        "Changes that can lose data (narrowing a type, dropping a column) are listed under **Before you apply**.",
                        "SQLite cannot make some changes in place. QuickDB then rebuilds the table in one transaction (new table, rows copied, old one dropped and renamed), keeping indexes, triggers and dependent views, and rolls back on any error.",
                        "**Drop Table** (bottom left) asks for confirmation.",
                    ],
                },
            ],
        },
        {
            slug: "schema/compare",
            title: "Compare schemas",
            lead: "Diff two databases (or two tables), see exactly what differs, and generate the SQL that makes one match the other.",
            blocks: [
                { t: "h2", text: "Run a comparison" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open Schema Compare",
                            body: "Run **QuickDB: Compare Schema**, or click **Schema Compare** in the Tools view. Choose **Whole database** or **Table vs table** (the tables may have different names) at the top right.",
                        },
                        {
                            title: "Pick the source and target",
                            body: "Any two connections and databases (or schemas), on the same server or different ones. The ⇄ button swaps them. Click **Compare databases**.",
                        },
                        {
                            title: "Read the verdict",
                            body: "The result opens with **Match** or **Don't match** and a count of differing tables. Each differing table is listed with exactly what differs, for example *column phone: only in the target (TEXT)*. Filter by **Changed**, **Only in source**, **Only in target** or **Identical**, or find a table by name.",
                            shot: "compare-02-schema-result",
                        },
                        {
                            title: "Inspect a table",
                            body: "Click a table on the left. **Details** shows its columns side by side (type, nullability, primary key, default, auto-increment) with differences highlighted, plus indexes, foreign keys and view definitions. Tick **Only differences** to hide the rest.",
                        },
                        {
                            title: "Generate the migration",
                            body: "Choose the direction, **Make target match source** or **Make source match target**, then open **Migration SQL**. The script is ordered safely: foreign keys dropped first, then new tables, columns, indexes, foreign keys, and dropped tables last.",
                            shot: "compare-03-schema-sql",
                        },
                        {
                            title: "Apply it, or take it with you",
                            body: "**Apply to target** runs the script after a confirmation. **Copy** copies the SQL; **Copy report** copies a Markdown summary for a pull request or ticket.",
                        },
                    ],
                },
                { t: "h2", text: "What counts as a difference" },
                {
                    t: "list",
                    items: [
                        "Columns (type, nullability, default, identity / auto-increment, comment), primary keys, indexes, foreign keys and view definitions.",
                        "Type aliases (`int4` / `integer`, `character varying` / `varchar`), cast-decorated defaults and identity-vs-serial columns are *not* reported, so a database restored from a backup compares identical.",
                        "A renamed index with the same definition counts as the same index.",
                    ],
                },
                {
                    t: "note",
                    text: "PostgreSQL, MySQL / MariaDB, SQL Server and SQLite are read in a few catalog queries per side (1,500 tables in well under a second); other engines table by table, with progress and **Cancel**. Schemaless engines get native create / drop / add-field operations, and anything without an equivalent is listed as skipped.",
                },
            ],
        },
        {
            slug: "schema/generate",
            title: "Generate code, docs and migrations",
            lead: "Turn your schema into typed models for 15 languages and ORMs, a browsable data dictionary, or a migration for your migration tool.",
            blocks: [
                { t: "h2", text: "Code Generator" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open it",
                            body: "Run **QuickDB: Generate Code from Schema…**, or click **Code Generator** in the Tools view.",
                        },
                        {
                            title: "Pick the tables",
                            body: "Tick tables and views on the left, or **All tables**.",
                        },
                        {
                            title: "Pick the target and options",
                            body: "Targets: **TypeScript** types, **Zod**, **Prisma**, **Drizzle**, **TypeORM**, **Pydantic**, **SQLAlchemy 2.0**, **Django**, **Go** structs, **Rust** structs, **Java JPA**, **C# EF Core**, **GraphQL** SDL, **JSON Schema** and **SQL DDL**. Options include naming (native or column names), singular class names, relations, comments, and how NULLs, dates, 64-bit integers and decimals are typed.",
                            shot: "gen-code",
                        },
                        {
                            title: "Use the code",
                            body: "**Copy** it, **Open in editor**, or **Save…** to one file or one file per entity in a folder.",
                        },
                    ],
                },
                {
                    t: "p",
                    text: "Types are read exactly per engine (MySQL `tinyint(1)` → boolean, unsigned ranges, `DECIMAL(p,s)`, PostgreSQL enums and domains, ClickHouse `Nullable` / `LowCardinality`…), with identity and generated columns, defaults, arrays, composite keys and relations from foreign keys. Insert types leave generated columns out and make defaulted columns optional.",
                },
                { t: "h2", text: "Schema Docs" },
                {
                    t: "shot",
                    id: "gen-docs",
                    caption:
                        "The data dictionary's overview: counts of tables, views, columns, foreign keys and indexes, then every table with its size and links.",
                },
                {
                    t: "list",
                    items: [
                        "Run **QuickDB: Generate Schema Docs…** (or **Schema Docs** in the Tools view).",
                        "Browse the overview, then each table: columns with PK / FK / UQ / index badges, foreign keys and the tables that reference it (click to follow), constraints, indexes, triggers, view definitions and the table's DDL.",
                        "Row counts come from the catalog; tick **Exact row counts** for `COUNT(*)`.",
                        "Export as **Markdown** (with a Mermaid ER diagram), a self-contained **HTML** page with search, or **JSON**. **✨ Describe tables with AI** writes a description for each table.",
                    ],
                },
                { t: "h2", text: "Migration Generator" },
                { t: "shot", id: "gen-migration" },
                {
                    t: "list",
                    items: [
                        "Run **QuickDB: Generate Migration…** (or **Migration Generator** in the Tools view).",
                        "QuickDB writes a migration that recreates the schema on an empty database, plus its down script: extensions, enum and domain types, sequences, tables, routines, views in dependency order, indexes, foreign keys last (so cycles work), triggers and comments.",
                        "Pick the objects to include: filter by kind (**Extensions**, **Types**, **Sequences**, **Tables**, **Views**, **Routines**) and tick individual objects. A table brings the types, sequences and functions it needs, and the generator warns when a foreign key's table is left out.",
                        "Choose the **Migration format**: plain up / down SQL, **Flyway**, **Liquibase** (a changeset per object, with rollbacks), **golang-migrate**, **goose**, **dbmate**, **Prisma Migrate**, **Drizzle Kit**, **Knex**, **TypeORM** or **Alembic**. Set the **Migration name** and the version / timestamp used in the file names.",
                        "**Copy**, **Open in editor**, or **Save** the files (an up and a down file for most formats). **Read again** reloads the schema after changes.",
                    ],
                },
            ],
        },
        {
            slug: "schema/objects",
            title: "Browse database objects",
            lead: "See a database's views, stored procedures, functions and triggers, and read the source of each one.",
            blocks: [
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open Database Objects",
                            body: "Run **QuickDB: Browse Database Objects** from the Command Palette. Pick the connection (and database or schema) and click **Load**.",
                        },
                        {
                            title: "Pick an object",
                            body: "Objects are grouped into **Views**, **Procedures**, **Functions** and **Triggers**, with a count for each group. Click one to read its definition on the right.",
                            shot: "objects-01",
                        },
                        {
                            title: "Work with the definition",
                            body: "**Open in Console** puts the definition in a [Query Console](/quickdb/docs/query/console), ready to change and re-create. Triggers show the full `CREATE TRIGGER` statement.",
                            shot: "objects-02-trigger",
                        },
                    ],
                },
                {
                    t: "note",
                    text: "Which kinds exist depends on the engine: SQLite has views and triggers but no procedures or functions; PostgreSQL, MySQL, SQL Server and Oracle have all four. AI agents can read the same information with the `quickdb_database_objects` and `quickdb_get_object_definition` tools.",
                },
            ],
        },
        {
            slug: "schema/find",
            title: "Find in database",
            lead: "Search every table and column name in a database at once, then jump straight to the table.",
            blocks: [
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open Find in Database",
                            body: "Run **QuickDB: Find in Database…** from the Command Palette. Pick the connection (and database or schema).",
                        },
                        {
                            title: "Type part of a name",
                            body: "Type in **Table or column name…** {{1}} and press [[Enter]]. The result lists every table whose name matches and every table with a matching column, with the column's type, and counts both.",
                            shot: "find-01",
                        },
                        {
                            title: "Open a table",
                            body: "Click **Open** next to a result to open that table in the [Table Viewer](/quickdb/docs/data/table-viewer).",
                        },
                    ],
                },
                {
                    t: "tip",
                    text: "This searches names, not data. To find a value inside the rows, filter in the [Table Viewer](/quickdb/docs/data/table-viewer), or ask an AI agent, which can use the `quickdb_search_value` tool.",
                },
            ],
        },
    ],
};
