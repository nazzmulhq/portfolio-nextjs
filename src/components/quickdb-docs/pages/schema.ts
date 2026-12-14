import type { DocSection } from "../types";

export const SCHEMA: DocSection = {
    title: "Schema",
    pages: [
        {
            slug: "schema/erd",
            title: "ERD Diagram",
            lead: "See every table, column, key and relationship of a database as a diagram, laid out for you.",
            blocks: [
                {
                    t: "clip",
                    id: "tour-erd",
                    caption:
                        "Opening the diagram, fitting it, moving a table and laying it out again.",
                },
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
                        "Scroll or use the − / + buttons at the bottom right to zoom; **Fit** {{2}} shows every table. The wheel zooms by how far it turns (a notch is about 15%; trackpads zoom smoothly and a pinch follows your fingers), around the cursor, from 10% to 300%; a sideways swipe pans.",
                        "Keys: [[+]] / [[-]] zoom, [[0]] (or a click on the % label) returns to 100%, [[F]] fits. Buttons and keys glide to the new view. Fit never zooms past 100%, so a diagram of one or two tables opens full size.",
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
                            body: "**＋ Add table…** (top left) searches the database and pulls existing tables onto the canvas. **＋ Add table** in the toolbar creates a new **DRAFT** table with a key column: name it, add columns with **+ column**, pick each type from the database's own types (write the length or precision in, like `VARCHAR(120)` or `NUMERIC(12,2)`), and tick **PK** and **NN** (not null). Badges on a column show its other options: **UQ** unique, **AI** auto-increment, **DF** default, **CK** check. Each table you add, and each new draft, goes to the first free place in view, clear of the table picker and the other cards, and flashes so you can see where it went; the Make canvas keeps its own positions, so arranging tables there doesn't move them in the database diagram.",
                            shot: "erd-04-make-draft",
                        },
                        {
                            title: "Draw relationships",
                            body: "Pick a cardinality (**one-to-one**, **one-to-many**, **many-to-one** or **many-to-many**), then right-click a column and click a column on another table. The relationship line appears; click it to change or remove it.",
                        },
                        {
                            title: "Set every option in the table designer",
                            body: "**Design** on a draft's header, or ⚙ on a column, opens the table designer, the same one Table Manager uses. Its tabs: **Columns**, **Foreign keys**, **Indexes**, **Checks**, **Options** and **SQL**, which shows the statements that will run and anything the database would refuse. Renaming a table or a column carries its relationships along.",
                        },
                        {
                            title: "Submit",
                            body: "**✓ Submit (n)** shows the number of new tables and relationships. It checks the whole design first and opens the table that needs fixing. Then it shows the generated DDL; after you confirm, QuickDB runs it in order (tables that others reference first, then junction tables, then keys added to existing tables) and tells you which statement failed, if one does.",
                        },
                    ],
                },
                { t: "h3", text: "What the table designer covers" },
                {
                    t: "list",
                    items: [
                        "**Columns**: length, precision and scale, primary key (several make a composite key), not null, unique, auto-increment or identity with its start and step, default, comment, check, enum values, unsigned and zerofill, ON UPDATE, character set, collation and generated columns, as your database supports them.",
                        "**Foreign keys**: name, composite columns, ON DELETE and ON UPDATE, deferrable, and each link's relationship type (many-to-one, one-to-many, one-to-one, or many-to-many, which adds a junction table).",
                        "**Indexes**: unique, method, descending columns and partial indexes. Unnamed indexes get a name like `idx_orders_status`.",
                        "**Checks** for the table, and **Options**: table comment, engine and character set.",
                    ],
                },
                {
                    t: "tip",
                    text: "AI agents can start a design for you: the `quickdb_design_erd` tool (Copilot and MCP) opens this designer pre-loaded with a proposed schema, including column options, foreign-key actions, indexes and checks, for you to review and submit.",
                },
            ],
        },
        {
            slug: "schema/designer",
            title: "Create and edit tables",
            lead: "A table designer that knows each database's types and limits, shows exactly what will run, and only changes what you changed.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-designer",
                    caption:
                        "Adding a column to a table, then its Indexes and Foreign Keys tabs.",
                },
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
                            body: "Open **SQL Preview** (or click **Review SQL**). It lists the statements in the order they will run; only what you changed is included. Here, one new column becomes a single `ALTER TABLE … ADD COLUMN`. Below the change, **Create script** shows the whole table as the database has it now, ready to copy: for PostgreSQL the same layout as pgAdmin's SQL tab (columns, constraints, tablespace, owner, comments and grants, then each index, trigger and policy with its own `DROP` line), for MySQL `SHOW CREATE TABLE` with its triggers. It's a plan action, **Create scripts**.",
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
            title: "Schema Compare",
            lead: "Diff two databases (or two tables), see exactly what differs, and generate the SQL that makes one match the other.",
            blocks: [
                {
                    t: "clip",
                    id: "tool-schemacompare",
                    caption:
                        "Comparing two databases' schemas and opening a table that differs.",
                },
                { t: "h2", text: "Run a comparison" },
                {
                    t: "steps",
                    items: [
                        {
                            title: "Open Schema Compare",
                            body: "Click **Compare & Move Data → Schema Compare** in the Tools view, or run **QuickDB: Compare Schema**. Choose **Whole database** or **Table vs table** {{1}} (the tables may have different names) at the top right.",
                        },
                        {
                            title: "Pick the source and target",
                            body: "Each card has a **Connection**, **Database** and **Schema** picker (plus a **Table** in Table vs table mode): **Source** {{2}} on the left, **Target** {{3}} on the right. Any two connections and databases work, on the same server or different ones; the ⇄ button swaps them. Click **Compare databases** {{4}}. Here the PostgreSQL `shop` database is compared with `shop_staging`, where three tables differ.",
                            shot: "t-schemacompare",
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
    ],
};
